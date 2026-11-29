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

export interface SavedRoute {
  id: string
  name: string
  distanceMeters: number
  durationSeconds: number
  waypointCount: number
  createdAt: string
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

  listSaved(accessToken: string) {
    return apiRequest<SavedRoute[]>('/routes/saved', {
      headers: authenticatedHeaders(accessToken),
    })
  },

  save(accessToken: string, name: string, locations: RouteLocation[]) {
    return apiRequest<SavedRoute>('/routes/saved', {
      method: 'POST',
      headers: authenticatedHeaders(accessToken),
      body: JSON.stringify({ name, locations }),
    })
  },

  deleteSaved(accessToken: string, routeId: string) {
    return apiRequest<void>(`/routes/saved/${routeId}`, {
      method: 'DELETE',
      headers: authenticatedHeaders(accessToken),
    })
  },

  exportSavedGpx(accessToken: string, routeId: string) {
    return apiDownload(
      `/routes/saved/${routeId}/export/gpx`,
      {
        method: 'POST',
        headers: authenticatedHeaders(accessToken),
      },
      'odo-route.gpx',
    )
  },
}
