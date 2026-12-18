import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, QueryFailedError, type Repository } from 'typeorm';
import type { TrackedPoint } from '../activities/activities.types.js';
import {
  ActivityMode,
  TrackedActivity,
} from '../activities/entities/tracked-activity.entity.js';
import { User } from '../users/entities/user.entity.js';
import type { UpdateTerritoryColorDto } from './dto/update-territory-color.dto.js';
import { Territory } from './entities/territory.entity.js';
import type { TerritoryMap } from './territories.types.js';
import { TerritoryStreetMatcherService } from './territory-street-matcher.service.js';

const LOOP_RADIUS_METERS = 75;
const MAX_ENDPOINT_ACCURACY_METERS = 50;
const MIN_ROUTE_DISTANCE_METERS = 300;
const MIN_AREA_SQUARE_METERS = 1_000;
const STREET_MATCHED_GEOMETRY_VERSION = 2;
const DEFAULT_COLORS = [
  '#d9573f',
  '#23653d',
  '#286f9b',
  '#8a4fa3',
  '#d58a21',
  '#0f8b8d',
  '#c44569',
  '#5b6cba',
];

interface PreparedTerritoryCapture {
  coordinates: number[][];
  areaSquareMeters: number;
}

@Injectable()
export class TerritoriesService {
  constructor(
    @InjectRepository(Territory)
    private readonly territoriesRepository: Repository<Territory>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly streetMatcher: TerritoryStreetMatcherService,
  ) {}

  async prepareCapture(
    activity: Pick<TrackedActivity, 'mode' | 'points' | 'distanceMeters'>,
  ): Promise<PreparedTerritoryCapture | null> {
    if (activity.mode !== ActivityMode.TERRITORY) return null;
    this.validateLoop(activity);
    const coordinates = await this.streetMatcher.match(activity.points);
    const areaSquareMeters = Math.round(this.polygonArea(coordinates));
    if (areaSquareMeters < MIN_AREA_SQUARE_METERS) {
      throw new BadRequestException('The captured territory is too small');
    }
    return { coordinates, areaSquareMeters };
  }

  async capture(
    activity: TrackedActivity,
    prepared?: PreparedTerritoryCapture,
  ): Promise<boolean> {
    if (activity.mode !== ActivityMode.TERRITORY) return false;

    const existing = await this.territoriesRepository.findOneBy({
      activityId: activity.id,
    });
    if (existing) return true;

    const capture = prepared ?? (await this.prepareCapture(activity));
    if (!capture) return false;
    await this.ensureUserColor(activity.userId);
    await this.territoriesRepository.save(
      this.territoriesRepository.create({
        userId: activity.userId,
        activityId: activity.id,
        coordinates: capture.coordinates,
        areaSquareMeters: capture.areaSquareMeters,
        geometryVersion: STREET_MATCHED_GEOMETRY_VERSION,
        capturedAt: activity.finishedAt,
      }),
    );
    return true;
  }

  async map(userId: string): Promise<TerritoryMap> {
    const myColor = await this.ensureUserColor(userId);
    await this.upgradeLegacyGeometry();
    const territories = await this.territoriesRepository.find({
      relations: { user: true },
      order: { capturedAt: 'DESC' },
    });
    const summaries = territories.map((territory) => ({
      id: territory.id,
      ownerName: this.toDisplayName(territory.user.email),
      isOwn: territory.userId === userId,
      color: territory.user.territoryColor ?? '#607d6f',
      coordinates: territory.coordinates,
      areaSquareMeters: territory.areaSquareMeters,
      capturedAt: territory.capturedAt,
    }));
    const leaderboardByUser = new Map<
      string,
      Omit<NonNullable<TerritoryMap['leaderboard']>[number], 'rank'>
    >();
    for (const territory of territories) {
      const current = leaderboardByUser.get(territory.userId);
      leaderboardByUser.set(territory.userId, {
        ownerName: this.toDisplayName(territory.user.email),
        isOwn: territory.userId === userId,
        color: territory.user.territoryColor ?? '#607d6f',
        zonesCaptured: (current?.zonesCaptured ?? 0) + 1,
        areaSquareMeters:
          (current?.areaSquareMeters ?? 0) + territory.areaSquareMeters,
      });
    }
    const leaderboard = [...leaderboardByUser.entries()]
      .sort(
        ([firstUserId, first], [secondUserId, second]) =>
          second.areaSquareMeters - first.areaSquareMeters ||
          second.zonesCaptured - first.zonesCaptured ||
          first.ownerName.localeCompare(second.ownerName) ||
          firstUserId.localeCompare(secondUserId),
      )
      .map(([, entry], index) => ({ ...entry, rank: index + 1 }));

    return {
      myColor,
      myAreaSquareMeters: summaries.reduce(
        (total, territory) =>
          territory.isOwn ? total + territory.areaSquareMeters : total,
        0,
      ),
      territories: summaries,
      leaderboard,
    };
  }

