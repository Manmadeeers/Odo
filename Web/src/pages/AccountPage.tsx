import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { routingApi, type SavedRoute } from '../api/routing-api'
import { useAuth } from '../auth/useAuth'
import { AccountTabs } from '../components/account/AccountTabs'
import { ProfileHeader } from '../components/account/ProfileHeader'
import { AppHeader } from '../components/app/AppHeader'
import { FormStatus } from '../components/ui/FormStatus'
import { getErrorMessage } from '../lib/forms'
import { formatDistance, formatDuration } from '../lib/route-formatters'
import { useLocale } from '../i18n/useLocale'

export function AccountPage() {
  const { runAuthenticated } = useAuth()
  const { locale, t, localizeMessage } = useLocale()
  const [routes, setRoutes] = useState<SavedRoute[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [activeRouteId, setActiveRouteId] = useState<string | null>(null)

  const loadRoutes = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const savedRoutes = await runAuthenticated((accessToken) =>
        routingApi.listSaved(accessToken),
      )
      setRoutes(savedRoutes)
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

  async function downloadRoute(route: SavedRoute) {
    setActiveRouteId(route.id)
    setError(null)
    try {
      const download = await runAuthenticated((accessToken) =>
        routingApi.exportSavedGpx(accessToken, route.id),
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
      setActiveRouteId(null)
    }
  }

  async function deleteRoute(route: SavedRoute) {
    if (!window.confirm(t('account.deleteConfirm', { name: route.name })))
      return

    setActiveRouteId(route.id)
    setError(null)
    try {
      await runAuthenticated((accessToken) =>
        routingApi.deleteSaved(accessToken, route.id),
      )
      setRoutes((current) => current.filter(({ id }) => id !== route.id))
    } catch (deleteError: unknown) {
      setError(localizeMessage(getErrorMessage(deleteError)))
    } finally {
      setActiveRouteId(null)
    }
  }

  const dateFormatter = new Intl.DateTimeFormat(
    locale === 'ru' ? 'ru-RU' : 'en',
    { day: 'numeric', month: 'short', year: 'numeric' },
  )

  return (
    <main className="account-page">
      <AppHeader />

      <div className="account-content">
        <ProfileHeader />

        <AccountTabs />

        <section className="routes-section" aria-labelledby="routes-heading">
          <div className="routes-section-heading">
            <div>
              <h2 id="routes-heading">{t('account.routesTab')}</h2>
              <p>{t('account.routesDescription')}</p>
            </div>
            <Link className="button button-primary compact-button" to="/plan">
              {t('account.planRoute')}
            </Link>
          </div>

          {error && <FormStatus tone="error">{error}</FormStatus>}

          {isLoading ? (
            <div className="routes-state" role="status">
              <span className="spinner" aria-hidden="true" />
              {t('account.loadingRoutes')}
            </div>
          ) : error ? (
            <div className="routes-state routes-error-state">
              <strong>{t('account.loadFailed')}</strong>
              <button
                className="button button-secondary"
                type="button"
                onClick={() => void loadRoutes()}
              >
                {t('account.tryAgain')}
              </button>
            </div>
          ) : routes.length === 0 ? (
            <div className="routes-empty-state">
              <span className="routes-empty-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <circle cx="6" cy="18" r="3" />
                  <circle cx="18" cy="18" r="3" />
                  <path d="M9 18h3l3-8h-5l-2 4h8M9.5 7.5h3" />
                </svg>
              </span>
              <h3>{t('account.emptyTitle')}</h3>
              <p>{t('account.emptyDescription')}</p>
              <Link className="button button-secondary" to="/plan">
                {t('account.openPlanner')}
              </Link>
            </div>
          ) : (
            <div className="route-library">
              {routes.map((route) => {
                const isBusy = activeRouteId === route.id
                return (
                  <article className="saved-route-card" key={route.id}>
                    <div className="saved-route-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24">
                        <circle cx="6" cy="18" r="3" />
                        <circle cx="18" cy="18" r="3" />
                        <path d="M9 18h3l3-8h-5l-2 4h8M9.5 7.5h3" />
                      </svg>
                    </div>
                    <div className="saved-route-body">
                      <div className="saved-route-title-row">
                        <div>
                          <h3>{route.name}</h3>
                          <p>
                            {t('account.savedDate', {
                              date: dateFormatter.format(
                                new Date(route.createdAt),
                              ),
                            })}
                          </p>
                        </div>
                        <button
                          className="route-delete-button"
                          type="button"
                          disabled={isBusy}
                          aria-label={t('account.deleteConfirm', {
                            name: route.name,
                          })}
                          title={t('account.deleteRoute')}
                          onClick={() => void deleteRoute(route)}
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5" />
                          </svg>
                        </button>
                      </div>
                      <dl className="saved-route-metrics">
                        <div>
                          <dt>{t('account.distance')}</dt>
                          <dd>
                            {formatDistance(route.distanceMeters, locale)}
                          </dd>
                        </div>
                        <div>
                          <dt>{t('account.rideTime')}</dt>
                          <dd>
                            {formatDuration(route.durationSeconds, locale)}
                          </dd>
                        </div>
                        <div>
                          <dt>{t('account.points')}</dt>
                          <dd>{route.waypointCount}</dd>
                        </div>
                      </dl>
                      <button
                        className="saved-route-download"
                        type="button"
                        disabled={isBusy}
                        onClick={() => void downloadRoute(route)}
                      >
                        {isBusy
                          ? t('account.preparing')
                          : t('account.downloadGpx')}
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
