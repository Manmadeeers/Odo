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
  isShared: boolean
  sharedAt: string | null
}

export interface SocialRoute {
  id: string
  name: string
  distanceMeters: number
  durationSeconds: number
  waypointCount: number
  sharedAt: string
  authorName: string
  isOwn: boolean
}

function authenticatedHeaders(accessToken: string) {
  return { Authorization: `Bearer ${accessToken}` }
}

export const routingApi = {
  preview(
    accessToken: string,
    locations: RouteLocation[],
    prioritizeBikeRoutes = false,
  ) {
    return apiRequest<RoutePreview>('/routes/preview', {
      method: 'POST',
      headers: authenticatedHeaders(accessToken),
      body: JSON.stringify({ locations, prioritizeBikeRoutes }),
    })
  },

  exportGpx(
    accessToken: string,
    name: string,
    locations: RouteLocation[],
    prioritizeBikeRoutes = false,
  ) {
    return apiDownload(
      '/routes/export/gpx',
      {
        method: 'POST',
        headers: authenticatedHeaders(accessToken),
        body: JSON.stringify({ name, locations, prioritizeBikeRoutes }),
      },
      'odo-route.gpx',
    )
  },

  listSaved(accessToken: string) {
    return apiRequest<SavedRoute[]>('/routes/saved', {
      headers: authenticatedHeaders(accessToken),
    })
  },

  save(
    accessToken: string,
    name: string,
    locations: RouteLocation[],
    prioritizeBikeRoutes = false,
  ) {
    return apiRequest<SavedRoute>('/routes/saved', {
      method: 'POST',
      headers: authenticatedHeaders(accessToken),
      body: JSON.stringify({ name, locations, prioritizeBikeRoutes }),
    })
  },

  deleteSaved(accessToken: string, routeId: string) {
    return apiRequest<void>(`/routes/saved/${routeId}`, {
      method: 'DELETE',
      headers: authenticatedHeaders(accessToken),
    })
  },

  setSharing(accessToken: string, routeId: string, isShared: boolean) {
    return apiRequest<SavedRoute>(`/routes/saved/${routeId}/share`, {
      method: 'PATCH',
      headers: authenticatedHeaders(accessToken),
      body: JSON.stringify({ isShared }),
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

  listSocial(accessToken: string) {
    return apiRequest<SocialRoute[]>('/routes/social', {
      headers: authenticatedHeaders(accessToken),
    })
  },

  exportSocialGpx(accessToken: string, routeId: string) {
    return apiDownload(
      `/routes/social/${routeId}/export/gpx`,
      {
        method: 'POST',
        headers: authenticatedHeaders(accessToken),
      },
      'odo-shared-route.gpx',
    )
  },
}
