import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthenticatedRequestUser } from '../auth/auth.types.js';
import { TeamsService } from './teams.service.js';
import {
  addMemberSchema,
  createTeamSchema,
  type AddMemberDto,
  type CreateTeamDto,
  type TeamSummary,
} from './teams.types.js';

@Controller('social/teams')
@UseGuards(AccessTokenGuard)
export class TeamsController {
  constructor(private readonly teams: TeamsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedRequestUser): Promise<TeamSummary[]> {
    return this.teams.list(user.id);
  }

  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  create(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Body({ schema: createTeamSchema }) input: CreateTeamDto,
  ): Promise<TeamSummary> {
    return this.teams.create(user.id, input.name);
  }

  @Post(':teamId/members')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  add(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Param('teamId', ParseUUIDPipe) teamId: string,
    @Body({ schema: addMemberSchema }) input: AddMemberDto,
  ): Promise<TeamSummary> {
    return this.teams.add(user.id, teamId, input.displayName);
  }

  @Delete(':teamId/members/:memberId')
  remove(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Param('teamId', ParseUUIDPipe) teamId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
  ): Promise<TeamSummary> {
    return this.teams.remove(user.id, teamId, memberId);
  }
}
