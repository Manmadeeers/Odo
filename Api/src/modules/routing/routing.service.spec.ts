import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Repository } from 'typeorm';
import { SavedRoute, SavedRouteStatus } from './entities/saved-route.entity.js';
import { RoutingService } from './routing.service.js';

const valhallaResponse = {
  trip: {
    summary: { length: 5.42, time: 1180.4 },
    legs: [
      {
        summary: { length: 5.42, time: 1180.4 },
        shape: '??A@',
        maneuvers: [
          {
            instruction: 'Cycle north',
            length: 0.12,
            time: 30.2,
            begin_shape_index: 0,
            end_shape_index: 1,
            type: 1,
          },
        ],
      },
    ],
  },
};

function createService(
  savedRoutesRepository = {} as Repository<SavedRoute>,
): RoutingService {
  const configService = {
    getOrThrow: vi.fn((key: string) => {
      if (key === 'VALHALLA_URL') return 'http://valhalla:8002/';
      if (key === 'VALHALLA_TIMEOUT_MS') return 5000;
      throw new Error(`Unexpected configuration key: ${key}`);
    }),
  } as unknown as ConfigService;

  return new RoutingService(configService, savedRoutesRepository);
}

describe('RoutingService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('requests a bicycle route and normalizes the Valhalla response', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(JSON.stringify(valhallaResponse), { status: 200 }),
      );
    vi.stubGlobal('fetch', fetchMock);
    const service = createService();

    const route = await service.createPreview({
      locations: [
        { lat: 53.9006, lon: 27.559 },
        { lat: 53.9111, lon: 27.5733 },
      ],
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledWith(
      'http://valhalla:8002/route',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          locations: [
            { lat: 53.9006, lon: 27.559 },
            { lat: 53.9111, lon: 27.5733 },
          ],
          costing: 'bicycle',
          units: 'kilometers',
          language: 'en-US',
          directions_type: 'instructions',
        }),
      }),
    );
    expect(route).toEqual({
      distanceMeters: 5420,
      durationSeconds: 1180,
      polylinePrecision: 6,
      legs: [
        {
          distanceMeters: 5420,
          durationSeconds: 1180,
          encodedPolyline: '??A@',
          maneuvers: [
            {
              instruction: 'Cycle north',
              distanceMeters: 120,
              durationSeconds: 30,
              beginShapeIndex: 0,
              endShapeIndex: 1,
              type: 1,
            },
          ],
        },
      ],
    });
  });

  it('applies bike-oriented costing when the legacy preference is enabled', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(JSON.stringify(valhallaResponse), { status: 200 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await createService().createPreview({
      locations: [
        { lat: 53.9006, lon: 27.559 },
        { lat: 53.9111, lon: 27.5733 },
      ],
      prioritizeBikeRoutes: true,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'http://valhalla:8002/route',
      expect.objectContaining({
        body: JSON.stringify({
          locations: [
            { lat: 53.9006, lon: 27.559 },
            { lat: 53.9111, lon: 27.5733 },
          ],
          costing: 'bicycle',
          costing_options: {
            bicycle: {
              bicycle_type: 'hybrid',
              use_roads: 0,
              use_hills: 0.25,
              avoid_bad_surfaces: 0.8,
              exclude_ramp: true,
            },
          },
          units: 'kilometers',
          language: 'en-US',
          directions_type: 'instructions',
        }),
      }),
    );
  });

  it('generates fastest, bike-oriented, and hybrid alternatives', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(() =>
        Promise.resolve(
          new Response(JSON.stringify(valhallaResponse), { status: 200 }),
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    const alternatives = await createService().createAlternatives({
      locations: [
        { lat: 53.9006, lon: 27.559 },
        { lat: 53.9111, lon: 27.5733 },
      ],
    });

    expect(alternatives.map(({ profile }) => profile)).toEqual([
      'fastest',
      'bike',
      'hybrid',
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const costingOptions = fetchMock.mock.calls.map(([, request]) => {
      if (typeof request?.body !== 'string') {
        throw new Error('Expected the Valhalla request body to be JSON');
      }
      const body = JSON.parse(request.body) as {
        costing_options: { bicycle: unknown };
      };
      return body.costing_options.bicycle;
    });

    expect(costingOptions).toEqual([
      {
        bicycle_type: 'hybrid',
        use_roads: 0,
        use_hills: 1,
        avoid_bad_surfaces: 0,
        exclude_ramp: true,
      },
      {
        bicycle_type: 'hybrid',
        use_roads: 0,
        use_hills: 0.25,
        avoid_bad_surfaces: 0.8,
        exclude_ramp: true,
      },
      {
        bicycle_type: 'hybrid',
        use_roads: 0,
        use_hills: 0.5,
        avoid_bad_surfaces: 0.5,
        exclude_ramp: true,
      },
    ]);
  });

  it('exports the bicycle route as a safe GPX 1.1 document', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          new Response(JSON.stringify(valhallaResponse), { status: 200 }),
        ),
    );

    const exportedRoute = await createService().createGpxExport({
      locations: [
        { lat: 53.9006, lon: 27.559 },
        { lat: 53.9111, lon: 27.5733 },
      ],
      name: 'City & River <Ride>',
    });

    expect(exportedRoute.contentType).toBe(
      'application/gpx+xml; charset=utf-8',
    );
    expect(exportedRoute.filename).toBe('city-river-ride.gpx');
    expect(exportedRoute.content).toContain(
      '<name>City &amp; River &lt;Ride&gt;</name>',
    );
    expect(exportedRoute.content).toContain(
      '<trkpt lat="0.000000" lon="0.000000"></trkpt>',
    );
    expect(exportedRoute.content).toContain(
      '<trkpt lat="0.000001" lon="-0.000001"></trkpt>',
    );
    expect(exportedRoute.content).toContain('<type>cycling</type>');
  });

  it('saves a planned route for the authenticated user', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          new Response(JSON.stringify(valhallaResponse), { status: 200 }),
        ),
    );
    const savedRoute = {
      id: 'bed3c42f-e536-49dd-990d-72ae2b5eb642',
      userId: 'user-1',
      name: 'Morning ride',
      locations: [
        { lat: 53.9006, lon: 27.559 },
        { lat: 53.9111, lon: 27.5733 },
      ],
      distanceMeters: 5420,
      durationSeconds: 1180,
      encodedPolylines: ['??A@'],
      status: SavedRouteStatus.PLANNED,
      completedAt: null,
      createdAt: new Date('2026-11-29T08:00:00.000Z'),
      isShared: false,
      sharedAt: null,
    } as SavedRoute;
    const createRoute = vi.fn((route: SavedRoute) => route);
    const saveRoute = vi.fn().mockResolvedValue(savedRoute);
    const repository = {
      create: createRoute,
      save: saveRoute,
    } as unknown as Repository<SavedRoute>;

    const result = await createService(repository).saveRoute('user-1', {
      name: 'Morning ride',
      locations: savedRoute.locations,
    });

    expect(createRoute).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        name: 'Morning ride',
        distanceMeters: 5420,
        durationSeconds: 1180,
        encodedPolylines: ['??A@'],
        status: SavedRouteStatus.PLANNED,
        completedAt: null,
      }),
    );
    expect(result).toEqual({
      id: savedRoute.id,
      name: 'Morning ride',
      distanceMeters: 5420,
      durationSeconds: 1180,
      waypointCount: 2,
      createdAt: savedRoute.createdAt,
      status: SavedRouteStatus.PLANNED,
      completedAt: null,
      isShared: false,
      sharedAt: null,
    });
  });

  it('only lets an owner share their saved route', async () => {
    const savedRoute = {
      id: 'bed3c42f-e536-49dd-990d-72ae2b5eb642',
      userId: 'user-1',
      name: 'Morning ride',
      locations: [
        { lat: 53.9006, lon: 27.559 },
        { lat: 53.9111, lon: 27.5733 },
      ],
      distanceMeters: 5420,
      durationSeconds: 1180,
      encodedPolylines: ['??A@'],
      status: SavedRouteStatus.PLANNED,
      completedAt: null,
      createdAt: new Date('2026-11-29T08:00:00.000Z'),
      isShared: false,
      sharedAt: null,
    } as SavedRoute;
    const findRoute = vi.fn().mockResolvedValue(savedRoute);
    const saveRoute = vi.fn((route: SavedRoute) => Promise.resolve(route));
    const repository = {
      findOneBy: findRoute,
      save: saveRoute,
    } as unknown as Repository<SavedRoute>;

    const result = await createService(repository).setRouteSharing(
      'user-1',
      savedRoute.id,
      { isShared: true },
    );

    expect(findRoute).toHaveBeenCalledWith({
      id: savedRoute.id,
      userId: 'user-1',
    });
    expect(savedRoute.isShared).toBe(true);
    expect(savedRoute.sharedAt).toBeInstanceOf(Date);
    expect(result.isShared).toBe(true);
  });

  it('includes map geometry for routes in the social feed', async () => {
    const sharedAt = new Date('2026-12-01T10:00:00.000Z');
    const sharedRoute = {
      id: 'bed3c42f-e536-49dd-990d-72ae2b5eb642',
      userId: 'user-2',
      name: 'Riverside loop',
      locations: [
        { lat: 53.9006, lon: 27.559 },
        { lat: 53.9111, lon: 27.5733 },
      ],
      distanceMeters: 5420,
      durationSeconds: 1180,
      encodedPolylines: ['??A@'],
      sharedAt,
      isShared: true,
      user: { email: 'alex@example.com', displayName: 'Alex Rider' },
    } as SavedRoute;
    const findRoutes = vi.fn().mockResolvedValue([sharedRoute]);
    const repository = {
      find: findRoutes,
    } as unknown as Repository<SavedRoute>;

    const result = await createService(repository).listSocialRoutes('user-1');

    expect(findRoutes).toHaveBeenCalledWith({
      where: { isShared: true },
      relations: { user: true },
      order: { sharedAt: 'DESC' },
    });
    expect(result).toEqual([
      {
        id: sharedRoute.id,
        name: sharedRoute.name,
        distanceMeters: 5420,
        durationSeconds: 1180,
        waypointCount: 2,
        encodedPolylines: ['??A@'],
        sharedAt,
        authorName: 'Alex Rider',
        isOwn: false,
      },
    ]);
  });

  it('scopes saved route queries to the authenticated user', async () => {
    const findRoutes = vi.fn().mockResolvedValue([]);
    const deleteRoutes = vi.fn().mockResolvedValue({ affected: 1 });
    const repository = {
      find: findRoutes,
      delete: deleteRoutes,
    } as unknown as Repository<SavedRoute>;
    const service = createService(repository);

    await service.listSavedRoutes('user-1');
    await service.deleteSavedRoute('user-1', 'route-1');

    expect(findRoutes).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      order: { createdAt: 'DESC' },
    });
    expect(deleteRoutes).toHaveBeenCalledWith({
      id: 'route-1',
      userId: 'user-1',
    });
  });

  it('rejects an invalid route shape during GPX export', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>().mockResolvedValue(
        new Response(
          JSON.stringify({
            ...valhallaResponse,
            trip: {
              ...valhallaResponse.trip,
              legs: [{ ...valhallaResponse.trip.legs[0], shape: '~' }],
            },
          }),
          { status: 200 },
        ),
      ),
    );

    await expect(
      createService().createGpxExport({
        locations: [
          { lat: 53.9, lon: 27.5 },
          { lat: 53.91, lon: 27.6 },
        ],
        name: 'Broken route',
      }),
    ).rejects.toEqual(
      new BadGatewayException(
        'The routing service returned an invalid route shape',
      ),
    );
  });

  it('turns Valhalla input errors into bad requests', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>().mockResolvedValue(
        new Response(JSON.stringify({ error: 'No path could be found' }), {
          status: 400,
        }),
      ),
    );

    await expect(
      createService().createPreview({
        locations: [
          { lat: 53.9, lon: 27.5 },
          { lat: 53.91, lon: 27.6 },
        ],
      }),
    ).rejects.toEqual(new BadRequestException('No path could be found'));
  });

  it('reports timeouts separately from other upstream failures', async () => {
    const timeout = new Error('timed out');
    timeout.name = 'TimeoutError';
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(timeout));

    await expect(
      createService().createPreview({
        locations: [
          { lat: 53.9, lon: 27.5 },
          { lat: 53.91, lon: 27.6 },
        ],
      }),
    ).rejects.toBeInstanceOf(GatewayTimeoutException);

    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>().mockRejectedValue(new Error('connection refused')),
    );

    await expect(
      createService().createPreview({
        locations: [
          { lat: 53.9, lon: 27.5 },
          { lat: 53.91, lon: 27.6 },
        ],
      }),
    ).rejects.toBeInstanceOf(BadGatewayException);
  });
});