  async updateColor(
    userId: string,
    input: UpdateTerritoryColorDto,
  ): Promise<{ color: string }> {
    const color = input.color.toLowerCase();
    const user = await this.usersRepository.findOneByOrFail({ id: userId });
    user.territoryColor = color;
    try {
      await this.usersRepository.save(user);
    } catch (error) {
      if (error instanceof QueryFailedError) {
        throw new ConflictException('That territory color is already in use');
      }
      throw error;
    }
    return { color };
  }

  private validateLoop(
    activity: Pick<TrackedActivity, 'points' | 'distanceMeters'>,
  ): void {
    const points = activity.points;
    const first = points[0];
    const last = points.at(-1);
    if (!first || !last || points.length < 4) {
      throw new BadRequestException(
        'A territory trip needs at least four recorded points',
      );
    }
    if (activity.distanceMeters < MIN_ROUTE_DISTANCE_METERS) {
      throw new BadRequestException('The territory loop is too short');
    }
    if (
      first.accuracyMeters > MAX_ENDPOINT_ACCURACY_METERS ||
      last.accuracyMeters > MAX_ENDPOINT_ACCURACY_METERS ||
      this.distanceMeters(first, last) > LOOP_RADIUS_METERS
    ) {
      throw new BadRequestException(
        'Finish within 75 meters of the territory starting point',
      );
    }
  }

  private polygonArea(coordinates: number[][]): number {
    const [originLongitude, originLatitude] = coordinates[0];
    const latitudeRadians = (originLatitude * Math.PI) / 180;
    const projected = coordinates.map(([longitude, latitude]) => ({
      x:
        (longitude - originLongitude) *
        (Math.PI / 180) *
        6_371_000 *
        Math.cos(latitudeRadians),
      y: (latitude - originLatitude) * (Math.PI / 180) * 6_371_000,
    }));
    let twiceArea = 0;
    for (let index = 0; index < projected.length; index += 1) {
      const current = projected[index];
      const next = projected[(index + 1) % projected.length];
      twiceArea += current.x * next.y - next.x * current.y;
    }
    return Math.abs(twiceArea) / 2;
  }

  private async upgradeLegacyGeometry(): Promise<void> {
    const territories = await this.territoriesRepository.find({
      where: {
        geometryVersion: LessThan(STREET_MATCHED_GEOMETRY_VERSION),
      },
      relations: { activity: true },
    });
    await Promise.all(
      territories.map(async (territory) => {
        try {
          const coordinates = await this.streetMatcher.match(
            territory.activity.points,
          );
          const areaSquareMeters = Math.round(this.polygonArea(coordinates));
          if (areaSquareMeters < MIN_AREA_SQUARE_METERS) return;

          territory.coordinates = coordinates;
          territory.areaSquareMeters = areaSquareMeters;
          territory.geometryVersion = STREET_MATCHED_GEOMETRY_VERSION;
          await this.territoriesRepository.save(territory);
        } catch {
          // Keep the legacy polygon available and retry its upgrade later.
        }
      }),
    );
  }

  private distanceMeters(first: TrackedPoint, second: TrackedPoint): number {
    const radians = (degrees: number): number => (degrees * Math.PI) / 180;
    const firstLatitude = radians(first.lat);
    const secondLatitude = radians(second.lat);
    const latitudeDelta = radians(second.lat - first.lat);
    const longitudeDelta = radians(second.lon - first.lon);
    const value =
      Math.sin(latitudeDelta / 2) ** 2 +
      Math.cos(firstLatitude) *
        Math.cos(secondLatitude) *
        Math.sin(longitudeDelta / 2) ** 2;
    return (
      6_371_000 *
      2 *
      Math.atan2(Math.sqrt(value), Math.sqrt(Math.max(0, 1 - value)))
    );
  }

  private async ensureUserColor(userId: string): Promise<string> {
    const user = await this.usersRepository.findOneByOrFail({ id: userId });
    if (user.territoryColor) return user.territoryColor;
    const used = new Set(
      (await this.usersRepository.find()).flatMap((candidate) =>
        candidate.territoryColor ? [candidate.territoryColor] : [],
      ),
    );
    const color =
      DEFAULT_COLORS.find((candidate) => !used.has(candidate)) ??
      this.colorFromId(user.id, used);
    user.territoryColor = color;
    await this.usersRepository.save(user);
    return color;
  }

  private colorFromId(id: string, used: Set<string>): string {
    let seed = 0;
    for (let index = 0; index < id.length; index += 1) {
      seed = (seed * 31 + id.charCodeAt(index)) >>> 0;
    }
    for (;;) {
      seed = (seed * 1_664_525 + 1_013_904_223) >>> 0;
      const color = `#${(seed & 0xffffff).toString(16).padStart(6, '0')}`;
      if (!used.has(color)) return color;
    }
  }

  private toDisplayName(email: string): string {
    return email.split('@')[0] || 'Odo rider';
  }
}
