import { apiDownload, apiRequest } from './http'

export interface RouteLocation {
  lat: number
  lon: number
}

export interface RouteManeuver {
  instruction: string
  distanceMeters: number
  durationSeconds: number
  beginShapeIndex: number
  endShapeIndex: number
  type: number
}

export interface RouteLeg {
  distanceMeters: number
  durationSeconds: number
  encodedPolyline: string
  maneuvers: RouteManeuver[]
}

export interface RoutePreview {
  distanceMeters: number
  durationSeconds: number
  polylinePrecision: 6
  legs: RouteLeg[]
}

function authenticatedHeaders(accessToken: string) {
  return { Authorization: `Bearer ${accessToken}` }
}

export const routingApi = {
  preview(accessToken: string, locations: RouteLocation[]) {
    return apiRequest<RoutePreview>('/routes/preview', {
      method: 'POST',
      headers: authenticatedHeaders(accessToken),
      body: JSON.stringify({ locations }),
    })
  },

  exportGpx(accessToken: string, name: string, locations: RouteLocation[]) {
    return apiDownload(
      '/routes/export/gpx',
      {
        method: 'POST',
        headers: authenticatedHeaders(accessToken),
        body: JSON.stringify({ name, locations }),
      },
      'odo-route.gpx',
    )
  },
}
