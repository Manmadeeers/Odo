import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { BikeType, CyclingLevel } from '../api/auth-api'
import { useAuth } from '../auth/useAuth'
import { AccountTabs } from '../components/account/AccountTabs'
import { ProfileHeader } from '../components/account/ProfileHeader'
import { AppHeader } from '../components/app/AppHeader'
import { FormField } from '../components/ui/FormField'
import { FormStatus } from '../components/ui/FormStatus'
import { SubmitButton } from '../components/ui/SubmitButton'
import { useLocale } from '../i18n/useLocale'
import { getErrorMessage } from '../lib/forms'

const CYCLING_LEVELS = [
  { value: 'beginner', label: 'profile.level.beginner' },
  { value: 'intermediate', label: 'profile.level.intermediate' },
  { value: 'advanced', label: 'profile.level.advanced' },
  { value: 'professional', label: 'profile.level.professional' },
] as const

const BIKE_TYPES = [
  { value: 'road', label: 'profile.bike.road' },
  { value: 'mountain', label: 'profile.bike.mountain' },
  { value: 'gravel', label: 'profile.bike.gravel' },
  { value: 'city', label: 'profile.bike.city' },
  { value: 'hybrid', label: 'profile.bike.hybrid' },
  { value: 'touring', label: 'profile.bike.touring' },
  { value: 'electric', label: 'profile.bike.electric' },
  { value: 'bmx', label: 'profile.bike.bmx' },
  { value: 'other', label: 'profile.bike.other' },
] as const

export function ProfilePage() {
  const { user, refreshProfile, updateProfile } = useAuth()
  const { t, localizeMessage } = useLocale()
  const [displayName, setDisplayName] = useState(user?.displayName ?? '')
  const [cyclingLevel, setCyclingLevel] = useState<CyclingLevel>(
    user?.cyclingLevel ?? 'beginner',
  )
  const [bikeType, setBikeType] = useState<BikeType | null>(
    user?.bikeType ?? null,
  )
  const [city, setCity] = useState(user?.city ?? '')
  const [bio, setBio] = useState(user?.bio ?? '')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDirty, setIsDirty] = useState(false)
  const isDirtyRef = useRef(false)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadProfile = useCallback(
    async (showErrors = false) => {
      try {
        const profile = await refreshProfile()
        if (isDirtyRef.current) return
        setDisplayName(profile.displayName)
        setCyclingLevel(profile.cyclingLevel)
        setBikeType(profile.bikeType)
        setCity(profile.city ?? '')
        setBio(profile.bio ?? '')
      } catch (loadError: unknown) {
        if (showErrors) setError(localizeMessage(getErrorMessage(loadError)))
      } finally {
        if (showErrors) setIsLoading(false)
      }
    },
    [localizeMessage, refreshProfile],
  )

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadProfile(true), 0)
    const interval = window.setInterval(() => void loadProfile(), 15_000)
    const handleFocus = () => void loadProfile()
    window.addEventListener('focus', handleFocus)
    return () => {
      window.clearTimeout(timeout)
      window.clearInterval(interval)
      window.removeEventListener('focus', handleFocus)
    }
  }, [loadProfile])

  function markDirty() {
    isDirtyRef.current = true
    setIsDirty(true)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setStatus(null)
    setError(null)
    setIsSubmitting(true)
    try {
      const profile = await updateProfile({
        displayName,
        cyclingLevel,
        bikeType,
        city: city || null,
        bio: bio || null,
      })
      setDisplayName(profile.displayName)
      setCyclingLevel(profile.cyclingLevel)
      setBikeType(profile.bikeType)
      setCity(profile.city ?? '')
      setBio(profile.bio ?? '')
      isDirtyRef.current = false
      setIsDirty(false)
      setStatus(t('profile.saved'))
    } catch (submissionError: unknown) {
      setError(localizeMessage(getErrorMessage(submissionError)))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="account-page">
      <AppHeader />
      <div className="account-content profile-content">
        <ProfileHeader />
        <AccountTabs />

        <section className="profile-settings" aria-labelledby="profile-heading">
          <div className="profile-settings-copy">
            <p className="eyebrow">{t('profile.eyebrow')}</p>
            <h2 id="profile-heading">{t('profile.title')}</h2>
            <p>{t('profile.description')}</p>
          </div>

          <div className="settings-card">
            {status && <FormStatus tone="success">{status}</FormStatus>}
            {error && <FormStatus tone="error">{error}</FormStatus>}
            {isLoading ? (
              <div className="profile-loading" role="status">
                <span className="spinner" aria-hidden="true" />
                {t('profile.loading')}
              </div>
            ) : (
              <form className="auth-form profile-form" onSubmit={handleSubmit}>
                <FormField
                  label={t('profile.displayName')}
                  name="displayName"
                  value={displayName}
                  minLength={1}
                  maxLength={50}
                  autoComplete="name"
                  required
                  onChange={(event) => {
                    setDisplayName(event.target.value)
                    markDirty()
                  }}
                />
                <FormField
                  label={t('common.email')}
                  name="email"
                  value={user?.email ?? ''}
                  readOnly
                />
                <label className="field" htmlFor="cyclingLevel">
                  <span>{t('profile.cyclingLevel')}</span>
                  <select
                    id="cyclingLevel"
                    name="cyclingLevel"
                    value={cyclingLevel}
                    onChange={(event) => {
                      setCyclingLevel(event.target.value as CyclingLevel)
                      markDirty()
                    }}
                  >
                    {CYCLING_LEVELS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {t(option.label)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field" htmlFor="bikeType">
                  <span>{t('profile.bikeType')}</span>
                  <select
                    id="bikeType"
                    name="bikeType"
                    value={bikeType ?? ''}
                    onChange={(event) => {
                      setBikeType(
                        (event.target.value || null) as BikeType | null,
                      )
                      markDirty()
                    }}
                  >
                    <option value="">{t('profile.bike.notSelected')}</option>
                    {BIKE_TYPES.map((option) => (
                      <option key={option.value} value={option.value}>
                        {t(option.label)}
                      </option>
                    ))}
                  </select>
                </label>
                <FormField
                  label={t('profile.city')}
                  name="city"
                  value={city}
                  maxLength={100}
                  autoComplete="address-level2"
                  onChange={(event) => {
                    setCity(event.target.value)
                    markDirty()
                  }}
                />
                <label className="field" htmlFor="bio">
                  <span>{t('profile.bio')}</span>
                  <textarea
                    id="bio"
                    name="bio"
                    value={bio}
                    maxLength={280}
                    rows={4}
                    onChange={(event) => {
                      setBio(event.target.value)
                      markDirty()
                    }}
                  />
                  <small>{t('profile.bioHint')}</small>
                </label>
                <SubmitButton
                  isSubmitting={isSubmitting}
                  submittingLabel={t('profile.saving')}
                  disabled={!isDirty}
                >
                  {t('profile.save')}
                </SubmitButton>
              </form>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
