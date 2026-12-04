import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { SavedRoute } from '../routing/entities/saved-route.entity.js';
import type { CreateActivityDto } from './dto/create-activity.dto.js';
import { TrackedActivity } from './entities/tracked-activity.entity.js';
import type { ActivitySummary } from './activities.types.js';

@Injectable()
export class ActivitiesService {
  constructor(
    @InjectRepository(TrackedActivity)
    private readonly activitiesRepository: Repository<TrackedActivity>,
    @InjectRepository(SavedRoute)
    private readonly savedRoutesRepository: Repository<SavedRoute>,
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
    if (existing) return this.toSummary(existing);

    if (input.plannedRouteId) {
      const plannedRoute = await this.savedRoutesRepository.findOneBy({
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
        points: input.points,
      }),
    );
    return this.toSummary(activity);
  }

  private toSummary(activity: TrackedActivity): ActivitySummary {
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
    };
  }
}
