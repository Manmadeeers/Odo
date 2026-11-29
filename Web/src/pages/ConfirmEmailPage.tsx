import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { authApi } from '../api/auth-api'
import { AuthLayout } from '../components/auth/AuthLayout'
import { FormStatus } from '../components/ui/FormStatus'
import { getErrorMessage } from '../lib/forms'
import { useLocale } from '../i18n/useLocale'

type ConfirmationState = 'confirming' | 'confirmed' | 'failed'

export function ConfirmEmailPage() {
  const { t, localizeMessage } = useLocale()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const requestedRef = useRef(false)
  const [state, setState] = useState<ConfirmationState>(
    token ? 'confirming' : 'failed',
  )
  const [message, setMessage] = useState(
    token
      ? t('confirmEmail.confirmingMessage')
      : t('confirmEmail.missingToken'),
  )

  useEffect(() => {
    if (requestedRef.current) return
    requestedRef.current = true

    if (!token) return

    void authApi
      .confirmEmail(token)
      .then((response) => {
        setState('confirmed')
        setMessage(localizeMessage(response.message))
      })
      .catch((error: unknown) => {
        setState('failed')
        setMessage(localizeMessage(getErrorMessage(error)))
      })
  }, [localizeMessage, token])

  return (
    <AuthLayout
      eyebrow={t('confirmEmail.eyebrow')}
      title={
        state === 'confirmed'
          ? t('confirmEmail.verifiedTitle')
          : state === 'failed'
            ? t('confirmEmail.failedTitle')
            : t('confirmEmail.confirmingTitle')
      }
      description={t('confirmEmail.description')}
      footer={
        state === 'confirmed' ? (
          <Link className="button button-primary" to="/login">
            {t('confirmEmail.continue')}
          </Link>
        ) : (
          <Link to="/check-email">{t('confirmEmail.requestAgain')}</Link>
        )
      }
    >
      <FormStatus
        tone={
          state === 'confirmed'
            ? 'success'
            : state === 'failed'
              ? 'error'
              : 'info'
        }
      >
        {message}
      </FormStatus>
    </AuthLayout>
  )
}
