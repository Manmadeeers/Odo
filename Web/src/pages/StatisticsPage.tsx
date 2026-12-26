import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { routingApi, type SavedRoute } from '../api/routing-api'
import { useAuth } from '../auth/useAuth'
import { AccountTabs } from '../components/account/AccountTabs'
import { MonthlyGoals } from '../components/account/MonthlyGoals'
import { ProfileHeader } from '../components/account/ProfileHeader'
import { AppHeader } from '../components/app/AppHeader'
import { FormStatus } from '../components/ui/FormStatus'
import { useLocale } from '../i18n/useLocale'
import { getErrorMessage } from '../lib/forms'
import { formatDistance, formatDuration } from '../lib/route-formatters'

function getLargest(
  routes: SavedRoute[],
  readValue: (route: SavedRoute) => number,
) {
  return routes.reduce<SavedRoute | null>(
    (largest, route) =>
      !largest || readValue(route) > readValue(largest) ? route : largest,
    null,
  )
}

export function StatisticsPage() {
  const { runAuthenticated } = useAuth()
  const { locale, t, localizeMessage } = useLocale()
  const [routes, setRoutes] = useState<SavedRoute[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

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

  const statistics = useMemo(() => {
    const totalDistance = routes.reduce(
      (total, route) => total + route.distanceMeters,
      0,
    )
    const totalDuration = routes.reduce(
      (total, route) => total + route.durationSeconds,
      0,
    )

    return {
      totalDistance,
      totalDuration,
      averageDistance: routes.length ? totalDistance / routes.length : 0,
      longestRoute: getLargest(routes, (route) => route.distanceMeters),
      longestRide: getLargest(routes, (route) => route.durationSeconds),
    }
  }, [routes])

  const recentRoutes = useMemo(() => routes.slice(0, 8).reverse(), [routes])
  const recentMaximum = Math.max(
    ...recentRoutes.map((route) => route.distanceMeters),
    1,
  )
  const shortDateFormatter = new Intl.DateTimeFormat(
    locale === 'ru' ? 'ru-RU' : 'en',
    { day: 'numeric', month: 'short' },
  )

  return (
    <main className="account-page">
      <AppHeader />

      <div className="account-content">
        <ProfileHeader />
        <AccountTabs />

        <section
          className="statistics-section"
          aria-labelledby="statistics-heading"
        >
          <div className="statistics-heading">
            <p className="eyebrow">{t('statistics.eyebrow')}</p>
            <h2 id="statistics-heading">{t('statistics.title')}</h2>
            <p>{t('statistics.description')}</p>
          </div>

          <MonthlyGoals />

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
            <div className="routes-empty-state statistics-empty-state">
              <span className="statistics-empty-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M5 19V9M12 19V5M19 19v-7" />
                </svg>
              </span>
              <h3>{t('statistics.emptyTitle')}</h3>
              <p>{t('statistics.emptyDescription')}</p>
              <Link className="button button-secondary" to="/plan">
                {t('account.openPlanner')}
              </Link>
            </div>
          ) : (
            <div className="statistics-dashboard">
              <div className="statistics-summary-grid">
                <article className="statistics-summary-card featured">
                  <span>{t('statistics.totalDistance')}</span>
                  <strong>
                    {formatDistance(statistics.totalDistance, locale)}
                  </strong>
                </article>
                <article className="statistics-summary-card">
                  <span>{t('statistics.savedRoutes')}</span>
                  <strong>{routes.length}</strong>
                </article>
                <article className="statistics-summary-card">
                  <span>{t('statistics.estimatedTime')}</span>
                  <strong>
                    {formatDuration(statistics.totalDuration, locale)}
                  </strong>
                </article>
                <article className="statistics-summary-card">
                  <span>{t('statistics.averageRoute')}</span>
                  <strong>
                    {formatDistance(statistics.averageDistance, locale)}
                  </strong>
                </article>
              </div>

              <section
                className="statistics-panel"
                aria-labelledby="personal-bests-heading"
              >
                <div className="statistics-panel-heading">
                  <div>
                    <h3 id="personal-bests-heading">
                      {t('statistics.personalBests')}
                    </h3>
                    <p>{t('statistics.bestsDescription')}</p>
                  </div>
                </div>

                <div className="personal-bests-grid">
                  {statistics.longestRoute && (
                    <article className="personal-best-card">
                      <span className="personal-best-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24">
                          <path d="M5 18c2-6 4-9 7-9s4 3 7-3M5 18h4M15 6h4" />
                          <circle cx="5" cy="18" r="2" />
                          <circle cx="19" cy="6" r="2" />
                        </svg>
                      </span>
                      <div>
                        <span>{t('statistics.longestRoute')}</span>
                        <strong>{statistics.longestRoute.name}</strong>
                        <p>
                          {formatDistance(
                            statistics.longestRoute.distanceMeters,
                            locale,
                          )}
                        </p>
                      </div>
                    </article>
                  )}
                  {statistics.longestRide && (
                    <article className="personal-best-card">
                      <span className="personal-best-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24">
                          <circle cx="12" cy="13" r="8" />
                          <path d="M12 9v4l3 2M9 3h6" />
                        </svg>
                      </span>
                      <div>
                        <span>{t('statistics.longestRide')}</span>
                        <strong>{statistics.longestRide.name}</strong>
                        <p>
                          {formatDuration(
                            statistics.longestRide.durationSeconds,
                            locale,
                          )}
                        </p>
                      </div>
                    </article>
                  )}
                </div>
              </section>

              <section
                className="statistics-panel recent-distance-panel"
                aria-labelledby="recent-distance-heading"
              >
                <div className="statistics-panel-heading">
                  <div>
                    <h3 id="recent-distance-heading">
                      {t('statistics.recentDistance')}
                    </h3>
                    <p>{t('statistics.recentDescription')}</p>
                  </div>
                </div>

                <ol
                  className="statistics-chart"
                  aria-label={t('statistics.chartLabel')}
                >
                  {recentRoutes.map((route) => (
                    <li
                      key={route.id}
                      aria-label={t('statistics.routeValue', {
                        name: route.name,
                        distance: formatDistance(route.distanceMeters, locale),
                      })}
                      title={t('statistics.routeValue', {
                        name: route.name,
                        distance: formatDistance(route.distanceMeters, locale),
                      })}
                    >
                      <span className="statistics-chart-value">
                        {formatDistance(route.distanceMeters, locale)}
                      </span>
                      <span className="statistics-chart-track">
                        <span
                          className="statistics-chart-bar"
                          style={{
                            height: `${Math.max(
                              8,
                              (route.distanceMeters / recentMaximum) * 100,
                            )}%`,
                          }}
                        />
                      </span>
                      <span className="statistics-chart-label">
                        {shortDateFormatter.format(new Date(route.createdAt))}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
