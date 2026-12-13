import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { useLocale } from '../../i18n/useLocale'
import { LanguageToggle } from '../ui/LanguageToggle'
import { ThemeToggle } from '../ui/ThemeToggle'

export function AppHeader() {
  const { user, logout } = useAuth()
  const { t } = useLocale()
  const navigate = useNavigate()
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  async function handleLogout() {
    setIsLoggingOut(true)
    try {
      await logout()
    } finally {
      navigate('/login', { replace: true })
    }
  }

  return (
    <header className="app-header">
      <Link className="brand" to="/" aria-label={t('common.odoHome')}>
        <span className="brand-mark" aria-hidden="true">
          O
        </span>
        <span>Odo</span>
      </Link>

      <nav className="app-navigation" aria-label={t('nav.main')}>
        <NavLink
          className={({ isActive }) =>
            `app-navigation-link${isActive ? ' active' : ''}`
          }
          to="/plan"
        >
          {t('nav.plan')}
        </NavLink>
        <NavLink
          className={({ isActive }) =>
            `app-navigation-link${isActive ? ' active' : ''}`
          }
          to="/social"
        >
          {t('nav.social')}
        </NavLink>
        <NavLink
          className={({ isActive }) =>
            `app-navigation-link${isActive ? ' active' : ''}`
          }
          to="/territory"
        >
          {t('nav.territory')}
        </NavLink>
        {user?.role === 'admin' && (
          <NavLink
            className={({ isActive }) =>
              `app-navigation-link${isActive ? ' active' : ''}`
            }
            to="/admin"
          >
            {t('nav.admin')}
          </NavLink>
        )}
      </nav>

      <div className="header-actions">
        <LanguageToggle />
        <ThemeToggle />
        <NavLink
          className={({ isActive }) =>
            `header-icon-button${isActive ? ' active' : ''}`
          }
          to="/account"
          aria-label={t('nav.account')}
          title={t('nav.account')}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="8" r="3.5" />
            <path d="M5.5 20c.55-4 2.7-6 6.5-6s5.95 2 6.5 6" />
          </svg>
        </NavLink>
        <button
          className="header-icon-button"
          type="button"
          disabled={isLoggingOut}
          aria-label={t(isLoggingOut ? 'nav.signingOut' : 'nav.signOut')}
          title={t(isLoggingOut ? 'nav.signingOut' : 'nav.signOut')}
          onClick={() => void handleLogout()}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M14 8V5.5A2.5 2.5 0 0 0 11.5 3h-6A2.5 2.5 0 0 0 3 5.5v13A2.5 2.5 0 0 0 5.5 21h6a2.5 2.5 0 0 0 2.5-2.5V16" />
            <path d="M10 12h11M17 8l4 4-4 4" />
          </svg>
        </button>
      </div>
    </header>
  )
}
