import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { authApi } from '../api/auth-api'
import { AuthLayout } from '../components/auth/AuthLayout'
import { FormField } from '../components/ui/FormField'
import { FormStatus } from '../components/ui/FormStatus'
import { PasswordField } from '../components/ui/PasswordField'
import { SubmitButton } from '../components/ui/SubmitButton'
import { getErrorMessage, getFormString } from '../lib/forms'
import { useLocale } from '../i18n/useLocale'

export function RegisterPage() {
  const navigate = useNavigate()
  const { t, localizeMessage } = useLocale()
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    const formData = new FormData(event.currentTarget)
    const email = getFormString(formData, 'email').trim()
    const password = getFormString(formData, 'password')

    if (password !== getFormString(formData, 'confirmPassword')) {
      setError(t('register.passwordMismatch'))
      return
    }

    setIsSubmitting(true)
    try {
      const response = await authApi.register(email, password)
      navigate('/check-email', {
        replace: true,
        state: { email, message: response.message },
      })
    } catch (submissionError: unknown) {
      setError(localizeMessage(getErrorMessage(submissionError)))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      eyebrow={t('register.eyebrow')}
      title={t('register.title')}
      description={t('register.description')}
      footer={
        <p>
          {t('register.existing')} <Link to="/login">{t('login.signIn')}</Link>
        </p>
      }
    >
      {error && <FormStatus tone="error">{error}</FormStatus>}

      <form className="auth-form" onSubmit={handleSubmit}>
        <FormField
          label={t('common.email')}
          name="email"
          type="email"
          autoComplete="email"
          required
        />
        <PasswordField
          label={t('common.password')}
          name="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          hint={t('common.passwordHint')}
          required
        />
        <PasswordField
          label={t('register.confirmPassword')}
          name="confirmPassword"
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          required
        />
        <SubmitButton
          isSubmitting={isSubmitting}
          submittingLabel={t('register.creating')}
        >
          {t('register.create')}
        </SubmitButton>
      </form>
    </AuthLayout>
  )
}
