import { useMemo, useState } from 'react'
import {
  routingApi,
  type RouteLocation,
  type RoutePreview,
  type RouteProfile,
} from '../api/routing-api'
import { useAuth } from '../auth/useAuth'
import { AppHeader } from '../components/app/AppHeader'
import { RouteMap } from '../components/map/RouteMap'
import { FormStatus } from '../components/ui/FormStatus'
import { getErrorMessage } from '../lib/forms'
import { decodePolyline6 } from '../lib/polyline6'
import { formatDistance, formatDuration } from '../lib/route-formatters'
import { useLocale } from '../i18n/useLocale'

interface PlannedRoute {
  profile: RouteProfile
  coordinates: RouteLocation[]
  preview: RoutePreview
}

const ROUTE_COLORS: Record<RouteProfile, string> = {
  fastest: '#d9573f',
  bike: '#23653d',
  hybrid: '#286f9b',
}

const ROUTE_LABEL_KEYS = {
  fastest: 'planner.fastestRoute',
  bike: 'planner.bikeRoute',
  hybrid: 'planner.hybridRoute',
} as const

const ROUTE_HINT_KEYS = {
  fastest: 'planner.fastestRouteHint',
  bike: 'planner.bikeRouteHint',
  hybrid: 'planner.hybridRouteHint',
} as const

function decodeRoute(preview: RoutePreview) {
  const coordinates: RouteLocation[] = []

  for (const leg of preview.legs) {
    const legCoordinates = decodePolyline6(leg.encodedPolyline)
    const previous = coordinates.at(-1)
    const first = legCoordinates[0]

    if (
      previous &&
      first &&
      previous.lat === first.lat &&
      previous.lon === first.lon
    ) {
      legCoordinates.shift()
    }
    coordinates.push(...legCoordinates)
  }

  return coordinates
}

function allWaypointsOverlap(waypoints: RouteLocation[]) {
  if (waypoints.length < 2) return false

  const [firstWaypoint] = waypoints
  return waypoints.every(
    (waypoint) =>
      waypoint.lat === firstWaypoint.lat && waypoint.lon === firstWaypoint.lon,
  )
}

