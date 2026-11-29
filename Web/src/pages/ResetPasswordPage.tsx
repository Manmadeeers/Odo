import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { authApi } from '../api/auth-api'
import { AuthLayout } from '../components/auth/AuthLayout'
import { FormStatus } from '../components/ui/FormStatus'
import { PasswordField } from '../components/ui/PasswordField'
import { SubmitButton } from '../components/ui/SubmitButton'
import { getErrorMessage, getFormString } from '../lib/forms'
import { useLocale } from '../i18n/useLocale'

export function ResetPasswordPage() {
  const { t, localizeMessage } = useLocale()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(
    token ? null : t('reset.missingToken'),
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token) return

    setError(null)
    setStatus(null)
    const form = event.currentTarget
    const formData = new FormData(form)
    const password = getFormString(formData, 'password')

    if (password !== getFormString(formData, 'confirmPassword')) {
      setError(t('register.passwordMismatch'))
      return
    }

    setIsSubmitting(true)
    try {
      const response = await authApi.resetPassword(token, password)
      setStatus(localizeMessage(response.message))
      form.reset()
    } catch (submissionError: unknown) {
      setError(localizeMessage(getErrorMessage(submissionError)))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      eyebrow={t('reset.eyebrow')}
      title={t('reset.title')}
      description={t('reset.description')}
      footer={<Link to="/login">{t('common.backToSignIn')}</Link>}
    >
      {status && <FormStatus tone="success">{status}</FormStatus>}
      {error && <FormStatus tone="error">{error}</FormStatus>}

      {!status && (
        <form className="auth-form" onSubmit={handleSubmit}>
          <PasswordField
            label={t('reset.newPassword')}
            name="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            hint={t('common.passwordHint')}
            required
            disabled={!token}
          />
          <PasswordField
            label={t('reset.confirmPassword')}
            name="confirmPassword"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required
            disabled={!token}
          />
          <SubmitButton
            isSubmitting={isSubmitting}
            submittingLabel={t('reset.updating')}
            disabled={!token}
          >
            {t('reset.update')}
          </SubmitButton>
        </form>
      )}
    </AuthLayout>
  )
}
