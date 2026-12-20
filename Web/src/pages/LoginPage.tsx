import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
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
  const { login, loginWithGoogle } = useAuth()
  const { t, localizeMessage } = useLocale()
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as LoginLocationState | null
  const [error, setError] = useState<string | null>(null)
  const [pendingLogin, setPendingLogin] = useState<
    'password' | 'google' | null
  >(null)

  const isBusy = pendingLogin !== null

  function finishLogin(user: { role: 'admin' | 'user' }) {
    navigate(state?.from ?? (user.role === 'admin' ? '/admin' : '/plan'), {
      replace: true,
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setPendingLogin('password')

    const formData = new FormData(event.currentTarget)
    const email = getFormString(formData, 'email').trim()

    try {
      const user = await login(email, getFormString(formData, 'password'))
      finishLogin(user)
    } catch (submissionError: unknown) {
      setError(localizeMessage(getErrorMessage(submissionError)))
    } finally {
      setPendingLogin(null)
    }
  }

  async function handleGoogleLogin() {
    setError(null)
    setPendingLogin('google')

    try {
      const user = await loginWithGoogle()
      if (user) finishLogin(user)
    } catch (submissionError: unknown) {
      setError(localizeMessage(getErrorMessage(submissionError)))
    } finally {
      setPendingLogin(null)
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
      <button
        className="button button-google"
        type="button"
        disabled={isBusy}
        onClick={() => void handleGoogleLogin()}
      >
        <span className="google-mark" aria-hidden="true">
          G
        </span>
        {pendingLogin === 'google'
          ? t('login.googleSigningIn')
          : t('login.google')}
      </button>
      <div className="auth-divider" aria-hidden="true">
        <span>{t('login.or')}</span>
      </div>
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
          isSubmitting={pendingLogin === 'password'}
          submittingLabel={t('login.signingIn')}
          disabled={isBusy}
        >
          {t('login.signIn')}
        </SubmitButton>
      </form>
    </AuthLayout>
  )
}
