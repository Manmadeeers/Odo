import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { SavedRoute } from '../routing/entities/saved-route.entity.js';
import { ActivitiesController } from './activities.controller.js';
import { ActivitiesService } from './activities.service.js';
import { MonthlyGoal } from './entities/monthly-goal.entity.js';
import { MonthlyGoalsService } from './monthly-goals.service.js';
import { TrackedActivity } from './entities/tracked-activity.entity.js';
import { TerritoriesModule } from '../territories/territories.module.js';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([TrackedActivity, SavedRoute, MonthlyGoal]),
    TerritoriesModule,
  ],
  controllers: [ActivitiesController],
  providers: [ActivitiesService, MonthlyGoalsService],
})
export class ActivitiesModule {}
