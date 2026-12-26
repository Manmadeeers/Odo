import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Raw, type Repository } from 'typeorm';
import { User } from '../users/entities/user.entity.js';
import { Team } from './entities/team.entity.js';
import type { TeamSummary } from './teams.types.js';

function isDuplicate(error: unknown) {
  return (
    error instanceof QueryFailedError &&
    'code' in error.driverError &&
    error.driverError.code === '23505'
  );
}

@Injectable()
export class TeamsService {
  constructor(
    @InjectRepository(Team) private readonly teams: Repository<Team>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async list(userId: string): Promise<TeamSummary[]> {
    const teams = await this.rosters()
      .where(
        'team.adminId = :userId OR team.id IN (SELECT team_id FROM team_members WHERE user_id = :userId)',
        { userId },
      )
      .orderBy('team.createdAt', 'DESC')
      .addOrderBy('rider.displayName', 'ASC')
      .getMany();
    return teams.map((team) => this.summary(team, userId));
  }

  async create(userId: string, name: string): Promise<TeamSummary> {
    let team: Team;
    try {
      team = await this.teams.save(
        this.teams.create({ name, adminId: userId }),
      );
    } catch (error) {
      if (isDuplicate(error))
        throw new ConflictException(
          'You already manage a team with this name.',
        );
      throw error;
    }
    return this.updatedTeam(team.id, userId);
  }

  async add(
    userId: string,
    teamId: string,
    displayName: string,
  ): Promise<TeamSummary> {
    await this.requireAdmin(userId, teamId);
    const matches = await this.users.find({
      select: { id: true },
      where: {
        displayName: Raw((column) => `lower(${column}) = lower(:displayName)`, {
          displayName,
        }),
      },
      take: 2,
    });
    if (!matches.length)
      throw new NotFoundException('No rider has that display name.');
    if (matches.length > 1)
      throw new ConflictException(
        'Several riders use that display name. Ask your rider to choose a unique name.',
      );
    const riderId = matches[0].id;
    if (riderId === userId)
      throw new ConflictException('You are already the team admin.');
    try {
      await this.teams
        .createQueryBuilder()
        .relation(Team, 'members')
        .of(teamId)
        .add(riderId);
    } catch (error) {
      if (isDuplicate(error))
        throw new ConflictException('This rider is already on the team.');
      throw error;
    }
    return this.updatedTeam(teamId, userId);
  }

  async remove(
    userId: string,
    teamId: string,
    memberId: string,
  ): Promise<TeamSummary> {
    await this.requireAdmin(userId, teamId);
    if (memberId.toLowerCase() === userId.toLowerCase()) {
      throw new BadRequestException('The team admin cannot be removed.');
    }
    await this.teams
      .createQueryBuilder()
      .relation(Team, 'members')
      .of(teamId)
      .remove(memberId);
    return this.updatedTeam(teamId, userId);
  }

  private async requireAdmin(userId: string, teamId: string) {
    if (!(await this.teams.existsBy({ id: teamId, adminId: userId }))) {
      throw new ForbiddenException('Only the team admin can change members.');
    }
  }

  private rosters() {
    return this.teams
      .createQueryBuilder('team')
      .innerJoin('team.admin', 'admin')
      .leftJoin('team.members', 'rider')
      .select([
        'team.id',
        'team.name',
        'team.adminId',
        'admin.id',
        'admin.displayName',
        'rider.id',
        'rider.displayName',
      ]);
  }

  private async updatedTeam(id: string, adminId: string) {
    const team = await this.rosters()
      .where('team.id = :id AND team.adminId = :adminId', { id, adminId })
      .orderBy('rider.displayName', 'ASC')
      .getOne();
    if (!team) throw new NotFoundException('Team not found.');
    return this.summary(team, adminId);
  }

  private summary(team: Team, userId: string): TeamSummary {
    return {
      id: team.id,
      name: team.name,
      isAdmin: team.adminId === userId,
      members: [team.admin, ...team.members].map(({ id, displayName }) => ({
        id,
        displayName,
        isAdmin: id === team.adminId,
      })),
    };
  }
}
