import { ConfigService } from '@nestjs/config';
import type { TrackedPoint } from '../activities/activities.types.js';
import { TerritoryStreetMatcherService } from './territory-street-matcher.service.js';

function encodePolyline6(points: Array<{ lat: number; lon: number }>): string {
  let latitude = 0;
  let longitude = 0;

  const encodeValue = (value: number): string => {
    let remaining = value < 0 ? ~(value << 1) : value << 1;
    let result = '';
    while (remaining >= 0x20) {
      result += String.fromCharCode((0x20 | (remaining & 0x1f)) + 63);
      remaining >>= 5;
    }
    return result + String.fromCharCode(remaining + 63);
  };

  return points
    .map((point) => {
      const nextLatitude = Math.round(point.lat * 1_000_000);
      const nextLongitude = Math.round(point.lon * 1_000_000);
      const encoded =
        encodeValue(nextLatitude - latitude) +
        encodeValue(nextLongitude - longitude);
      latitude = nextLatitude;
      longitude = nextLongitude;
      return encoded;
    })
    .join('');
}

const trace = [
  { lat: 53.9, lon: 27.56 },
  { lat: 53.9, lon: 27.561 },
  { lat: 53.901, lon: 27.561 },
  { lat: 53.901, lon: 27.56 },
];

const trackedPoints = trace.map((point, index): TrackedPoint => ({
  ...point,
  recordedAt: new Date(Date.UTC(2026, 11, 13, 10, index)).toISOString(),
  accuracyMeters: 4,
  altitudeMeters: null,
  speedMetersPerSecond: 5,
}));

function createService(): TerritoryStreetMatcherService {
  const config = {
    getOrThrow: vi.fn((key: string) => {
      if (key === 'VALHALLA_URL') return 'http://valhalla:8002/';
      if (key === 'VALHALLA_TIMEOUT_MS') return 5_000;
      throw new Error(`Unexpected configuration key: ${key}`);
    }),
  } as unknown as ConfigService;
  return new TerritoryStreetMatcherService(config);
}

describe('TerritoryStreetMatcherService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('map matches the recorded bicycle trace and closes the boundary', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          trip: {
            legs: [{ shape: encodePolyline6(trace) }],
          },
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const coordinates = await createService().match(trackedPoints);

    expect(fetchMock).toHaveBeenCalledWith(
      'http://valhalla:8002/trace_route',
      expect.objectContaining({ method: 'POST' }),
    );
    const request = fetchMock.mock.calls[0]?.[1];
    if (typeof request?.body !== 'string') {
      throw new Error('Expected the Valhalla request body to be JSON');
    }
    const body = JSON.parse(request.body) as {
      costing: string;
      shape_match: string;
      shape: Array<{ type: string }>;
    };
    expect(body.costing).toBe('bicycle');
    expect(body.shape_match).toBe('map_snap');
    expect(body.shape[0]?.type).toBe('break');
    expect(body.shape.at(-1)?.type).toBe('break');
    expect(coordinates).toEqual([
      [27.56, 53.9],
      [27.561, 53.9],
      [27.561, 53.901],
      [27.56, 53.901],
      [27.56, 53.9],
    ]);
  });
});
