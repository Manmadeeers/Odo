import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { routingApi, type SocialRoute } from '../api/routing-api'
import { useAuth } from '../auth/useAuth'
import { AppHeader } from '../components/app/AppHeader'
import { FormStatus } from '../components/ui/FormStatus'
import { useLocale } from '../i18n/useLocale'
import { getErrorMessage } from '../lib/forms'
import { formatDistance, formatDuration } from '../lib/route-formatters'

export function SocialPage() {
  const { runAuthenticated } = useAuth()
  const { locale, t, localizeMessage } = useLocale()
  const [routes, setRoutes] = useState<SocialRoute[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [downloadingRouteId, setDownloadingRouteId] = useState<string | null>(
    null,
  )

  const loadRoutes = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const sharedRoutes = await runAuthenticated((accessToken) =>
        routingApi.listSocial(accessToken),
      )
      setRoutes(sharedRoutes)
    } catch (loadError: unknown) {
      setError(localizeMessage(getErrorMessage(loadError)))
    } finally {
      setIsLoading(false)
    }
  }, [localizeMessage, runAuthenticated])

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadRoutes(), 0)
    return () => window.clearTimeout(timeout)
  }, [loadRoutes])

  async function downloadRoute(route: SocialRoute) {
    setDownloadingRouteId(route.id)
    setError(null)
    try {
      const download = await runAuthenticated((accessToken) =>
        routingApi.exportSocialGpx(accessToken, route.id),
      )
      const url = URL.createObjectURL(download.blob)
      const link = document.createElement('a')
      link.href = url
      link.download = download.filename
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 0)
    } catch (downloadError: unknown) {
      setError(localizeMessage(getErrorMessage(downloadError)))
    } finally {
      setDownloadingRouteId(null)
    }
  }

  const dateFormatter = new Intl.DateTimeFormat(
    locale === 'ru' ? 'ru-RU' : 'en',
    { day: 'numeric', month: 'short', year: 'numeric' },
  )

  return (
    <main className="social-page">
      <AppHeader />

      <div className="social-content">
        <header className="social-intro">
          <p className="eyebrow">{t('social.eyebrow')}</p>
          <h1>{t('social.title')}</h1>
          <p>{t('social.description')}</p>
        </header>

        {error && <FormStatus tone="error">{error}</FormStatus>}

        {isLoading ? (
          <div className="social-state" role="status">
            <span className="spinner" aria-hidden="true" />
            {t('social.loading')}
          </div>
        ) : error ? (
          <div className="social-state social-error-state">
            <strong>{t('social.loadFailed')}</strong>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void loadRoutes()}
            >
              {t('account.tryAgain')}
            </button>
          </div>
        ) : routes.length === 0 ? (
          <div className="social-empty-state">
            <span className="social-empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <circle cx="8" cy="8" r="3" />
                <circle cx="17" cy="7" r="2" />
                <path d="M3 20c.4-4 2.1-6 5-6s4.6 2 5 6M14 13c3 0 4.8 1.8 5 5" />
              </svg>
            </span>
            <h2>{t('social.emptyTitle')}</h2>
            <p>{t('social.emptyDescription')}</p>
            <Link className="button button-secondary" to="/account">
              {t('social.openProfile')}
            </Link>
          </div>
        ) : (
          <section className="social-feed" aria-label={t('social.title')}>
            {routes.map((route) => {
              const isDownloading = downloadingRouteId === route.id
              return (
                <article className="social-route-card" key={route.id}>
                  <div className="social-route-header">
                    <span className="social-author-avatar" aria-hidden="true">
                      {route.authorName.charAt(0).toUpperCase()}
                    </span>
                    <div className="social-author-details">
                      <strong>
                        {t('social.sharedBy', { name: route.authorName })}
                      </strong>
                      <span>
                        {t('social.sharedDate', {
                          date: dateFormatter.format(new Date(route.sharedAt)),
                        })}
                      </span>
                    </div>
                    {route.isOwn && (
                      <span className="social-own-badge">
                        {t('social.yourRoute')}
                      </span>
                    )}
                  </div>

                  <div className="social-route-visual" aria-hidden="true">
                    <svg viewBox="0 0 240 100" preserveAspectRatio="none">
                      <path d="M-8 82C28 70 30 28 67 38s37 44 75 25 38-54 70-40 20 42 40 48" />
                    </svg>
                    <span className="social-route-start" />
                    <span className="social-route-finish" />
                  </div>

                  <div className="social-route-body">
                    <h2>{route.name}</h2>
                    <dl className="social-route-metrics">
                      <div>
                        <dt>{t('social.distance')}</dt>
                        <dd>{formatDistance(route.distanceMeters, locale)}</dd>
                      </div>
                      <div>
                        <dt>{t('social.rideTime')}</dt>
                        <dd>{formatDuration(route.durationSeconds, locale)}</dd>
                      </div>
                      <div>
                        <dt>{t('social.points')}</dt>
                        <dd>{route.waypointCount}</dd>
                      </div>
                    </dl>
                    <button
                      className="button button-secondary social-download-button"
                      type="button"
                      disabled={isDownloading}
                      onClick={() => void downloadRoute(route)}
                    >
                      {isDownloading
                        ? t('social.downloading')
                        : t('social.download')}
                    </button>
                  </div>
                </article>
              )
            })}
          </section>
        )}
      </div>
    </main>
  )
}
