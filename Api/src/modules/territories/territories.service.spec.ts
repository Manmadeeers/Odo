import { BadRequestException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import {
  ActivityMode,
  TrackedActivity,
} from '../activities/entities/tracked-activity.entity.js';
import type { User } from '../users/entities/user.entity.js';
import type { Territory } from './entities/territory.entity.js';
import { TerritoriesService } from './territories.service.js';

const activity = {
  id: '98f3f315-b4ca-42aa-a596-21f5c2ad7162',
  userId: '79f6fc9d-107b-49f7-9078-038b8936b2cf',
  mode: ActivityMode.TERRITORY,
  distanceMeters: 520,
  finishedAt: new Date('2026-12-13T10:15:00.000Z'),
  points: [
    { lat: 53.9, lon: 27.56, accuracyMeters: 4 },
    { lat: 53.9, lon: 27.561, accuracyMeters: 4 },
    { lat: 53.901, lon: 27.561, accuracyMeters: 4 },
    { lat: 53.901, lon: 27.56, accuracyMeters: 4 },
    { lat: 53.9, lon: 27.56, accuracyMeters: 4 },
  ],
} as TrackedActivity;

describe('TerritoriesService', () => {
  it('captures a closed ride loop and assigns its owner a color', async () => {
    const saveTerritory = vi.fn((territory: Territory) =>
      Promise.resolve(territory),
    );
    const territoriesRepository = {
      findOneBy: vi.fn().mockResolvedValue(null),
      create: vi.fn((territory: Territory) => territory),
      save: saveTerritory,
    } as unknown as Repository<Territory>;
    const user = {
      id: activity.userId,
      email: 'rider@example.com',
      territoryColor: null,
    } as User;
    const saveUser = vi.fn((candidate: User) => Promise.resolve(candidate));
    const usersRepository = {
      findOneByOrFail: vi.fn().mockResolvedValue(user),
      find: vi.fn().mockResolvedValue([user]),
      save: saveUser,
    } as unknown as Repository<User>;

    const captured = await new TerritoriesService(
      territoriesRepository,
      usersRepository,
    ).capture(activity);

    expect(captured).toBe(true);
    expect(user.territoryColor).toMatch(/^#[0-9a-f]{6}$/);
    expect(saveUser).toHaveBeenCalledOnce();
    expect(saveTerritory).toHaveBeenCalledWith(
      expect.objectContaining({
        activityId: activity.id,
        userId: activity.userId,
        areaSquareMeters: expect.any(Number),
      }),
    );
  });

  it('rejects a territory trip that does not return to its start', () => {
    const service = new TerritoriesService(
      {} as Repository<Territory>,
      {} as Repository<User>,
    );
    const openTrip = Object.assign(new TrackedActivity(), activity, {
      points: [
        ...activity.points.slice(0, -1),
        { lat: 53.905, lon: 27.57, accuracyMeters: 4 },
      ],
    });

    expect(() =>
      service.validateCapture({
        clientId: 'fda9c762-4b1f-48bb-9134-132f807993bf',
        plannedRouteId: null,
        startedAt: '2026-12-13T10:00:00.000Z',
        finishedAt: '2026-12-13T10:15:00.000Z',
        durationSeconds: 900,
        distanceMeters: openTrip.distanceMeters,
        mode: ActivityMode.TERRITORY,
        points: openTrip.points,
      }),
    ).toThrow(BadRequestException);
  });
});
