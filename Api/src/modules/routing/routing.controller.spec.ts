import type { FastifyReply } from 'fastify';
import type { DestinationSearchService } from './destination-search.service.js';
import { createRouteAlternativesSchema } from './dto/create-route.dto.js';
import { exportRouteSchema } from './dto/export-route.dto.js';
import { saveRouteSchema } from './dto/save-route.dto.js';
import { RoutingController } from './routing.controller.js';
import type { RoutingService } from './routing.service.js';

const locations = [
  { lat: 53.9006, lon: 27.559 },
  { lat: 53.9111, lon: 27.5733 },
];

describe('RoutingController', () => {
  it('serves GPX exports as private file downloads', async () => {
    const createGpxExport = vi.fn().mockResolvedValue({
      content: '<gpx></gpx>',
      contentType: 'application/gpx+xml; charset=utf-8',
      filename: 'morning-ride.gpx',
    });
    const controller = new RoutingController(
      { createGpxExport } as unknown as RoutingService,
      {} as DestinationSearchService,
    );
    const reply = { header: vi.fn() };
    reply.header.mockReturnValue(reply);

    const content = await controller.exportGpx(
      { locations, name: 'Morning ride' },
      reply as unknown as FastifyReply,
    );

    expect(content).toBe('<gpx></gpx>');
    expect(reply.header).toHaveBeenCalledWith(
      'Content-Type',
      'application/gpx+xml; charset=utf-8',
    );
    expect(reply.header).toHaveBeenCalledWith(
      'Content-Disposition',
      'attachment; filename="morning-ride.gpx"',
    );
    expect(reply.header).toHaveBeenCalledWith(
      'Cache-Control',
      'private, no-store',
    );
    expect(reply.header).toHaveBeenCalledWith(
      'X-Content-Type-Options',
      'nosniff',
    );
  });

  it('uses a default name when an export name is omitted', () => {
    expect(exportRouteSchema.parse({ locations })).toEqual({
      locations,
      name: 'Odo bicycle route',
      prioritizeBikeRoutes: false,
    });
  });

  it('rejects fully overlapping routes but accepts a closed loop', () => {
    const overlappingLocations = [locations[0], locations[0]];
    const closedLoopLocations = [locations[0], locations[1], locations[0]];

    expect(
      createRouteAlternativesSchema.safeParse({
        locations: overlappingLocations,
      }).success,
    ).toBe(false);
    expect(
      exportRouteSchema.safeParse({
        locations: overlappingLocations,
        name: 'Invalid route',
      }).success,
    ).toBe(false);
    expect(
      saveRouteSchema.safeParse({
        locations: overlappingLocations,
        name: 'Invalid route',
      }).success,
    ).toBe(false);

    expect(
      createRouteAlternativesSchema.safeParse({
        locations: closedLoopLocations,
      }).success,
    ).toBe(true);
  });
});
