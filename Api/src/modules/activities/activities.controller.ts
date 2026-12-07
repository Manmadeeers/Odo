import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthenticatedRequestUser } from '../auth/auth.types.js';
import { ActivitiesService } from './activities.service.js';
import type { ActivitySummary } from './activities.types.js';
import {
  createActivitySchema,
  type CreateActivityDto,
} from './dto/create-activity.dto.js';

@Controller('activities')
@UseGuards(AccessTokenGuard)
export class ActivitiesController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @Get()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  list(
    @CurrentUser() user: AuthenticatedRequestUser,
  ): Promise<ActivitySummary[]> {
    return this.activitiesService.list(user.id);
  }

  @Post()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  create(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Body({ schema: createActivitySchema }) input: CreateActivityDto,
  ): Promise<ActivitySummary> {
    return this.activitiesService.create(user.id, input);
  }
}
