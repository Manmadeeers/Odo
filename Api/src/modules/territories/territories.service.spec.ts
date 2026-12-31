import { BadRequestException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import {
  ActivityMode,
  TrackedActivity,
} from '../activities/entities/tracked-activity.entity.js';
import type { User } from '../users/entities/user.entity.js';
import type { Territory } from './entities/territory.entity.js';
import { TerritoriesService } from './territories.service.js';
import { polygonAreaSquareMeters } from './territory-ownership.js';
import type { TerritoryStreetMatcherService } from './territory-street-matcher.service.js';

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

function rectangle(west: number, south: number, east: number, north: number) {
  return [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
    [west, south],
  ];
}

describe('territory ownership', () => {
  const rider = {
    id: 'rider',
    email: 'rider@example.com',
    territoryColor: '#23653d',
  };
  const other = {
    id: 'other',
    email: 'other@example.com',
    territoryColor: '#d9573f',
  };

  function zone(
    id: string,
    user: typeof rider,
    coordinates: number[][],
    areaSquareMeters: number,
  ) {
    return {
      id,
      userId: user.id,
      user,
      coordinates,
      areaSquareMeters,
      geometryVersion: 2,
    };
  }

  async function mapFor(captures: ReturnType<typeof zone>[]) {
    const find = vi
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(captures);
    const service = new TerritoriesService(
      { find } as unknown as Repository<Territory>,
      {
        findOneByOrFail: vi.fn().mockResolvedValue(rider),
      } as unknown as Repository<User>,
      {} as TerritoryStreetMatcherService,
    );
    const map = await service.map(rider.id);
    expect(find).toHaveBeenLastCalledWith(
      expect.objectContaining({
        order: { capturedAt: 'DESC', createdAt: 'DESC', id: 'DESC' },
      }),
    );
    return map;
  }

  it('awards a Minsk loop all enclosed zones and preserves land outside it', async () => {
    const map = await mapFor([
      zone('minsk', rider, rectangle(27.4, 53.8, 27.7, 54), 435_000_000),
      zone('center', other, rectangle(27.55, 53.904, 27.558, 53.909), 289_400),
      zone('east', other, rectangle(27.61, 53.92, 27.62, 53.93), 725_000),
      zone('outside', other, rectangle(27.8, 53.9, 27.81, 53.91), 725_000),
    ]);
    expect(map.territories.map(({ id }) => id)).toEqual(['minsk', 'outside']);
    expect(map.myAreaSquareMeters).toBe(435_000_000);
    expect(map.leaderboard).toMatchObject([
      { ownerName: 'rider', zonesCaptured: 1, areaSquareMeters: 435_000_000 },
      { ownerName: 'other', zonesCaptured: 1, areaSquareMeters: 725_000 },
    ]);
  });

  it('preserves the total area when a neighborhood is recaptured inside Minsk', async () => {
    const city = rectangle(27.35, 53.79, 27.78, 54.03);
    const neighborhood = rectangle(27.55, 53.904, 27.558, 53.909);
    const cityArea = Math.round(polygonAreaSquareMeters(city));
    const map = await mapFor([
      zone(
        'neighborhood',
        other,
        neighborhood,
        Math.round(polygonAreaSquareMeters(neighborhood)),
      ),
      zone('minsk', rider, city, cityArea),
    ]);
    expect(
      Math.abs(
        map.myAreaSquareMeters + map.territories[0].areaSquareMeters - cityArea,
      ),
    ).toBeLessThanOrEqual(1);
  });

  it('transfers only the overlap and counts split remnants as one zone', async () => {
    const map = await mapFor([
      zone('strip', other, rectangle(1, -1, 2, 5), 6_000),
      zone('older', rider, rectangle(0, 0, 4, 4), 16_000),
    ]);
    expect(map.myAreaSquareMeters).toBe(12_000);
    expect(map.territories[1].polygons).toEqual([
      [rectangle(0, 0, 1, 4)],
      [rectangle(2, 0, 4, 4)],
    ]);
    expect(map.leaderboard[0]).toMatchObject({
      zonesCaptured: 1,
      areaSquareMeters: 12_000,
    });
  });

  it('cuts a hole for a recapture and removes the fully covered first claim', async () => {
    const map = await mapFor([
      zone('recapture', rider, rectangle(0.01, 0.01, 0.03, 0.03), 4_000),
      zone('city', other, rectangle(0, 0, 0.04, 0.04), 16_000),
      zone('original', rider, rectangle(0.01, 0.01, 0.03, 0.03), 4_000),
    ]);
    expect(map.territories).toHaveLength(2);
    expect(map.territories[1].polygons?.[0]).toHaveLength(2);
    expect(map.myAreaSquareMeters).toBe(4_000);
    expect(map.leaderboard[0].areaSquareMeters).toBe(12_000);
  });

  it('counts shared ground once across repeated rides by the same rider', async () => {
    const map = await mapFor([
      zone('second', rider, rectangle(1, 0, 3, 2), 4_000),
      zone('first', rider, rectangle(0, 0, 2, 2), 4_000),
      zone('covered', other, rectangle(0, 0, 3, 2), 6_000),
    ]);
    expect(map.myAreaSquareMeters).toBe(6_000);
    expect(map.leaderboard).toHaveLength(1);
    expect(map.territories[1].coordinates).toEqual(rectangle(0, 0, 1, 2));
  });
});

describe('TerritoriesService', () => {
  it('captures a closed ride loop and assigns its owner a color', async () => {
    const matchedCoordinates = [
      [27.56, 53.9],
      [27.561, 53.9],
      [27.561, 53.901],
      [27.56, 53.901],
      [27.56, 53.9],
    ];
    const matchStreet = vi.fn().mockResolvedValue(matchedCoordinates);
    const streetMatcher = {
      match: matchStreet,
    } as unknown as TerritoryStreetMatcherService;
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
      streetMatcher,
    ).capture(activity);

    expect(captured).toBe(true);
    expect(user.territoryColor).toMatch(/^#[0-9a-f]{6}$/);
    expect(saveUser).toHaveBeenCalledOnce();
    expect(saveTerritory).toHaveBeenCalledWith(
      expect.objectContaining({
        activityId: activity.id,
        userId: activity.userId,
        coordinates: matchedCoordinates,
        areaSquareMeters: expect.any(Number),
        geometryVersion: 2,
      }),
    );
    expect(matchStreet).toHaveBeenCalledWith(activity.points);
  });

  it('rejects a territory trip that does not return to its start', async () => {
    const matchStreet = vi.fn();
    const streetMatcher = {
      match: matchStreet,
    } as unknown as TerritoryStreetMatcherService;
    const service = new TerritoriesService(
      {} as Repository<Territory>,
      {} as Repository<User>,
      streetMatcher,
    );
    const openTrip = Object.assign(new TrackedActivity(), activity, {
      points: [
        ...activity.points.slice(0, -1),
        { lat: 53.905, lon: 27.57, accuracyMeters: 4 },
      ],
    });

    await expect(service.prepareCapture(openTrip)).rejects.toThrow(
      BadRequestException,
    );
    expect(matchStreet).not.toHaveBeenCalled();
  });

  it('totals territories and ranks riders by area, then zone count', async () => {
    const user = {
      id: activity.userId,
      email: 'rider@example.com',
      territoryColor: '#23653d',
    } as User;
    const otherUser = {
      id: '36a75a3f-54d8-4907-bdb8-cefb9961502a',
      email: 'other@example.com',
      territoryColor: '#d9573f',
    } as User;
    const territoriesRepository = {
      find: vi.fn().mockResolvedValue([
        {
          id: 'territory-1',
          userId: user.id,
          user,
          coordinates: [],
          areaSquareMeters: 12_500,
          geometryVersion: 2,
          capturedAt: new Date(),
        },
        {
          id: 'territory-2',
          userId: user.id,
          user,
          coordinates: [],
          areaSquareMeters: 7_500,
          geometryVersion: 2,
          capturedAt: new Date(),
        },
        {
          id: 'territory-3',
          userId: otherUser.id,
          user: otherUser,
          coordinates: [],
          areaSquareMeters: 50_000,
          geometryVersion: 2,
          capturedAt: new Date(),
        },
      ]),
    } as unknown as Repository<Territory>;
    const usersRepository = {
      findOneByOrFail: vi.fn().mockResolvedValue(user),
    } as unknown as Repository<User>;
    const service = new TerritoriesService(
      territoriesRepository,
      usersRepository,
      {} as TerritoryStreetMatcherService,
    );

    const map = await service.map(user.id);

    expect(map.myAreaSquareMeters).toBe(20_000);
    expect(map.leaderboard).toEqual([
      {
        rank: 1,
        ownerName: 'other',
        isOwn: false,
        color: '#d9573f',
        zonesCaptured: 1,
        areaSquareMeters: 50_000,
      },
      {
        rank: 2,
        ownerName: 'rider',
        isOwn: true,
        color: '#23653d',
        zonesCaptured: 2,
        areaSquareMeters: 20_000,
      },
    ]);
  });

  it('uses captured zone count to break equal-area leaderboard ties', async () => {
    const user = {
      id: activity.userId,
      email: 'rider@example.com',
      territoryColor: '#23653d',
    } as User;
    const otherUser = {
      id: '36a75a3f-54d8-4907-bdb8-cefb9961502a',
      email: 'other@example.com',
      territoryColor: '#d9573f',
    } as User;
    const territoriesRepository = {
      find: vi.fn().mockResolvedValue([
        {
          id: 'territory-1',
          userId: user.id,
          user,
          coordinates: [],
          areaSquareMeters: 10_000,
          geometryVersion: 2,
          capturedAt: new Date(),
        },
        {
          id: 'territory-2',
          userId: user.id,
          user,
          coordinates: [],
          areaSquareMeters: 10_000,
          geometryVersion: 2,
          capturedAt: new Date(),
        },
        {
          id: 'territory-3',
          userId: otherUser.id,
          user: otherUser,
          coordinates: [],
          areaSquareMeters: 20_000,
          geometryVersion: 2,
          capturedAt: new Date(),
        },
      ]),
    } as unknown as Repository<Territory>;
    const usersRepository = {
      findOneByOrFail: vi.fn().mockResolvedValue(user),
    } as unknown as Repository<User>;

    const map = await new TerritoriesService(
      territoriesRepository,
      usersRepository,
      {} as TerritoryStreetMatcherService,
    ).map(user.id);

    expect(map.leaderboard.map(({ ownerName }) => ownerName)).toEqual([
      'rider',
      'other',
    ]);
  });

  it('upgrades a legacy territory from its recorded street trace', async () => {
    const user = {
      id: activity.userId,
      email: 'rider@example.com',
      territoryColor: '#23653d',
    } as User;
    const legacy = {
      id: 'territory-1',
      userId: user.id,
      user,
      activity,
      coordinates: [
        [27.56, 53.9],
        [27.561, 53.901],
        [27.56, 53.9],
      ],
      areaSquareMeters: 1_000,
      geometryVersion: 1,
      capturedAt: new Date(),
    } as Territory;
    const matchedCoordinates = [
      [27.56, 53.9],
      [27.561, 53.9],
      [27.561, 53.901],
      [27.56, 53.901],
      [27.56, 53.9],
    ];
    const saveTerritory = vi.fn((territory: Territory) =>
      Promise.resolve(territory),
    );
    const territoriesRepository = {
      find: vi.fn().mockResolvedValue([legacy]),
      save: saveTerritory,
    } as unknown as Repository<Territory>;
    const usersRepository = {
      findOneByOrFail: vi.fn().mockResolvedValue(user),
    } as unknown as Repository<User>;
    const matchStreet = vi.fn().mockResolvedValue(matchedCoordinates);
    const service = new TerritoriesService(
      territoriesRepository,
      usersRepository,
      { match: matchStreet } as unknown as TerritoryStreetMatcherService,
    );

    const map = await service.map(user.id);

    expect(matchStreet).toHaveBeenCalledWith(activity.points);
    expect(saveTerritory).toHaveBeenCalledWith(
      expect.objectContaining({
        coordinates: matchedCoordinates,
        geometryVersion: 2,
      }),
    );
    expect(map.myAreaSquareMeters).toBeGreaterThan(1_000);
  });
});
