import type { RouteLocation } from '../api/routing-api'

export function decodePolyline6(encoded: string): RouteLocation[] {
  const coordinates: RouteLocation[] = []
  let index = 0
  let latitude = 0
  let longitude = 0

  function decodeValue() {
    let result = 0
    let shift = 0

    while (true) {
      if (index >= encoded.length || shift > 30) {
        throw new Error('The route contains invalid map geometry')
      }

      const value = encoded.charCodeAt(index) - 63
      index += 1
      if (value < 0 || value > 63) {
        throw new Error('The route contains invalid map geometry')
      }

      result |= (value & 0x1f) << shift
      shift += 5
      if (value < 0x20) break
    }

    return result & 1 ? ~(result >> 1) : result >> 1
  }

  while (index < encoded.length) {
    latitude += decodeValue()
    longitude += decodeValue()
    coordinates.push({
      lat: latitude / 1_000_000,
      lon: longitude / 1_000_000,
    })
  }

  if (!coordinates.length) {
    throw new Error('The route contains invalid map geometry')
  }

  return coordinates
}
