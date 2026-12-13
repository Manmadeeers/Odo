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
  'Email address is not verified': 'error.emailNotVerified',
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
  'User not found': 'error.userNotFound',
  'Admins cannot change their own role': 'error.ownRole',
  'Admins cannot delete their own account': 'error.ownAccount',
  'That territory color is already in use': 'error.territoryColorUsed',
  'Password changed successfully': 'security.changed',
  'Passwords do not match': 'register.passwordMismatch',
  'New passwords do not match': 'security.passwordMismatch',
  'Registration successful. Check your email to verify your account':
    'api.registrationSuccess',
  'Email confirmed': 'confirmEmail.verifiedTitle',
  'Password reset successfully': 'api.resetSuccess',
  'If an account exists for that email, a password reset link has been sent':
    'api.resetSent',
  'If an unverified account exists for that email, a verification link has been sent':
    'api.verificationSent',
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
