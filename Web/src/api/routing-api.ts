import { apiDownload, apiRequest } from './http'

export interface RouteLocation {
  lat: number
  lon: number
}

export interface DestinationMatch {
  label: string
  context: string
  point: RouteLocation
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

export type RouteProfile = 'fastest' | 'bike' | 'hybrid'

export interface RouteAlternative extends RoutePreview {
  profile: RouteProfile
}

export interface SavedRoute {
  id: string
  name: string
  distanceMeters: number
  durationSeconds: number
  waypointCount: number
  createdAt: string
  status: 'planned' | 'completed'
  completedAt: string | null
  isShared: boolean
  sharedAt: string | null
}

export interface SavedRouteDetail extends SavedRoute {
  encodedPolylines: string[]
}

export interface SocialRoute {
  id: string
  name: string
  distanceMeters: number
  durationSeconds: number
  waypointCount: number
  encodedPolylines: string[]
  sharedAt: string
  authorName: string
  isOwn: boolean
}

function authenticatedHeaders(accessToken: string) {
  return { Authorization: `Bearer ${accessToken}` }
}

export const routingApi = {
  searchDestinations(accessToken: string, query: string, locale: 'en' | 'ru') {
    return apiRequest<DestinationMatch[]>('/routes/destinations/search', {
      method: 'POST',
      headers: authenticatedHeaders(accessToken),
      body: JSON.stringify({ query, locale }),
    })
  },

  preview(
    accessToken: string,
    locations: RouteLocation[],
    routeProfile?: RouteProfile,
  ) {
    return apiRequest<RoutePreview>('/routes/preview', {
      method: 'POST',
      headers: authenticatedHeaders(accessToken),
      body: JSON.stringify({ locations, routeProfile }),
    })
  },

  alternatives(accessToken: string, locations: RouteLocation[]) {
    return apiRequest<RouteAlternative[]>('/routes/alternatives', {
      method: 'POST',
      headers: authenticatedHeaders(accessToken),
      body: JSON.stringify({ locations }),
    })
  },

  exportGpx(
    accessToken: string,
    name: string,
    locations: RouteLocation[],
    routeProfile?: RouteProfile,
  ) {
    return apiDownload(
      '/routes/export/gpx',
      {
        method: 'POST',
        headers: authenticatedHeaders(accessToken),
        body: JSON.stringify({ name, locations, routeProfile }),
      },
      'odo-route.gpx',
    )
  },

  listSaved(accessToken: string) {
    return apiRequest<SavedRoute[]>('/routes/saved', {
      headers: authenticatedHeaders(accessToken),
    })
  },

  getSaved(accessToken: string, routeId: string) {
    return apiRequest<SavedRouteDetail>(`/routes/saved/${routeId}`, {
      headers: authenticatedHeaders(accessToken),
    })
  },

  save(
    accessToken: string,
    name: string,
    locations: RouteLocation[],
    routeProfile?: RouteProfile,
  ) {
    return apiRequest<SavedRoute>('/routes/saved', {
      method: 'POST',
      headers: authenticatedHeaders(accessToken),
      body: JSON.stringify({ name, locations, routeProfile }),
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
