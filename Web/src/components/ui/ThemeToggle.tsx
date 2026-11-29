import { useTheme } from '../../theme/useTheme'
import { useLocale } from '../../i18n/useLocale'

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const { t } = useLocale()
  const isDark = theme === 'dark'
  const label = t(isDark ? 'theme.switchLight' : 'theme.switchDark')

  return (
    <button
      className="theme-toggle"
      type="button"
      aria-label={label}
      title={label}
      onClick={toggleTheme}
    >
      <span className="theme-toggle-icon" aria-hidden="true">
        {isDark ? (
          <svg viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24">
            <path d="M20.5 14.25A8 8 0 0 1 9.75 3.5 8.5 8.5 0 1 0 20.5 14.25Z" />
          </svg>
        )}
      </span>
    </button>
  )
}
