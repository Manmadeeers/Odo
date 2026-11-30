import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ApiError } from '../api/http'
import { useAuth } from '../auth/useAuth'
import { AuthLayout } from '../components/auth/AuthLayout'
import { FormField } from '../components/ui/FormField'
import { FormStatus } from '../components/ui/FormStatus'
import { PasswordField } from '../components/ui/PasswordField'
import { SubmitButton } from '../components/ui/SubmitButton'
import { getErrorMessage, getFormString } from '../lib/forms'
import { useLocale } from '../i18n/useLocale'

interface LoginLocationState {
  from?: string
  message?: string
  email?: string
}

export function LoginPage() {
  const { login } = useAuth()
  const { t, localizeMessage } = useLocale()
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as LoginLocationState | null
  const [error, setError] = useState<string | null>(null)
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setUnverifiedEmail(null)
    setIsSubmitting(true)

    const formData = new FormData(event.currentTarget)
    const email = getFormString(formData, 'email').trim()

    try {
      const user = await login(email, getFormString(formData, 'password'))
      navigate(state?.from ?? (user.role === 'admin' ? '/admin' : '/plan'), {
        replace: true,
      })
    } catch (submissionError: unknown) {
      if (
        submissionError instanceof ApiError &&
        submissionError.status === 403
      ) {
        setUnverifiedEmail(email)
      }
      setError(localizeMessage(getErrorMessage(submissionError)))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      eyebrow={t('login.eyebrow')}
      title={t('login.title')}
      description={t('login.description')}
      footer={
        <p>
          {t('login.new')} <Link to="/register">{t('login.create')}</Link>
        </p>
      }
    >
      {state?.message && (
        <FormStatus tone="success">{localizeMessage(state.message)}</FormStatus>
      )}
      {error && <FormStatus tone="error">{error}</FormStatus>}
      {unverifiedEmail && (
        <Link to="/check-email" state={{ email: unverifiedEmail }}>
          {t('login.resend')}
        </Link>
      )}

      <form className="auth-form" onSubmit={handleSubmit}>
        <FormField
          label={t('common.email')}
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={state?.email}
          required
        />
        <PasswordField
          label={t('common.password')}
          name="password"
          autoComplete="current-password"
          required
        />
        <div className="form-link-row">
          <Link to="/forgot-password">{t('login.forgot')}</Link>
        </div>
        <SubmitButton
          isSubmitting={isSubmitting}
          submittingLabel={t('login.signingIn')}
        >
          {t('login.signIn')}
        </SubmitButton>
      </form>
    </AuthLayout>
  )
}
