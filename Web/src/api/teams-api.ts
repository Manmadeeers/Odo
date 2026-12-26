import { apiRequest } from './http'

export interface TeamMember {
  id: string
  displayName: string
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
  add(token: string, teamId: string, displayName: string) {
    return apiRequest<Team>(`/social/teams/${teamId}/members`, {
      method: 'POST',
      headers: authorization(token),
      body: JSON.stringify({ displayName }),
    })
  },
  remove(token: string, teamId: string, memberId: string) {
    return apiRequest<Team>(`/social/teams/${teamId}/members/${memberId}`, {
      method: 'DELETE',
      headers: authorization(token),
    })
  },
}
