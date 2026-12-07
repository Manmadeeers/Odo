import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { z } from 'zod';
import type {
  CreateRouteAlternativesDto,
  CreateRouteDto,
  RouteProfile,
} from './dto/create-route.dto.js';
import type { ExportRouteDto } from './dto/export-route.dto.js';
import type { SaveRouteDto } from './dto/save-route.dto.js';
import type { ShareRouteDto } from './dto/share-route.dto.js';
import { SavedRoute, SavedRouteStatus } from './entities/saved-route.entity.js';
import type {
  GpxRouteExport,
  RouteAlternative,
  RoutePreview,
  SavedRouteSummary,
  SavedRouteDetail,
  SocialRouteSummary,
} from './routing.types.js';

const valhallaManeuverSchema = z.object({
  instruction: z.string(),
  length: z.number().nonnegative(),
  time: z.number().nonnegative(),
  begin_shape_index: z.number().int().nonnegative(),
  end_shape_index: z.number().int().nonnegative(),
  type: z.number().int().nonnegative(),
});

const valhallaSummarySchema = z.object({
  length: z.number().nonnegative(),
  time: z.number().nonnegative(),
});

const valhallaRouteSchema = z.object({
  trip: z.object({
    summary: valhallaSummarySchema,
    legs: z.array(
      z.object({
        summary: valhallaSummarySchema,
        shape: z.string().min(1),
        maneuvers: z.array(valhallaManeuverSchema),
      }),
    ),
  }),
});

const ROUTE_PROFILES = ['fastest', 'bike', 'hybrid'] as const;

const ROUTE_PROFILE_COSTING_OPTIONS = {
  fastest: {
    bicycle_type: 'hybrid',
    use_roads: 0,
    use_hills: 1,
    avoid_bad_surfaces: 0,
    exclude_ramp: true,
  },
  bike: {
    bicycle_type: 'hybrid',
    use_roads: 0,
    use_hills: 0.25,
    avoid_bad_surfaces: 0.8,
    exclude_ramp: true,
  },
  hybrid: {
    bicycle_type: 'hybrid',
    use_roads: 0,
    use_hills: 0.5,
    avoid_bad_surfaces: 0.5,
    exclude_ramp: true,
  },
} as const satisfies Record<RouteProfile, object>;

@Injectable()
export class RoutingService {
  private readonly valhallaUrl: string;
  private readonly timeoutMs: number;

  constructor(
    configService: ConfigService,
    @InjectRepository(SavedRoute)
    private readonly savedRoutesRepository: Repository<SavedRoute>,
  ) {
    this.valhallaUrl = configService
      .getOrThrow<string>('VALHALLA_URL')
      .replace(/\/$/, '');
    this.timeoutMs = configService.getOrThrow<number>('VALHALLA_TIMEOUT_MS');
  }

