import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { User } from '../users/entities/user.entity.js';
import { Territory } from './entities/territory.entity.js';
import { TerritoriesController } from './territories.controller.js';
import { TerritoriesService } from './territories.service.js';
import { TerritoryStreetMatcherService } from './territory-street-matcher.service.js';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([Territory, User])],
  controllers: [TerritoriesController],
  providers: [TerritoriesService, TerritoryStreetMatcherService],
  exports: [TerritoriesService],
})
export class TerritoriesModule {}
