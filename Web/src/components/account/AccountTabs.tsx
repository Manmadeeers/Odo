import { NavLink } from 'react-router'
import { useLocale } from '../../i18n/useLocale'

export function AccountTabs() {
  const { t } = useLocale()

  return (
    <nav className="account-tabs" aria-label={t('account.sections')}>
      <NavLink
        className={({ isActive }) => `account-tab${isActive ? ' active' : ''}`}
        to="/account/profile"
      >
        {t('profile.tab')}
      </NavLink>
      <NavLink
        className={({ isActive }) => `account-tab${isActive ? ' active' : ''}`}
        end
        to="/account"
      >
        {t('account.routesTab')}
      </NavLink>
      <NavLink
        className={({ isActive }) => `account-tab${isActive ? ' active' : ''}`}
        to="/account/statistics"
      >
        {t('statistics.tab')}
      </NavLink>
      <NavLink
        className={({ isActive }) => `account-tab${isActive ? ' active' : ''}`}
        to="/account/security"
      >
        {t('account.securityTab')}
      </NavLink>
    </nav>
  )
}
