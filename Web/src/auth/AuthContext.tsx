import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { authApi, type AuthSession } from '../api/auth-api'
import { ApiError } from '../api/http'
import { AuthContext, type AuthContextValue } from './auth-context'
import type { ExternalIdentityProvider } from './external-identity-provider'

const REFRESH_TOKEN_KEY = 'odo.auth.refreshToken'

let initialSessionPromise: Promise<AuthSession | null> | null = null
let externalIdentityProviderPromise: Promise<ExternalIdentityProvider> | null =
  null

function loadExternalIdentityProvider() {
  externalIdentityProviderPromise ??=
    import('./external-identity-provider').then(
      (module) => module.externalIdentityProvider,
    )
  return externalIdentityProviderPromise
}

function restoreInitialSession() {
  if (!initialSessionPromise) {
    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY)

    initialSessionPromise = refreshToken
      ? authApi.refresh(refreshToken).catch(() => null)
      : Promise.resolve(null)
  }

  return initialSessionPromise
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null)
  const [isInitializing, setIsInitializing] = useState(true)
  const sessionRef = useRef<AuthSession | null>(null)
  const refreshPromiseRef = useRef<Promise<AuthSession> | null>(null)

  const saveSession = useCallback((nextSession: AuthSession) => {
    sessionRef.current = nextSession
    initialSessionPromise = Promise.resolve(nextSession)
    setSession(nextSession)
    localStorage.setItem(REFRESH_TOKEN_KEY, nextSession.refreshToken)
  }, [])

  const clearSession = useCallback(() => {
    sessionRef.current = null
    initialSessionPromise = Promise.resolve(null)
    setSession(null)
    localStorage.removeItem(REFRESH_TOKEN_KEY)
  }, [])

  useEffect(() => {
    let active = true

    void restoreInitialSession().then((restoredSession) => {
      if (!active) return

      if (restoredSession) {
        saveSession(restoredSession)
      } else {
        clearSession()
      }
      setIsInitializing(false)
    })

    return () => {
      active = false
    }
  }, [clearSession, saveSession])

  const refreshSession = useCallback(() => {
    if (refreshPromiseRef.current) return refreshPromiseRef.current

    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY)

    if (!refreshToken) {
      return Promise.reject(new ApiError(401, 'Your session has expired'))
    }

    const refreshPromise = authApi
      .refresh(refreshToken)
      .then((nextSession) => {
        saveSession(nextSession)
        return nextSession
      })
      .catch((error: unknown) => {
        clearSession()
        throw error
      })
      .finally(() => {
        refreshPromiseRef.current = null
      })

    refreshPromiseRef.current = refreshPromise
    return refreshPromise
  }, [clearSession, saveSession])

  const runAuthenticated = useCallback(
    async <T,>(operation: (accessToken: string) => Promise<T>) => {
      const currentSession = sessionRef.current ?? (await refreshSession())

      try {
        return await operation(currentSession.accessToken)
      } catch (error: unknown) {
        if (
          !(error instanceof ApiError) ||
          error.status !== 401 ||
          error.message === 'Current password is incorrect'
        ) {
          throw error
        }

        const renewedSession = await refreshSession()
        return operation(renewedSession.accessToken)
      }
    },
    [refreshSession],
  )

  const login = useCallback(
    async (email: string, password: string) => {
      const nextSession = await authApi.login(email, password)
      saveSession(nextSession)
      return nextSession.user
    },
    [saveSession],
  )

  const loginWithGoogle = useCallback(async () => {
    const externalIdentityProvider = await loadExternalIdentityProvider()
    const idToken = await externalIdentityProvider.signInWithGoogle()
    if (!idToken) return null

    try {
      const nextSession = await authApi.loginWithFirebase(idToken)
      saveSession(nextSession)
      return nextSession.user
    } catch (error: unknown) {
      await externalIdentityProvider.signOut().catch(() => undefined)
      throw error
    }
  }, [saveSession])

  const logout = useCallback(async () => {
    try {
      if (sessionRef.current || localStorage.getItem(REFRESH_TOKEN_KEY)) {
        await runAuthenticated((accessToken) => authApi.logout(accessToken))
      }
    } catch {
      // Local sign-out must still succeed when the API is unavailable.
    } finally {
      clearSession()
      const externalIdentityProvider =
        await externalIdentityProviderPromise?.catch(() => null)
      await externalIdentityProvider?.signOut().catch(() => undefined)
    }
  }, [clearSession, runAuthenticated])

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      await runAuthenticated((accessToken) =>
        authApi.changePassword(accessToken, currentPassword, newPassword),
      )
    },
    [runAuthenticated],
  )

  const replaceUser = useCallback((user: AuthSession['user']) => {
    setSession((current) => {
      if (!current) return current
      const nextSession = { ...current, user }
      sessionRef.current = nextSession
      initialSessionPromise = Promise.resolve(nextSession)
      return nextSession
    })
  }, [])

  const refreshProfile = useCallback(async () => {
    const user = await runAuthenticated(authApi.getProfile)
    replaceUser(user)
    return user
  }, [replaceUser, runAuthenticated])

  const updateProfile = useCallback(
    async (profile: Parameters<typeof authApi.updateProfile>[1]) => {
      const user = await runAuthenticated((accessToken) =>
        authApi.updateProfile(accessToken, profile),
      )
      replaceUser(user)
      return user
    },
    [replaceUser, runAuthenticated],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      isInitializing,
      login,
      loginWithGoogle,
      logout,
      runAuthenticated,
      changePassword,
      refreshProfile,
      updateProfile,
    }),
    [
      changePassword,
      isInitializing,
      login,
      loginWithGoogle,
      logout,
      refreshProfile,
      runAuthenticated,
      session?.user,
      updateProfile,
    ],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
