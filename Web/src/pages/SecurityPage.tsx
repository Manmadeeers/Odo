import { useState, type FormEvent } from 'react'
import { useAuth } from '../auth/useAuth'
import { AccountTabs } from '../components/account/AccountTabs'
import { AppHeader } from '../components/app/AppHeader'
import { FormStatus } from '../components/ui/FormStatus'
import { PasswordField } from '../components/ui/PasswordField'
import { SubmitButton } from '../components/ui/SubmitButton'
import { getErrorMessage, getFormString } from '../lib/forms'
import { useLocale } from '../i18n/useLocale'

export function SecurityPage() {
  const { user, changePassword } = useAuth()
  const { t, localizeMessage } = useLocale()
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handlePasswordChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setStatus(null)
    setError(null)
    const form = event.currentTarget
    const formData = new FormData(form)
    const currentPassword = getFormString(formData, 'currentPassword')
    const newPassword = getFormString(formData, 'newPassword')

    if (currentPassword === newPassword) {
      setError(t('security.samePassword'))
      return
    }

    if (newPassword !== getFormString(formData, 'confirmPassword')) {
      setError(t('security.passwordMismatch'))
      return
    }

    setIsSubmitting(true)
    try {
      await changePassword(currentPassword, newPassword)
      setStatus(t('security.changed'))
      form.reset()
    } catch (submissionError: unknown) {
      setError(localizeMessage(getErrorMessage(submissionError)))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="account-page">
      <AppHeader />

      <div className="account-content security-content">
        <header className="security-header">
          <p className="eyebrow">{t('security.eyebrow')}</p>
          <h1>{t('account.securityTab')}</h1>
          <p>{t('security.manage', { email: user?.email ?? '' })}</p>
        </header>

        <AccountTabs />

        <section className="security-layout" aria-labelledby="password-heading">
          <div className="security-summary">
            <span className="security-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <rect x="5" y="10" width="14" height="10" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v2" />
              </svg>
            </span>
            <div>
              <h2 id="password-heading">{t('security.password')}</h2>
              <p>{t('security.description')}</p>
            </div>
          </div>

          <div className="settings-card">
            {status && <FormStatus tone="success">{status}</FormStatus>}
            {error && <FormStatus tone="error">{error}</FormStatus>}

            <form
              className="auth-form security-form"
              onSubmit={handlePasswordChange}
            >
              <PasswordField
                label={t('security.currentPassword')}
                name="currentPassword"
                autoComplete="current-password"
                minLength={12}
                maxLength={128}
                required
              />
              <PasswordField
                label={t('security.newPassword')}
                name="newPassword"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                hint={t('security.passwordHint')}
                required
              />
              <PasswordField
                label={t('security.confirmPassword')}
                name="confirmPassword"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
              />
              <SubmitButton
                isSubmitting={isSubmitting}
                submittingLabel={t('security.updating')}
              >
                {t('security.update')}
              </SubmitButton>
            </form>
          </div>
        </section>
      </div>
    </main>
  )
}