export function RoutePlannerPage() {
  const { runAuthenticated } = useAuth()
  const { locale, t, localizeMessage } = useLocale()
  const [waypoints, setWaypoints] = useState<RouteLocation[]>([])
  const [plannedRoutes, setPlannedRoutes] = useState<PlannedRoute[]>([])
  const [selectedProfile, setSelectedProfile] =
    useState<RouteProfile>('fastest')
  const [customRouteName, setCustomRouteName] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [isPlanning, setIsPlanning] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const plannedRoute = useMemo(
    () =>
      plannedRoutes.find((route) => route.profile === selectedProfile) ?? null,
    [plannedRoutes, selectedProfile],
  )
  const routeName = customRouteName ?? t('planner.defaultName')

  const canPlan =
    waypoints.length >= 2 && !allWaypointsOverlap(waypoints) && !isPlanning
  const waypointLabels = useMemo(
    () =>
      waypoints.map((_, index) => {
        if (index === 0) return t('planner.start')
        if (index === waypoints.length - 1) return t('planner.finish')
        return t('planner.stop', { number: index })
      }),
    [t, waypoints],
  )

  function invalidatePlan() {
    setPlannedRoutes([])
    setIsSaved(false)
    setStatus(null)
  }

  function addWaypoint(location: RouteLocation) {
    if (waypoints.length >= 25) {
      setError(t('planner.maxPoints'))
      return
    }

    const nextWaypoints = [...waypoints, location]
    setWaypoints(nextWaypoints)
    invalidatePlan()
    setError(
      allWaypointsOverlap(nextWaypoints) ? t('planner.pointsOverlap') : null,
    )
  }

  function removeWaypoint(index: number) {
    const nextWaypoints = waypoints.filter((_, position) => position !== index)
    setWaypoints(nextWaypoints)
    invalidatePlan()
    setError(
      allWaypointsOverlap(nextWaypoints) ? t('planner.pointsOverlap') : null,
    )
  }

  function clearRoute() {
    setWaypoints([])
    setPlannedRoutes([])
    setStatus(null)
    setError(null)
  }

  async function planRoute() {
    if (waypoints.length < 2) {
      setError(t('planner.needPoints'))
      return
    }

    if (allWaypointsOverlap(waypoints)) {
      setError(t('planner.pointsOverlap'))
      return
    }

    setIsPlanning(true)
    setError(null)
    setStatus(null)

    try {
      const alternatives = await runAuthenticated((accessToken) =>
        routingApi.alternatives(accessToken, waypoints),
      )
      setPlannedRoutes(
        alternatives.map((preview) => ({
          profile: preview.profile,
          coordinates: decodeRoute(preview),
          preview,
        })),
      )
      setSelectedProfile('fastest')
      setIsSaved(false)
      setStatus(t('planner.readyStatus'))
    } catch (planningError: unknown) {
      setPlannedRoutes([])
      setError(localizeMessage(getErrorMessage(planningError)))
    } finally {
      setIsPlanning(false)
    }
  }

  async function exportRoute() {
    const trimmedName = routeName.trim()
    if (!plannedRoute || !trimmedName) return

    setIsExporting(true)
    setError(null)

    try {
      const download = await runAuthenticated((accessToken) =>
        routingApi.exportGpx(
          accessToken,
          trimmedName,
          waypoints,
          selectedProfile,
        ),
      )
      const url = URL.createObjectURL(download.blob)
      const link = document.createElement('a')
      link.href = url
      link.download = download.filename
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 0)
      setStatus(t('planner.downloadedStatus', { filename: download.filename }))
    } catch (exportError: unknown) {
      setError(localizeMessage(getErrorMessage(exportError)))
    } finally {
      setIsExporting(false)
    }
  }

  async function saveRoute() {
    const trimmedName = routeName.trim()
    if (!plannedRoute || !trimmedName || isSaved) return

    setIsSaving(true)
    setError(null)

    try {
      await runAuthenticated((accessToken) =>
        routingApi.save(accessToken, trimmedName, waypoints, selectedProfile),
      )
      setIsSaved(true)
      setStatus(t('planner.savedStatus'))
    } catch (saveError: unknown) {
      setError(localizeMessage(getErrorMessage(saveError)))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <main className="route-planner-page">
      <AppHeader />

      <div className="route-planner-content">
        <aside className="route-planner-sidebar">
          <div className="route-planner-intro">
            <p className="eyebrow">{t('planner.eyebrow')}</p>
            <h1>{t('planner.title')}</h1>
            <p>{t('planner.description')}</p>
          </div>

          {error && <FormStatus tone="error">{error}</FormStatus>}
          {status && <FormStatus tone="success">{status}</FormStatus>}

          <section
            className="waypoint-panel"
            aria-labelledby="waypoint-heading"
          >
            <div className="planner-section-heading">
              <div>
                <span>{t('planner.routePoints')}</span>
                <h2 id="waypoint-heading">{t('planner.itinerary')}</h2>
              </div>
              {waypoints.length > 0 && (
                <button
                  className="text-button"
                  type="button"
                  onClick={clearRoute}
                >
                  {t('planner.clear')}
                </button>
              )}
            </div>

            {waypoints.length === 0 ? (
              <div className="waypoint-empty-state">
                <span aria-hidden="true">+</span>
                <p>{t('planner.firstPoint')}</p>
              </div>
            ) : (
              <ol className="waypoint-list">
                {waypoints.map((waypoint, index) => (
                  <li key={`${waypoint.lat}-${waypoint.lon}-${index}`}>
                    <span className="waypoint-number">{index + 1}</span>
                    <span className="waypoint-details">
                      <strong>{waypointLabels[index]}</strong>
                      <small>
                        {waypoint.lat.toFixed(5)}, {waypoint.lon.toFixed(5)}
                      </small>
                    </span>
                    <button
                      className="waypoint-remove"
                      type="button"
                      aria-label={t('planner.remove', {
                        label: waypointLabels[index],
                      })}
                      onClick={() => removeWaypoint(index)}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ol>
            )}

            <button
              className="button button-primary plan-route-button"
              type="button"
              disabled={!canPlan}
              onClick={() => void planRoute()}
            >
              {isPlanning ? t('planner.planning') : t('planner.plan')}
            </button>
          </section>

          {plannedRoute && (
            <section
              className="route-result"
              aria-labelledby="route-result-heading"
            >
              <div className="planner-section-heading">
                <div>
                  <span>{t('planner.ready')}</span>
                  <h2 id="route-result-heading">{t('planner.summary')}</h2>
                </div>
              </div>

              <div
                className="route-alternatives"
                role="group"
                aria-label={t('planner.chooseRoute')}
              >
                {plannedRoutes.map((route) => {
                  const isSelected = route.profile === selectedProfile

                  return (
                    <button
                      key={route.profile}
                      className="route-alternative"
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        setSelectedProfile(route.profile)
                        setIsSaved(false)
                      }}
                    >
                      <span
                        className="route-alternative-color"
                        style={{ backgroundColor: ROUTE_COLORS[route.profile] }}
                        aria-hidden="true"
                      />
                      <span className="route-alternative-copy">
                        <strong>{t(ROUTE_LABEL_KEYS[route.profile])}</strong>
                        <small>{t(ROUTE_HINT_KEYS[route.profile])}</small>
                      </span>
                      <span className="route-alternative-metrics">
                        <strong>
                          {formatDuration(
                            route.preview.durationSeconds,
                            locale,
                          )}
                        </strong>
                        <small>
                          {formatDistance(route.preview.distanceMeters, locale)}
                        </small>
                      </span>
                    </button>
                  )
                })}
              </div>

              <p className="route-safety-note">
                {t('planner.roadAvoidanceNotice')}
              </p>

              <div className="route-metrics">
                <div>
                  <span>{t('planner.distance')}</span>
                  <strong>
                    {formatDistance(
                      plannedRoute.preview.distanceMeters,
                      locale,
                    )}
                  </strong>
                </div>
                <div>
                  <span>{t('planner.estimatedTime')}</span>
                  <strong>
                    {formatDuration(
                      plannedRoute.preview.durationSeconds,
                      locale,
                    )}
                  </strong>
                </div>
              </div>

              <label className="route-name-field">
                <span>{t('planner.routeName')}</span>
                <input
                  type="text"
                  maxLength={100}
                  value={routeName}
                  onChange={(event) => {
                    setCustomRouteName(event.target.value)
                    setIsSaved(false)
                  }}
                />
              </label>
              <div className="route-result-actions">
                <button
                  className="button button-primary save-route-button"
                  type="button"
                  disabled={isSaving || isSaved || !routeName.trim()}
                  onClick={() => void saveRoute()}
                >
                  {isSaving
                    ? t('planner.saving')
                    : isSaved
                      ? t('planner.saved')
                      : t('planner.save')}
                </button>
                <button
                  className="button button-secondary export-route-button"
                  type="button"
                  disabled={isExporting || !routeName.trim()}
                  onClick={() => void exportRoute()}
                >
                  {isExporting
                    ? t('planner.preparingGpx')
                    : t('planner.exportGpx')}
                </button>
              </div>
              <p className="export-hint">{t('planner.exportHint')}</p>
            </section>
          )}
        </aside>

        <section className="route-map-panel" aria-label={t('planner.mapLabel')}>
          <div className="map-instruction" aria-hidden="true">
            <span>+</span>
            {t('planner.mapInstruction')}
          </div>
          <RouteMap
            waypoints={waypoints}
            routes={plannedRoutes.map((route) => ({
              profile: route.profile,
              coordinates: route.coordinates,
              color: ROUTE_COLORS[route.profile],
              isSelected: route.profile === selectedProfile,
            }))}
            onAddWaypoint={addWaypoint}
            onSelectRoute={(profile) => {
              setSelectedProfile(profile)
              setIsSaved(false)
            }}
          />
        </section>
      </div>
    </main>
  )
}
