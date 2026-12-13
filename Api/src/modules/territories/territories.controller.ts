import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthenticatedRequestUser } from '../auth/auth.types.js';
import {
  updateTerritoryColorSchema,
  type UpdateTerritoryColorDto,
} from './dto/update-territory-color.dto.js';
import { TerritoriesService } from './territories.service.js';
import type { TerritoryMap } from './territories.types.js';

@Controller('territories')
@UseGuards(AccessTokenGuard)
export class TerritoriesController {
  constructor(private readonly territoriesService: TerritoriesService) {}

  @Get()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  map(@CurrentUser() user: AuthenticatedRequestUser): Promise<TerritoryMap> {
    return this.territoriesService.map(user.id);
  }

  @Patch('color')
  updateColor(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Body({ schema: updateTerritoryColorSchema })
    input: UpdateTerritoryColorDto,
  ): Promise<{ color: string }> {
    return this.territoriesService.updateColor(user.id, input);
  }
}