  async listSavedRoutes(userId: string): Promise<SavedRouteSummary[]> {
    const routes = await this.savedRoutesRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });

    return routes.map((route) => this.toSavedRouteSummary(route));
  }

  async getSavedRoute(
    userId: string,
    routeId: string,
  ): Promise<SavedRouteDetail> {
    const route = await this.savedRoutesRepository.findOneBy({
      id: routeId,
      userId,
    });
    if (!route) throw new NotFoundException('Saved route not found');
    return {
      ...this.toSavedRouteSummary(route),
      encodedPolylines: route.encodedPolylines,
    };
  }

  async saveRoute(
    userId: string,
    input: SaveRouteDto,
  ): Promise<SavedRouteSummary> {
    const preview = await this.createPreview(input);
    const route = await this.savedRoutesRepository.save(
      this.savedRoutesRepository.create({
        userId,
        name: input.name,
        locations: input.locations,
        distanceMeters: preview.distanceMeters,
        durationSeconds: preview.durationSeconds,
        encodedPolylines: preview.legs.map((leg) => leg.encodedPolyline),
        status: SavedRouteStatus.PLANNED,
        completedAt: null,
        isShared: false,
        sharedAt: null,
      }),
    );

    return this.toSavedRouteSummary(route);
  }

  async setRouteSharing(
    userId: string,
    routeId: string,
    input: ShareRouteDto,
  ): Promise<SavedRouteSummary> {
    const route = await this.savedRoutesRepository.findOneBy({
      id: routeId,
      userId,
    });

    if (!route) {
      throw new NotFoundException('Saved route not found');
    }

    route.isShared = input.isShared;
    route.sharedAt = input.isShared ? new Date() : null;
    return this.toSavedRouteSummary(
      await this.savedRoutesRepository.save(route),
    );
  }

  async listSocialRoutes(userId: string): Promise<SocialRouteSummary[]> {
    const routes = await this.savedRoutesRepository.find({
      where: { isShared: true },
      relations: { user: true },
      order: { sharedAt: 'DESC' },
    });

    return routes.flatMap((route) => {
      if (!route.sharedAt) return [];
      return [
        {
          id: route.id,
          name: route.name,
          distanceMeters: route.distanceMeters,
          durationSeconds: route.durationSeconds,
          waypointCount: route.locations.length,
          sharedAt: route.sharedAt,
          authorName: this.toDisplayName(route.user.email),
          isOwn: route.userId === userId,
        },
      ];
    });
  }

  async deleteSavedRoute(userId: string, routeId: string): Promise<void> {
    const result = await this.savedRoutesRepository.delete({
      id: routeId,
      userId,
    });

    if (!result.affected) {
      throw new NotFoundException('Saved route not found');
    }
  }

  async createSavedGpxExport(
    userId: string,
    routeId: string,
  ): Promise<GpxRouteExport> {
    const route = await this.savedRoutesRepository.findOneBy({
      id: routeId,
      userId,
    });

    if (!route) {
      throw new NotFoundException('Saved route not found');
    }

    return this.createGpxFromPolylines(route.name, route.encodedPolylines);
  }

  async createSocialGpxExport(routeId: string): Promise<GpxRouteExport> {
    const route = await this.savedRoutesRepository.findOneBy({
      id: routeId,
      isShared: true,
    });

    if (!route) {
      throw new NotFoundException('Shared route not found');
    }

    return this.createGpxFromPolylines(route.name, route.encodedPolylines);
  }

  async createPreview(input: CreateRouteDto): Promise<RoutePreview> {
    let response: Response;
    const routeProfile = this.getRouteProfile(input);

    try {
      response = await fetch(`${this.valhallaUrl}/route`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          locations: input.locations,
          costing: 'bicycle',
          ...(routeProfile
            ? {
                costing_options: {
                  bicycle: ROUTE_PROFILE_COSTING_OPTIONS[routeProfile],
                },
              }
            : {}),
          units: 'kilometers',
          language: 'en-US',
          directions_type: 'instructions',
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error: unknown) {
      if (this.isTimeout(error)) {
        throw new GatewayTimeoutException(
          'The routing service took too long to respond',
        );
      }
      throw new BadGatewayException('The routing service is unavailable');
    }

    const body: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      const message = this.readValhallaError(body);
      if (response.status >= 400 && response.status < 500) {
        throw new BadRequestException(message);
      }
      throw new BadGatewayException('The routing service could not respond');
    }

    const parsed = valhallaRouteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadGatewayException(
        'The routing service returned an invalid response',
      );
    }

    return {
      distanceMeters: this.kilometersToMeters(parsed.data.trip.summary.length),
      durationSeconds: Math.round(parsed.data.trip.summary.time),
      polylinePrecision: 6,
      legs: parsed.data.trip.legs.map((leg) => ({
        distanceMeters: this.kilometersToMeters(leg.summary.length),
        durationSeconds: Math.round(leg.summary.time),
        encodedPolyline: leg.shape,
        maneuvers: leg.maneuvers.map((maneuver) => ({
          instruction: maneuver.instruction,
          distanceMeters: this.kilometersToMeters(maneuver.length),
          durationSeconds: Math.round(maneuver.time),
          beginShapeIndex: maneuver.begin_shape_index,
          endShapeIndex: maneuver.end_shape_index,
          type: maneuver.type,
        })),
      })),
    };
  }

  async createAlternatives(
    input: CreateRouteAlternativesDto,
  ): Promise<RouteAlternative[]> {
    return Promise.all(
      ROUTE_PROFILES.map(async (profile) => ({
        profile,
        ...(await this.createPreview({
          locations: input.locations,
          routeProfile: profile,
          prioritizeBikeRoutes: false,
        })),
      })),
    );
  }

  async createGpxExport(input: ExportRouteDto): Promise<GpxRouteExport> {
    const route = await this.createPreview(input);
    return this.createGpxFromPolylines(
      input.name,
      route.legs.map((leg) => leg.encodedPolyline),
    );
  }

  private createGpxFromPolylines(
    name: string,
    encodedPolylines: string[],
  ): GpxRouteExport {
    let trackSegments: Array<Array<{ lat: number; lon: number }>>;

    try {
      trackSegments = encodedPolylines.map((polyline) =>
        this.decodePolyline6(polyline),
      );
    } catch {
      throw new BadGatewayException(
        'The routing service returned an invalid route shape',
      );
    }

    return {
      content: this.buildGpx(name, trackSegments),
      contentType: 'application/gpx+xml; charset=utf-8',
      filename: this.createGpxFilename(name),
    };
  }

  private decodePolyline6(
    encoded: string,
  ): Array<{ lat: number; lon: number }> {
    const coordinates: Array<{ lat: number; lon: number }> = [];
    let index = 0;
    let latitude = 0;
    let longitude = 0;

    const decodeValue = (): number => {
      let result = 0;
      let shift = 0;

      while (true) {
        if (index >= encoded.length || shift > 30) {
          throw new Error('Invalid encoded polyline');
        }

        const value = encoded.charCodeAt(index) - 63;
        index += 1;
        if (value < 0 || value > 63) {
          throw new Error('Invalid encoded polyline');
        }

        result |= (value & 0x1f) << shift;
        shift += 5;
        if (value < 0x20) break;
      }

      return result & 1 ? ~(result >> 1) : result >> 1;
    };

    while (index < encoded.length) {
      latitude += decodeValue();
      longitude += decodeValue();
      coordinates.push({
        lat: latitude / 1_000_000,
        lon: longitude / 1_000_000,
      });
    }

    if (!coordinates.length) {
      throw new Error('Invalid encoded polyline');
    }

    return coordinates;
  }

  private buildGpx(
    name: string,
    trackSegments: Array<Array<{ lat: number; lon: number }>>,
  ): string {
    const escapedName = this.escapeXml(name);
    const segments = trackSegments
      .map(
        (coordinates) =>
          `    <trkseg>\n${coordinates
            .map(
              ({ lat, lon }) =>
                `      <trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"></trkpt>`,
            )
            .join('\n')}\n    </trkseg>`,
      )
      .join('\n');

    return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Odo" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">
  <metadata>
    <name>${escapedName}</name>
  </metadata>
  <trk>
    <name>${escapedName}</name>
    <type>cycling</type>
${segments}
  </trk>
</gpx>
`;
  }

  private createGpxFilename(name: string): string {
    const slug = name
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80)
      .replace(/-+$/g, '');

    return `${slug || 'odo-route'}.gpx`;
  }

  private escapeXml(value: string): string {
    return value.replace(/[&<>"']/g, (character) => {
      const entities: Record<string, string> = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&apos;',
      };
      return entities[character] ?? character;
    });
  }

  private kilometersToMeters(kilometers: number): number {
    return Math.round(kilometers * 1000);
  }

  private getRouteProfile(input: CreateRouteDto): RouteProfile | null {
    if (input.routeProfile) return input.routeProfile;
    return input.prioritizeBikeRoutes ? 'bike' : null;
  }

  private isTimeout(error: unknown): boolean {
    return (
      error instanceof Error &&
      (error.name === 'TimeoutError' || error.name === 'AbortError')
    );
  }

  private readValhallaError(body: unknown): string {
    if (body && typeof body === 'object') {
      for (const key of ['error', 'error_message', 'status_message']) {
        const value = Reflect.get(body, key);
        if (typeof value === 'string' && value.trim()) {
          return value;
        }
      }
    }
    return 'A bicycle route could not be calculated for these locations';
  }

  private toSavedRouteSummary(route: SavedRoute): SavedRouteSummary {
    return {
      id: route.id,
      name: route.name,
      distanceMeters: route.distanceMeters,
      durationSeconds: route.durationSeconds,
      waypointCount: route.locations.length,
      createdAt: route.createdAt,
      status: route.status ?? SavedRouteStatus.PLANNED,
      completedAt: route.completedAt ?? null,
      isShared: route.isShared ?? false,
      sharedAt: route.sharedAt ?? null,
    };
  }

  private toDisplayName(email: string): string {
    return email.split('@')[0] || 'Odo rider';
  }
}
