import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { authApi } from '../api/auth-api'
import { AuthLayout } from '../components/auth/AuthLayout'
import { FormField } from '../components/ui/FormField'
import { FormStatus } from '../components/ui/FormStatus'
import { SubmitButton } from '../components/ui/SubmitButton'
import { getErrorMessage, getFormString } from '../lib/forms'
import { useLocale } from '../i18n/useLocale'

export function ForgotPasswordPage() {
  const { t, localizeMessage } = useLocale()
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setStatus(null)
    setIsSubmitting(true)

    try {
      const response = await authApi.forgotPassword(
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
      eyebrow={t('forgot.eyebrow')}
      title={t('forgot.title')}
      description={t('forgot.description')}
      footer={<Link to="/login">{t('common.backToSignIn')}</Link>}
    >
      {status && <FormStatus tone="success">{status}</FormStatus>}
      {error && <FormStatus tone="error">{error}</FormStatus>}

      <form className="auth-form" onSubmit={handleSubmit}>
        <FormField
          label={t('common.email')}
          name="email"
          type="email"
          autoComplete="email"
          required
        />
        <SubmitButton
          isSubmitting={isSubmitting}
          submittingLabel={t('forgot.sending')}
        >
          {t('forgot.send')}
        </SubmitButton>
      </form>
    </AuthLayout>
  )
}
