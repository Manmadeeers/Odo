import { apiRequest } from './http'

export interface RiderSuggestion {
  id: string
  displayName: string
}

export interface TeamMember extends RiderSuggestion {
  isAdmin: boolean
}

export interface Team {
  id: string
  name: string
  isAdmin: boolean
  members: TeamMember[]
}

function authorization(token: string) {
  return { Authorization: `Bearer ${token}` }
}

export const teamsApi = {
  list(token: string) {
    return apiRequest<Team[]>('/social/teams', {
      headers: authorization(token),
    })
  },
  create(token: string, name: string) {
    return apiRequest<Team>('/social/teams', {
      method: 'POST',
      headers: authorization(token),
      body: JSON.stringify({ name }),
    })
  },
  delete(token: string, teamId: string) {
    return apiRequest<void>(`/social/teams/${teamId}`, {
      method: 'DELETE',
      headers: authorization(token),
    })
  },
  candidates(
    token: string,
    teamId: string,
    query: string,
    signal: AbortSignal,
  ) {
    const params = new URLSearchParams({ q: query })
    return apiRequest<RiderSuggestion[]>(
      `/social/teams/${teamId}/candidates?${params}`,
      {
        headers: authorization(token),
        signal,
      },
    )
  },
  add(token: string, teamId: string, displayName: string, riderId?: string) {
    return apiRequest<Team>(`/social/teams/${teamId}/members`, {
      method: 'POST',
      headers: authorization(token),
      body: JSON.stringify({ displayName, riderId }),
    })
  },
  remove(token: string, teamId: string, memberId: string) {
    return apiRequest<Team>(`/social/teams/${teamId}/members/${memberId}`, {
      method: 'DELETE',
      headers: authorization(token),
    })
  },
}
