import { apiRequest } from './http'

export interface Territory {
  id: string
  ownerName: string
  isOwn: boolean
  color: string
  coordinates: number[][]
  polygons?: number[][][][]
  areaSquareMeters: number
  capturedAt: string
}

export interface TerritoryMapData {
  myColor: string
  myAreaSquareMeters: number
  territories: Territory[]
  leaderboard: TerritoryLeaderboardEntry[]
}

export interface TerritoryLeaderboardEntry {
  rank: number
  ownerName: string
  isOwn: boolean
  color: string
  zonesCaptured: number
  areaSquareMeters: number
}

function authorization(accessToken: string) {
  return { Authorization: `Bearer ${accessToken}` }
}

export const territoriesApi = {
  map(accessToken: string) {
    return apiRequest<TerritoryMapData>('/territories', {
      headers: authorization(accessToken),
    })
  },

  updateColor(accessToken: string, color: string) {
    return apiRequest<{ color: string }>('/territories/color', {
      method: 'PATCH',
      headers: authorization(accessToken),
      body: JSON.stringify({ color }),
    })
  },
}
