import { useAuth } from '../../auth/useAuth'
import { useLocale } from '../../i18n/useLocale'

export function ProfileHeader() {
  const { user } = useAuth()
  const { t } = useLocale()
  const profileInitial =
    user?.displayName.charAt(0).toUpperCase() ??
    user?.email.charAt(0).toUpperCase() ??
    'O'

  return (
    <header className="profile-header">
      <span className="profile-avatar" aria-hidden="true">
        {profileInitial}
      </span>
      <div>
        <p className="eyebrow">{t('account.profile')}</p>
        <h1>{user?.displayName || t('account.title')}</h1>
        <p>{user?.email}</p>
      </div>
    </header>
  )
}
