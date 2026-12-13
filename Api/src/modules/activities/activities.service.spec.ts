import type { Repository } from 'typeorm';
import {
  SavedRoute,
  SavedRouteStatus,
} from '../routing/entities/saved-route.entity.js';
import { ActivitiesService } from './activities.service.js';
import { TrackedActivity } from './entities/tracked-activity.entity.js';

const input = {
  clientId: 'fda9c762-4b1f-48bb-9134-132f807993bf',
  plannedRouteId: '67e45f89-a530-4904-b18d-68ca0edfb090',
  plannedRouteName: 'River loop',
  startedAt: '2026-12-04T08:00:00.000Z',
  finishedAt: '2026-12-04T08:20:00.000Z',
  durationSeconds: 1200,
  distanceMeters: 5400,
  points: [
    {
      lat: 53.9,
      lon: 27.56,
      recordedAt: '2026-12-04T08:00:00.000Z',
      accuracyMeters: 4,
      altitudeMeters: null,
      speedMetersPerSecond: null,
    },
    {
      lat: 53.9,
      lon: 27.56,
      recordedAt: '2026-12-04T08:20:00.000Z',
      accuracyMeters: 4,
      altitudeMeters: null,
      speedMetersPerSecond: null,
    },
  ],
};

describe('ActivitiesService', () => {
  it('stores a completed activity for its authenticated owner', async () => {
    const createdAt = new Date('2026-12-04T08:20:01.000Z');
    const id = 'bfb7e85f-c009-4af6-9314-c625657ef245';
    const route = {
      id: input.plannedRouteId,
      userId: 'user-1',
      locations: [
        { lat: 53.89, lon: 27.55 },
        { lat: 53.9, lon: 27.56 },
      ],
      status: SavedRouteStatus.PLANNED,
      completedAt: null,
    } as SavedRoute;
    const saved = {
      id,
      userId: 'user-1',
      ...input,
      startedAt: new Date(input.startedAt),
      finishedAt: new Date(input.finishedAt),
      createdAt,
    } as TrackedActivity;
    const findExisting = vi.fn().mockResolvedValue(null);
    const createActivity = vi.fn((activity: TrackedActivity) => activity);
    const saveActivity = vi.fn().mockResolvedValue(saved);
    const findRoute = vi.fn().mockResolvedValue(route);
    const activitiesRepository = {
      findOneBy: findExisting,
      create: createActivity,
      save: saveActivity,
    } as unknown as Repository<TrackedActivity>;
    const routesRepository = {
      findOneBy: findRoute,
      save: vi.fn((savedRoute: SavedRoute) => Promise.resolve(savedRoute)),
    } as unknown as Repository<SavedRoute>;
    const service = new ActivitiesService(
      activitiesRepository,
      routesRepository,
    );

    const result = await service.create('user-1', input);

    expect(findRoute).toHaveBeenCalledWith({
      id: input.plannedRouteId,
      userId: 'user-1',
    });
    expect(createActivity).toHaveBeenCalledWith(
      expect.objectContaining({
        clientId: input.clientId,
        userId: 'user-1',
        distanceMeters: 5400,
      }),
    );
    expect(result).toEqual({
      id,
      clientId: input.clientId,
      plannedRouteId: input.plannedRouteId,
      plannedRouteName: input.plannedRouteName,
      startedAt: new Date(input.startedAt),
      finishedAt: new Date(input.finishedAt),
      durationSeconds: 1200,
      distanceMeters: 5400,
      pointCount: 2,
      createdAt,
      status: 'completed',
      mode: 'ride',
      territoryCaptured: false,
    });
    expect(route.status).toBe(SavedRouteStatus.COMPLETED);
    expect(route.completedAt).toEqual(new Date(input.finishedAt));
  });

  it('returns an existing activity when a queued upload is retried', async () => {
    const existing = {
      id: 'bfb7e85f-c009-4af6-9314-c625657ef245',
      userId: 'user-1',
      ...input,
      startedAt: new Date(input.startedAt),
      finishedAt: new Date(input.finishedAt),
      createdAt: new Date('2026-12-04T08:20:01.000Z'),
    } as TrackedActivity;
    const findExisting = vi.fn().mockResolvedValue(existing);
    const createActivity = vi.fn();
    const saveActivity = vi.fn();
    const retriedRoute = {
      id: input.plannedRouteId,
      userId: 'user-1',
      locations: [
        { lat: 53.89, lon: 27.55 },
        { lat: 53.9, lon: 27.56 },
      ],
      status: SavedRouteStatus.PLANNED,
      completedAt: null,
    } as SavedRoute;
    const findRoute = vi.fn().mockResolvedValue(retriedRoute);
    const saveRoute = vi
      .fn()
      .mockImplementation((route: SavedRoute) => Promise.resolve(route));
    const activitiesRepository = {
      findOneBy: findExisting,
      create: createActivity,
      save: saveActivity,
    } as unknown as Repository<TrackedActivity>;
    const routesRepository = {
      findOneBy: findRoute,
      save: saveRoute,
    } as unknown as Repository<SavedRoute>;

    const result = await new ActivitiesService(
      activitiesRepository,
      routesRepository,
    ).create('user-1', input);

    expect(result.id, existing.id);
    expect(saveActivity).not.toHaveBeenCalled();
    expect(findRoute).toHaveBeenCalledWith({
      id: input.plannedRouteId,
      userId: 'user-1',
    });
    expect(saveRoute).toHaveBeenCalledOnce();
  });

  it('keeps a planned route open when the ride ends away from its destination', async () => {
    const route = {
      id: input.plannedRouteId,
      userId: 'user-1',
      locations: [
        { lat: 53.89, lon: 27.55 },
        { lat: 53.91, lon: 27.58 },
      ],
      status: SavedRouteStatus.PLANNED,
      completedAt: null,
    } as SavedRoute;
    const saved = {
      id: 'bfb7e85f-c009-4af6-9314-c625657ef245',
      userId: 'user-1',
      ...input,
      startedAt: new Date(input.startedAt),
      finishedAt: new Date(input.finishedAt),
      createdAt: new Date('2026-12-04T08:20:01.000Z'),
    } as TrackedActivity;
    const activitiesRepository = {
      findOneBy: vi.fn().mockResolvedValue(null),
      create: vi.fn((activity: TrackedActivity) => activity),
      save: vi.fn().mockResolvedValue(saved),
    } as unknown as Repository<TrackedActivity>;
    const saveRoute = vi.fn();
    const routesRepository = {
      findOneBy: vi.fn().mockResolvedValue(route),
      save: saveRoute,
    } as unknown as Repository<SavedRoute>;

    await new ActivitiesService(activitiesRepository, routesRepository).create(
      'user-1',
      input,
    );

    expect(route.status).toBe(SavedRouteStatus.PLANNED);
    expect(route.completedAt).toBeNull();
    expect(saveRoute).not.toHaveBeenCalled();
  });
});
