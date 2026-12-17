import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { decodePolyline6 } from '../../common/polyline.js';
import type { TrackedPoint } from '../activities/activities.types.js';

const MAX_TRACE_POINTS = 5_000;

const valhallaTraceRouteSchema = z.object({
  trip: z.object({
    legs: z
      .array(
        z.object({
          shape: z.string().min(1),
        }),
      )
      .min(1),
  }),
});

@Injectable()
export class TerritoryStreetMatcherService {
  private readonly valhallaUrl: string;
  private readonly timeoutMs: number;

  constructor(configService: ConfigService) {
    this.valhallaUrl = configService
      .getOrThrow<string>('VALHALLA_URL')
      .replace(/\/$/, '');
    this.timeoutMs = configService.getOrThrow<number>('VALHALLA_TIMEOUT_MS');
  }

  async match(points: TrackedPoint[]): Promise<number[][]> {
    const sampled = this.sample(points);
    const shape = sampled.map((point, index) => ({
      lat: point.lat,
      lon: point.lon,
      time: Date.parse(point.recordedAt) / 1_000,
      type: index === 0 || index === sampled.length - 1 ? 'break' : 'via',
    }));

    let response: Response;
    try {
      response = await fetch(`${this.valhallaUrl}/trace_route`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          shape,
          shape_match: 'map_snap',
          costing: 'bicycle',
          use_timestamps: true,
          trace_options: {
            gps_accuracy: 15,
            search_radius: 50,
            breakage_distance: 2_000,
          },
          directions_options: {
            units: 'kilometers',
            language: 'en-US',
          },
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error: unknown) {
      if (this.isTimeout(error)) {
        throw new GatewayTimeoutException(
          'The recorded ride took too long to match to streets',
        );
      }
      throw new BadGatewayException(
        'The recorded ride could not be matched to streets',
      );
    }

    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status >= 400 && response.status < 500) {
        throw new BadRequestException(
          'The recorded ride could not be matched to streets',
        );
      }
      throw new BadGatewayException(
        'The street matching service could not respond',
      );
    }

    const parsed = valhallaTraceRouteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadGatewayException(
        'The street matching service returned an invalid route',
      );
    }

    try {
      const coordinates = parsed.data.trip.legs.flatMap((leg, legIndex) =>
        decodePolyline6(leg.shape)
          .slice(legIndex === 0 ? 0 : 1)
          .map(({ lat, lon }) => [lon, lat]),
      );
      if (
        coordinates.length < 3 ||
        coordinates.some(
          ([lon, lat]) =>
            !Number.isFinite(lat) ||
            !Number.isFinite(lon) ||
            lat < -90 ||
            lat > 90 ||
            lon < -180 ||
            lon > 180,
        )
      ) {
        throw new Error('Invalid matched route');
      }

      const first = coordinates[0]!;
      const last = coordinates.at(-1)!;
      if (last[0] !== first[0] || last[1] !== first[1]) {
        coordinates.push([...first]);
      }
      return coordinates;
    } catch {
      throw new BadGatewayException(
        'The street matching service returned an invalid route',
      );
    }
  }

  private sample(points: TrackedPoint[]): TrackedPoint[] {
    if (points.length <= MAX_TRACE_POINTS) return points;
    return Array.from({ length: MAX_TRACE_POINTS }, (_, index) => {
      const sourceIndex = Math.round(
        (index * (points.length - 1)) / (MAX_TRACE_POINTS - 1),
      );
      return points[sourceIndex];
    });
  }

  private isTimeout(error: unknown): boolean {
    return (
      error instanceof Error &&
      (error.name === 'TimeoutError' || error.name === 'AbortError')
    );
  }
}
