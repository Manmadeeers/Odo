import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { authApi } from '../api/auth-api'
import { AuthLayout } from '../components/auth/AuthLayout'
import { FormField } from '../components/ui/FormField'
import { FormStatus } from '../components/ui/FormStatus'
import { SubmitButton } from '../components/ui/SubmitButton'
import { getErrorMessage, getFormString } from '../lib/forms'
import { useLocale } from '../i18n/useLocale'

interface CheckEmailLocationState {
  email?: string
  message?: string
}

export function CheckEmailPage() {
  const { t, localizeMessage } = useLocale()
  const location = useLocation()
  const state = location.state as CheckEmailLocationState | null
  const [status, setStatus] = useState<string | null>(state?.message ?? null)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setStatus(null)
    setIsSubmitting(true)

    try {
      const response = await authApi.resendVerificationEmail(
        getFormString(new FormData(event.currentTarget), 'email').trim(),
      )
      setStatus(localizeMessage(response.message))
    } catch (submissionError: unknown) {
      setError(localizeMessage(getErrorMessage(submissionError)))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      eyebrow={t('checkEmail.eyebrow')}
      title={t('checkEmail.title')}
      description={t('checkEmail.description')}
      footer={<Link to="/login">{t('common.backToSignIn')}</Link>}
    >
      {status && (
        <FormStatus tone="success">{localizeMessage(status)}</FormStatus>
      )}
      {error && <FormStatus tone="error">{error}</FormStatus>}

      <form className="auth-form" onSubmit={handleSubmit}>
        <FormField
          label={t('common.email')}
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={state?.email}
          required
        />
        <SubmitButton
          isSubmitting={isSubmitting}
          submittingLabel={t('checkEmail.sending')}
        >
          {t('checkEmail.resend')}
        </SubmitButton>
      </form>
    </AuthLayout>
  )
}
