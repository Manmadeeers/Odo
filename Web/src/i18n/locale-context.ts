import { createContext } from 'react'
import type { Locale, TranslationKey } from './translations'

export interface LocaleContextValue {
  locale: Locale
  setLocale: (locale: Locale) => void
  toggleLocale: () => void
  t: (key: TranslationKey, values?: Record<string, string | number>) => string
  localizeMessage: (message: string) => string
}

export const LocaleContext = createContext<LocaleContextValue | null>(null)
