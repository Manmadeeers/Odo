import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import {
  SavedRoute,
  SavedRouteStatus,
} from '../routing/entities/saved-route.entity.js';
import type { CreateActivityDto } from './dto/create-activity.dto.js';
import { TrackedActivity } from './entities/tracked-activity.entity.js';
import type { ActivitySummary, TrackedPoint } from './activities.types.js';
import { TerritoriesService } from '../territories/territories.service.js';
import { ActivityMode } from './entities/tracked-activity.entity.js';

// Keep these completion thresholds aligned with the mobile finish feedback.
const ROUTE_FINISH_RADIUS_METERS = 75;
const MAX_FINISH_POINT_ACCURACY_METERS = 50;
const MAX_FINISH_POINT_AGE_MS = 2 * 60 * 1000;

@Injectable()
export class ActivitiesService {
  constructor(
    @InjectRepository(TrackedActivity)
    private readonly activitiesRepository: Repository<TrackedActivity>,
    @InjectRepository(SavedRoute)
    private readonly savedRoutesRepository: Repository<SavedRoute>,
    @Optional()
    private readonly territoriesService?: TerritoriesService,
  ) {}

  async list(userId: string): Promise<ActivitySummary[]> {
    const activities = await this.activitiesRepository.find({
      where: { userId },
      order: { startedAt: 'DESC' },
    });
    return activities.map((activity) => this.toSummary(activity));
  }

  async create(
    userId: string,
    input: CreateActivityDto,
  ): Promise<ActivitySummary> {
    const existing = await this.activitiesRepository.findOneBy({
      userId,
      clientId: input.clientId,
    });
    if (existing) {
      await this.completePlannedRoute(
        userId,
        existing.plannedRouteId,
        existing.points,
        existing.finishedAt,
      );
      const territoryCaptured =
        (await this.territoriesService?.capture(existing)) ?? false;
      return this.toSummary(existing, territoryCaptured);
    }

    const preparedTerritory =
      await this.territoriesService?.prepareCapture(input);

    let plannedRoute: SavedRoute | null = null;
    if (input.plannedRouteId) {
      plannedRoute = await this.savedRoutesRepository.findOneBy({
        id: input.plannedRouteId,
        userId,
      });
      if (!plannedRoute) throw new NotFoundException('Planned route not found');
    }

    const activity = await this.activitiesRepository.save(
      this.activitiesRepository.create({
        clientId: input.clientId,
        userId,
        plannedRouteId: input.plannedRouteId ?? null,
        plannedRouteName: input.plannedRouteName ?? null,
        startedAt: new Date(input.startedAt),
        finishedAt: new Date(input.finishedAt),
        durationSeconds: input.durationSeconds,
        distanceMeters: input.distanceMeters,
        mode: input.mode,
        points: input.points,
      }),
    );
    await this.completePlannedRoute(
      userId,
      activity.plannedRouteId,
      activity.points,
      activity.finishedAt,
      plannedRoute,
    );
    const territoryCaptured =
      (await this.territoriesService?.capture(
        activity,
        preparedTerritory ?? undefined,
      )) ?? false;
    return this.toSummary(activity, territoryCaptured);
  }

  private async completePlannedRoute(
    userId: string,
    routeId: string | null,
    points: TrackedPoint[],
    finishedAt: Date,
    knownRoute?: SavedRoute | null,
  ): Promise<void> {
    if (!routeId) return;
    const route =
      knownRoute ??
      (await this.savedRoutesRepository.findOneBy({ id: routeId, userId }));
    if (!route) throw new NotFoundException('Planned route not found');
    if (route.status === SavedRouteStatus.COMPLETED) return;
    if (!this.finishedAtRouteDestination(route, points, finishedAt)) return;

    route.status = SavedRouteStatus.COMPLETED;
    route.completedAt = finishedAt;
    await this.savedRoutesRepository.save(route);
  }

  private finishedAtRouteDestination(
    route: SavedRoute,
    points: TrackedPoint[],
    finishedAt: Date,
  ): boolean {
    const destination = route.locations.at(-1);
    const finalPoint = points.at(-1);
    if (!destination || !finalPoint) return false;
    if (finalPoint.accuracyMeters > MAX_FINISH_POINT_ACCURACY_METERS) {
      return false;
    }

    const recordedAt = Date.parse(finalPoint.recordedAt);
    if (
      !Number.isFinite(recordedAt) ||
      Math.abs(finishedAt.getTime() - recordedAt) > MAX_FINISH_POINT_AGE_MS
    ) {
      return false;
    }

    return (
      this.distanceMeters(
        destination.lat,
        destination.lon,
        finalPoint.lat,
        finalPoint.lon,
      ) <= ROUTE_FINISH_RADIUS_METERS
    );
  }

  private distanceMeters(
    firstLatitude: number,
    firstLongitude: number,
    secondLatitude: number,
    secondLongitude: number,
  ): number {
    const earthRadiusMeters = 6_371_000;
    const radians = (degrees: number): number => (degrees * Math.PI) / 180;
    const firstLatitudeRadians = radians(firstLatitude);
    const secondLatitudeRadians = radians(secondLatitude);
    const latitudeDelta = radians(secondLatitude - firstLatitude);
    const longitudeDelta = radians(secondLongitude - firstLongitude);
    const haversine =
      Math.sin(latitudeDelta / 2) ** 2 +
      Math.cos(firstLatitudeRadians) *
        Math.cos(secondLatitudeRadians) *
        Math.sin(longitudeDelta / 2) ** 2;
    const clampedHaversine = Math.min(1, Math.max(0, haversine));

    return (
      earthRadiusMeters *
      2 *
      Math.atan2(Math.sqrt(clampedHaversine), Math.sqrt(1 - clampedHaversine))
    );
  }

  private toSummary(
    activity: TrackedActivity,
    territoryCaptured = false,
  ): ActivitySummary {
    return {
      id: activity.id,
      clientId: activity.clientId,
      plannedRouteId: activity.plannedRouteId,
      plannedRouteName: activity.plannedRouteName,
      startedAt: activity.startedAt,
      finishedAt: activity.finishedAt,
      durationSeconds: activity.durationSeconds,
      distanceMeters: activity.distanceMeters,
      pointCount: activity.points.length,
      createdAt: activity.createdAt,
      status: 'completed',
      mode: activity.mode ?? ActivityMode.RIDE,
      territoryCaptured,
    };
  }
}
