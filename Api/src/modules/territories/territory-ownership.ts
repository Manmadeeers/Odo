import clipping, { type MultiPolygon, type Polygon } from 'polygon-clipping';
import type { Territory } from './entities/territory.entity.js';

type Capture = Pick<
  Territory,
  'id' | 'userId' | 'user' | 'capturedAt' | 'coordinates' | 'areaSquareMeters'
>;

function bounds(coordinates: number[][]) {
  let west = Infinity;
  let east = -Infinity;
  let south = Infinity;
  let north = -Infinity;
  for (const [lon, lat] of coordinates) {
    west = Math.min(west, lon);
    east = Math.max(east, lon);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }
  return { west, east, south, north };
}

const RADIANS = Math.PI / 180;
const EARTH_RADIUS_METERS = 6_371_000;

// Integrate sin(latitude) along each straight lon/lat edge. Splitting an
// edge during clipping preserves its contribution, even for city-sized loops.
export function polygonAreaSquareMeters(ring: number[][]): number {
  const baseline = Math.sin(ring[0][1] * RADIANS);
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const [lon, lat] = ring[i];
    const [nextLon, nextLat] = ring[(i + 1) % ring.length];
    const halfDelta = ((nextLat - lat) * RADIANS) / 2;
    const meanSine =
      Math.sin(((lat + nextLat) * RADIANS) / 2) *
      (halfDelta === 0 ? 1 : Math.sin(halfDelta) / halfDelta);
    area += (nextLon - lon) * RADIANS * (meanSine - baseline);
  }
  return Math.abs(area) * EARTH_RADIUS_METERS ** 2;
}

function remainingArea(polygons: MultiPolygon): number {
  let area = 0;
  for (const [outer, ...holes] of polygons) {
    area += polygonAreaSquareMeters(outer);
    for (const hole of holes) area -= polygonAreaSquareMeters(hole);
  }
  return area;
}

// Process newest first. Keep the original loops for ride history, offline
// uploads and geometry upgrades. Each ride contributes at most one zone.
export function resolveOwnership(
  captures: Capture[],
): (Capture & { polygons?: MultiPolygon })[] {
  const newer: { bounds: ReturnType<typeof bounds>; polygon: Polygon }[] = [];
  return captures.flatMap((capture) => {
    const box = bounds(capture.coordinates);
    const clips = newer
      .filter(
        ({ bounds: other }) =>
          other.west < box.east &&
          other.east > box.west &&
          other.south < box.north &&
          other.north > box.south,
      )
      .map(({ polygon }) => polygon);
    const polygon: Polygon = [
      capture.coordinates.map(([lon, lat]) => [lon, lat]),
    ];
    const polygons = clips.length
      ? clipping.difference(polygon, clips)
      : [polygon];
    // A fully covered loop adds nothing to the mask for subsequent rides.
    if (!polygons.length) return [];
    newer.push({ bounds: box, polygon });
    if (!clips.length) return [capture];

    // Use the stored area scale, including for legacy captures.
    const original = polygonAreaSquareMeters(capture.coordinates);
    const remaining = remainingArea(polygons);
    if (remaining >= original) return [capture];

    const areaSquareMeters = Math.round(
      capture.areaSquareMeters * (remaining / original),
    );
    if (areaSquareMeters <= 0) return [];
    return [
      {
        ...capture,
        coordinates: polygons[0][0],
        polygons:
          polygons.length > 1 || polygons[0].length > 1 ? polygons : undefined,
        areaSquareMeters,
      },
    ];
  });
}
