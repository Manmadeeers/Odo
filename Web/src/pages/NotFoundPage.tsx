import { Link } from 'react-router'
import { AuthLayout } from '../components/auth/AuthLayout'
import { useLocale } from '../i18n/useLocale'

export function NotFoundPage() {
  const { t } = useLocale()

  return (
    <AuthLayout
      eyebrow="404"
      title={t('notFound.title')}
      description={t('notFound.description')}
      footer={
        <Link className="button button-primary" to="/">
          {t('notFound.return')}
        </Link>
      }
    >
      <div className="empty-state-mark" aria-hidden="true">
        ?
      </div>
    </AuthLayout>
  )
}
