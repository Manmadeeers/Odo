import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  routingApi,
  type SavedRoute,
  type SavedRouteDetail,
} from '../api/routing-api'
import { useAuth } from '../auth/useAuth'
import { AccountTabs } from '../components/account/AccountTabs'
import { ProfileHeader } from '../components/account/ProfileHeader'
import { AppHeader } from '../components/app/AppHeader'
import { SocialRouteMap } from '../components/map/SocialRouteMap'
import { FormStatus } from '../components/ui/FormStatus'
import { getErrorMessage } from '../lib/forms'
import { formatDistance, formatDuration } from '../lib/route-formatters'
import { useLocale } from '../i18n/useLocale'

interface RoutePreviewState {
  route: SavedRoute
  detail: SavedRouteDetail | null
  error: string | null
}

export function AccountPage() {
  const { runAuthenticated } = useAuth()
  const { locale, t, localizeMessage } = useLocale()
  const [routes, setRoutes] = useState<SavedRoute[]>([])
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [activeRouteId, setActiveRouteId] = useState<string | null>(null)
  const [routePreview, setRoutePreview] = useState<RoutePreviewState | null>(
    null,
  )

  const loadRoutes = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    setStatus(null)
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

  useEffect(() => {
    if (!routePreview) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setRoutePreview(null)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [routePreview])

  async function openRoutePreview(route: SavedRoute) {
    setRoutePreview({ route, detail: null, error: null })
    try {
      const detail = await runAuthenticated((accessToken) =>
        routingApi.getSaved(accessToken, route.id),
      )
      setRoutePreview((current) =>
        current?.route.id === route.id ? { ...current, detail } : current,
      )
    } catch (previewError: unknown) {
      const message = localizeMessage(getErrorMessage(previewError))
      setRoutePreview((current) =>
        current?.route.id === route.id
          ? { ...current, error: message }
          : current,
      )
    }
  }

  async function downloadRoute(route: SavedRoute) {
    setActiveRouteId(route.id)
    setError(null)
    setStatus(null)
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
    setStatus(null)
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

  async function toggleRouteSharing(route: SavedRoute) {
    const nextIsShared = !route.isShared
    if (
      nextIsShared &&
      !window.confirm(t('account.shareConfirm', { name: route.name }))
    ) {
      return
    }

    setActiveRouteId(route.id)
    setError(null)
    setStatus(null)
    try {
      const updatedRoute = await runAuthenticated((accessToken) =>
        routingApi.setSharing(accessToken, route.id, nextIsShared),
      )
      setRoutes((current) =>
        current.map((candidate) =>
          candidate.id === updatedRoute.id ? updatedRoute : candidate,
        ),
      )
      setStatus(
        t(nextIsShared ? 'account.shareStatus' : 'account.unshareStatus', {
          name: route.name,
        }),
      )
    } catch (shareError: unknown) {
      setError(localizeMessage(getErrorMessage(shareError)))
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
          {status && <FormStatus tone="success">{status}</FormStatus>}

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
                    <button
                      className="saved-route-open-button"
                      type="button"
                      disabled={isBusy}
                      aria-label={t('account.viewOnMap', { name: route.name })}
                      title={t('account.viewOnMap', { name: route.name })}
                      onClick={() => void openRoutePreview(route)}
                    />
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
                          <span
                            className={`saved-route-status ${route.status}`}
                          >
                            {t(
                              route.status === 'completed'
                                ? 'account.completed'
                                : 'account.planned',
                            )}
                          </span>
                          <p>
                            {t(
                              route.completedAt
                                ? 'account.completedDate'
                                : 'account.savedDate',
                              {
                                date: dateFormatter.format(
                                  new Date(
                                    route.completedAt ?? route.createdAt,
                                  ),
                                ),
                              },
                            )}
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
                      <div className="saved-route-actions">
                        <button
                          className={`saved-route-share${
                            route.isShared ? ' shared' : ''
                          }`}
                          type="button"
                          disabled={isBusy}
                          title={
                            route.isShared
                              ? t('account.unshare')
                              : t('account.share')
                          }
                          onClick={() => void toggleRouteSharing(route)}
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <circle cx="18" cy="5" r="2.5" />
                            <circle cx="6" cy="12" r="2.5" />
                            <circle cx="18" cy="19" r="2.5" />
                            <path d="m8.2 10.8 7.6-4.5M8.2 13.2l7.6 4.5" />
                          </svg>
                          {route.isShared
                            ? t('account.shared')
                            : t('account.share')}
                        </button>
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
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </div>

      {routePreview && (
        <div
          className="route-preview-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setRoutePreview(null)
          }}
        >
          <section
            className="route-preview-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="route-preview-title"
          >
            <header className="route-preview-header">
              <div>
                <span
                  className={`saved-route-status ${routePreview.route.status}`}
                >
                  {t(
                    routePreview.route.status === 'completed'
                      ? 'account.completed'
                      : 'account.planned',
                  )}
                </span>
                <h2 id="route-preview-title">{routePreview.route.name}</h2>
              </div>
              <button
                className="route-preview-close"
                type="button"
                autoFocus
                aria-label={t('account.closeMap')}
                onClick={() => setRoutePreview(null)}
              >
                ×
              </button>
            </header>

            {routePreview.detail ? (
              <SocialRouteMap
                className="saved-route-preview-map"
                encodedPolylines={routePreview.detail.encodedPolylines}
                routeName={routePreview.route.name}
                ariaLabel={t('account.mapPreview', {
                  name: routePreview.route.name,
                })}
                interactive
              />
            ) : routePreview.error ? (
              <div className="route-preview-state">
                <FormStatus tone="error">{routePreview.error}</FormStatus>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void openRoutePreview(routePreview.route)}
                >
                  {t('account.tryAgain')}
                </button>
              </div>
            ) : (
              <div className="route-preview-state" role="status">
                <span className="spinner" aria-hidden="true" />
                {t('account.loadingMap')}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  )
}
