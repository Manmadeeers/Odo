import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { DestinationSearchService } from './destination-search.service.js';
import { SavedRoute } from './entities/saved-route.entity.js';
import { RoutingController } from './routing.controller.js';
import { RoutingService } from './routing.service.js';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([SavedRoute])],
  controllers: [RoutingController],
  providers: [RoutingService, DestinationSearchService],
})
export class RoutingModule {}
