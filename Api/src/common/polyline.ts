export interface GeographicPoint {
  lat: number;
  lon: number;
}

export function decodePolyline6(encoded: string): GeographicPoint[] {
  const coordinates: GeographicPoint[] = [];
  let index = 0;
  let latitude = 0;
  let longitude = 0;

  const decodeValue = (): number => {
    let result = 0;
    let shift = 0;

    while (true) {
      if (index >= encoded.length || shift > 30) {
        throw new Error('Invalid encoded polyline');
      }

      const value = encoded.charCodeAt(index) - 63;
      index += 1;
      if (value < 0 || value > 63) {
        throw new Error('Invalid encoded polyline');
      }

      result |= (value & 0x1f) << shift;
      shift += 5;
      if (value < 0x20) break;
    }

    return result & 1 ? ~(result >> 1) : result >> 1;
  };

  while (index < encoded.length) {
    latitude += decodeValue();
    longitude += decodeValue();
    coordinates.push({
      lat: latitude / 1_000_000,
      lon: longitude / 1_000_000,
    });
  }

  if (!coordinates.length) {
    throw new Error('Invalid encoded polyline');
  }

  return coordinates;
}
