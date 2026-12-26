import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { Repository } from 'typeorm';
import { vi } from 'vitest';
import type { User } from '../users/entities/user.entity.js';
import type { Team } from './entities/team.entity.js';
import { TeamsService } from './teams.service.js';
import { addMemberSchema, createTeamSchema } from './teams.types.js';

function setup() {
  const teams = {
    existsBy: vi.fn().mockResolvedValue(true),
    delete: vi.fn(),
    createQueryBuilder: vi.fn(),
  };
  const users = { find: vi.fn() };
  const service = new TeamsService(
    teams as unknown as Repository<Team>,
    users as unknown as Repository<User>,
  );
  return { teams, users, service };
}

describe('team membership', () => {
  it('trims names and rejects blank names and attempts to supply a role or identity', () => {
    expect(createTeamSchema.parse({ name: ' River club ' })).toEqual({
      name: 'River club',
    });
    expect(addMemberSchema.parse({ displayName: '  Jon ' })).toEqual({
      displayName: 'Jon',
    });
    expect(createTeamSchema.safeParse({ name: '  ' }).success).toBe(false);
    expect(
      createTeamSchema.safeParse({ name: 'Club', adminId: 'other' }).success,
    ).toBe(false);
    expect(
      addMemberSchema.safeParse({ displayName: 'Jon', isAdmin: true }).success,
    ).toBe(false);
  });

  it('checks the creator of the specific team before looking up riders or changing membership', async () => {
    const { service, teams, users } = setup();
    teams.existsBy.mockResolvedValue(false);
    await expect(service.add('member', 'club', 'Jon')).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.remove('member', 'club', 'rider')).rejects.toThrow(
      ForbiddenException,
    );
    expect(teams.existsBy).toHaveBeenCalledWith({
      id: 'club',
      adminId: 'member',
    });
    expect(users.find).not.toHaveBeenCalled();
    expect(teams.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('deletes only when the team and its creator match in one database operation', async () => {
    const { teams, service } = setup();
    teams.delete
      .mockResolvedValueOnce({ affected: 0 })
      .mockResolvedValueOnce({ affected: 1 });
    await expect(service.delete('rider', 'club')).rejects.toThrow(
      ForbiddenException,
    );
    expect(teams.delete).toHaveBeenCalledWith({ id: 'club', adminId: 'rider' });
    await service.delete('owner', 'club');
    expect(teams.delete).toHaveBeenLastCalledWith({
      id: 'club',
      adminId: 'owner',
    });
  });

  it('checks admin rights before searching and ignores short queries', async () => {
    const { teams, service } = setup();
    teams.existsBy.mockResolvedValueOnce(false);
    await expect(service.candidates('rider', 'club', 'jo')).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.candidates('owner', 'club', ' J ')).resolves.toEqual(
      [],
    );
  });

  it('requires a valid selected rider id and verifies it against the supplied name', async () => {
    const { users, service, teams } = setup();
    const riderId = 'c9973de1-c169-442c-81b7-89bf7df841bb';
    expect(
      addMemberSchema.safeParse({ displayName: 'Jon', riderId: 'invalid' })
        .success,
    ).toBe(false);
    const input = addMemberSchema.parse({ displayName: 'Jon', riderId });
    users.find.mockResolvedValueOnce([]);
    await expect(
      service.add('owner', 'club', input.displayName, input.riderId),
    ).rejects.toThrow(NotFoundException);
    expect(users.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: riderId,
          displayName: expect.anything(),
        }),
      }),
    );
    expect(teams.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('never guesses when a display name is missing or ambiguous', async () => {
    const { service, teams, users } = setup();
    users.find
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'first' }, { id: 'second' }]);
    await expect(service.add('admin', 'club', 'Unknown')).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.add('admin', 'club', 'Max')).rejects.toThrow(
      ConflictException,
    );
    expect(teams.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('keeps the admin in the roster exactly once', async () => {
    const { service, teams, users } = setup();
    users.find.mockResolvedValue([{ id: 'admin' }]);
    await expect(service.add('admin', 'club', 'Rita')).rejects.toThrow(
      ConflictException,
    );
    await expect(service.remove('admin', 'club', 'ADMIN')).rejects.toThrow(
      BadRequestException,
    );
    expect(teams.createQueryBuilder).not.toHaveBeenCalled();
  });
});
