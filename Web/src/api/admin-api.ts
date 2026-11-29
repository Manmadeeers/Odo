import type { UserRole } from './auth-api'
import { apiRequest } from './http'

export interface ManagedUser {
  id: string
  email: string
  emailVerified: boolean
  role: UserRole
  createdAt: string
  updatedAt: string
}

interface MessageResponse {
  message: string
}

function authorizationHeader(accessToken: string) {
  return { Authorization: `Bearer ${accessToken}` }
}

export const adminApi = {
  listUsers(accessToken: string) {
    return apiRequest<ManagedUser[]>('/admin/users', {
      headers: authorizationHeader(accessToken),
    })
  },

  updateUserRole(accessToken: string, userId: string, role: UserRole) {
    return apiRequest<ManagedUser>(`/admin/users/${userId}/role`, {
      method: 'PATCH',
      headers: authorizationHeader(accessToken),
      body: JSON.stringify({ role }),
    })
  },

  deleteUser(accessToken: string, userId: string) {
    return apiRequest<MessageResponse>(`/admin/users/${userId}`, {
      method: 'DELETE',
      headers: authorizationHeader(accessToken),
    })
  },
}
