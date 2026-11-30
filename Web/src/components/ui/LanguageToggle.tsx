import { useLocale } from '../../i18n/useLocale'

export function LanguageToggle() {
  const { locale, t, toggleLocale } = useLocale()
  const label = t(
    locale === 'en' ? 'language.switchRussian' : 'language.switchEnglish',
  )

  return (
    <button
      className="language-toggle"
      type="button"
      aria-label={label}
      title={label}
      onClick={toggleLocale}
    >
      {locale.toUpperCase()}
    </button>
  )
}
