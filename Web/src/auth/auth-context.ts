import { createContext } from 'react'
import type { AuthenticatedUser } from '../api/auth-api'

export interface AuthContextValue {
  user: AuthenticatedUser | null
  isInitializing: boolean
  login: (email: string, password: string) => Promise<AuthenticatedUser>
  loginWithGoogle: () => Promise<AuthenticatedUser | null>
  logout: () => Promise<void>
  runAuthenticated: <T>(
    operation: (accessToken: string) => Promise<T>,
  ) => Promise<T>
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
