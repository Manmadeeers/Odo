import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { LocaleContext, type LocaleContextValue } from './locale-context'
import { translations, type Locale, type TranslationKey } from './translations'

const LOCALE_STORAGE_KEY = 'odo.locale'

const apiMessageKeys: Record<string, TranslationKey> = {
  'Unable to reach Odo. Check your connection and try again.':
    'error.connection',
  'Something went wrong': 'error.generic',
  'Your session has expired': 'error.sessionExpired',
  'Authentication required': 'error.authenticationRequired',
  'Invalid or expired access token': 'error.invalidAccessToken',
  'Session is no longer active': 'error.sessionInactive',
  'Insufficient permissions': 'error.permissions',
  'Invalid email or password': 'error.invalidCredentials',
  'Invalid or expired refresh token': 'error.invalidRefreshToken',
  'Current password is incorrect': 'error.currentPassword',
  'Saved route not found': 'error.savedRouteNotFound',
  'Shared route not found': 'error.sharedRouteNotFound',
  'The routing service is unavailable': 'error.routingUnavailable',
  'The routing service could not respond': 'error.routingFailed',
  'At least two route points must be at different locations':
    'planner.pointsOverlap',
  'New password must be different from the current password':
    'error.differentPassword',
  'You already manage a team with this name.': 'teams.duplicateTeam',
  'No rider has that display name.': 'teams.missing',
  'Several riders use that display name. Select one from the suggestions.': 'teams.ambiguous',
  'Only the team admin can delete this team.': 'teams.deleteDenied',
  'You are already the team admin.': 'teams.self',
  'This rider is already on the team.': 'teams.duplicate',
  'The team admin cannot be removed.': 'teams.protected',
  'Only the team admin can change members.': 'teams.forbidden',
  'Team not found.': 'teams.notFound',
  'User not found': 'error.userNotFound',
  'Admins cannot change their own role': 'error.ownRole',
  'Admins cannot delete their own account': 'error.ownAccount',
  'That territory color is already in use': 'error.territoryColorUsed',
  'Google sign-in popup was blocked. Allow pop-ups and try again.':
    'error.googlePopupBlocked',
  'This domain is not authorized for Google sign-in.':
    'error.googleUnauthorizedDomain',
  'Google sign-in is unavailable right now. Please try again.':
    'error.googleUnavailable',
  'Firebase could not complete Google sign-in. Please try again.':
    'error.googleFirebaseFailed',
  'Invalid Google sign-in token': 'error.googleInvalidToken',
  'Invalid or expired Google sign-in token': 'error.googleInvalidToken',
  'Google sign-in is not configured on the Odo server':
    'error.googleServerNotConfigured',
  'An Odo account already exists with this email. Sign in with your password.':
    'error.googleAccountConflict',
  'Password changed successfully': 'security.changed',
  'Passwords do not match': 'register.passwordMismatch',
  'New passwords do not match': 'security.passwordMismatch',
  'Registration successful. You can now sign in':
    'api.registrationSuccess',
  'Password reset successfully': 'api.resetSuccess',
  'If an account exists for that email, a password reset link has been sent':
    'api.resetSent',
}

function getInitialLocale(): Locale {
  const stored = localStorage.getItem(LOCALE_STORAGE_KEY)
  return stored === 'ru' || stored === 'en' ? stored : 'en'
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(getInitialLocale)

  const setLocale = useCallback((nextLocale: Locale) => {
    setLocaleState(nextLocale)
    localStorage.setItem(LOCALE_STORAGE_KEY, nextLocale)
  }, [])

  const toggleLocale = useCallback(() => {
    setLocale(locale === 'en' ? 'ru' : 'en')
  }, [locale, setLocale])

  const t = useCallback(
    (key: TranslationKey, values: Record<string, string | number> = {}) =>
      Object.entries(values).reduce(
        (message, [name, value]) =>
          message.replaceAll(`{${name}}`, String(value)),
        translations[locale][key],
      ),
    [locale],
  )

  const localizeMessage = useCallback(
    (message: string) => {
      const key = apiMessageKeys[message]
      return key ? t(key) : message
    },
    [t],
  )

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const value = useMemo<LocaleContextValue>(
    () => ({ locale, setLocale, toggleLocale, t, localizeMessage }),
    [locale, localizeMessage, setLocale, t, toggleLocale],
  )

  return <LocaleContext value={value}>{children}</LocaleContext>
}
