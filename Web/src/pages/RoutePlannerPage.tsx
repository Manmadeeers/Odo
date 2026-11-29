import { useMemo, useState } from 'react'
import {
  routingApi,
  type RouteLocation,
  type RoutePreview,
} from '../api/routing-api'
import { useAuth } from '../auth/useAuth'
import { AppHeader } from '../components/app/AppHeader'
import { RouteMap } from '../components/map/RouteMap'
import { FormStatus } from '../components/ui/FormStatus'
import { getErrorMessage } from '../lib/forms'
import { decodePolyline6 } from '../lib/polyline6'

interface PlannedRoute {
  coordinates: RouteLocation[]
  preview: RoutePreview
}

const distanceFormatter = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
})

function formatDuration(totalSeconds: number) {
  const totalMinutes = Math.max(1, Math.round(totalSeconds / 60))
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60

  if (!hours) return `${minutes} min`
  if (!minutes) return `${hours} hr`
  return `${hours} hr ${minutes} min`
}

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

export function RoutePlannerPage() {
  const { runAuthenticated } = useAuth()
  const [waypoints, setWaypoints] = useState<RouteLocation[]>([])
  const [plannedRoute, setPlannedRoute] = useState<PlannedRoute | null>(null)
  const [routeName, setRouteName] = useState('My Odo route')
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [isPlanning, setIsPlanning] = useState(false)
  const [isExporting, setIsExporting] = useState(false)

  const canPlan = waypoints.length >= 2 && !isPlanning
  const waypointLabels = useMemo(
    () =>
      waypoints.map((_, index) => {
        if (index === 0) return 'Start'
        if (index === waypoints.length - 1) return 'Finish'
        return `Stop ${index}`
      }),
    [waypoints],
  )

  function invalidatePlan() {
    setPlannedRoute(null)
    setStatus(null)
  }

  function addWaypoint(location: RouteLocation) {
    if (waypoints.length >= 25) {
      setError('A route can contain at most 25 points')
      return
    }

    setWaypoints((current) => [...current, location])
    invalidatePlan()
    setError(null)
  }

  function removeWaypoint(index: number) {
    setWaypoints((current) =>
      current.filter((_, position) => position !== index),
    )
    invalidatePlan()
    setError(null)
  }

  function clearRoute() {
    setWaypoints([])
    setPlannedRoute(null)
    setStatus(null)
    setError(null)
  }

  async function planRoute() {
    if (waypoints.length < 2) {
      setError('Add at least a start and finish point')
      return
    }

    setIsPlanning(true)
    setError(null)
    setStatus(null)

    try {
      const preview = await runAuthenticated((accessToken) =>
        routingApi.preview(accessToken, waypoints),
      )
      const coordinates = decodeRoute(preview)
      setPlannedRoute({ coordinates, preview })
      setStatus('Your bicycle route is ready.')
    } catch (planningError: unknown) {
      setPlannedRoute(null)
      setError(getErrorMessage(planningError))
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
        routingApi.exportGpx(accessToken, trimmedName, waypoints),
      )
      const url = URL.createObjectURL(download.blob)
      const link = document.createElement('a')
      link.href = url
      link.download = download.filename
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 0)
      setStatus(`${download.filename} was downloaded.`)
    } catch (exportError: unknown) {
      setError(getErrorMessage(exportError))
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <main className="route-planner-page">
      <AppHeader />

      <div className="route-planner-content">
        <aside className="route-planner-sidebar">
          <div className="route-planner-intro">
            <p className="eyebrow">Route planner</p>
            <h1>Where will you ride?</h1>
            <p>Click the map to add a start, finish, and optional stops.</p>
          </div>

          {error && <FormStatus tone="error">{error}</FormStatus>}
          {status && <FormStatus tone="success">{status}</FormStatus>}

          <section
            className="waypoint-panel"
            aria-labelledby="waypoint-heading"
          >
            <div className="planner-section-heading">
              <div>
                <span>Route points</span>
                <h2 id="waypoint-heading">Your itinerary</h2>
              </div>
              {waypoints.length > 0 && (
                <button
                  className="text-button"
                  type="button"
                  onClick={clearRoute}
                >
                  Clear
                </button>
              )}
            </div>

            {waypoints.length === 0 ? (
              <div className="waypoint-empty-state">
                <span aria-hidden="true">+</span>
                <p>Your first map click becomes the starting point.</p>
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
                      aria-label={`Remove ${waypointLabels[index]}`}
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
              {isPlanning ? 'Planning route…' : 'Plan bicycle route'}
            </button>
          </section>

          {plannedRoute && (
            <section
              className="route-result"
              aria-labelledby="route-result-heading"
            >
              <div className="planner-section-heading">
                <div>
                  <span>Ready to ride</span>
                  <h2 id="route-result-heading">Route summary</h2>
                </div>
              </div>

              <div className="route-metrics">
                <div>
                  <span>Distance</span>
                  <strong>
                    {distanceFormatter.format(
                      plannedRoute.preview.distanceMeters / 1000,
                    )}{' '}
                    km
                  </strong>
                </div>
                <div>
                  <span>Estimated time</span>
                  <strong>
                    {formatDuration(plannedRoute.preview.durationSeconds)}
                  </strong>
                </div>
              </div>

              <label className="route-name-field">
                <span>Route name</span>
                <input
                  type="text"
                  maxLength={100}
                  value={routeName}
                  onChange={(event) => setRouteName(event.target.value)}
                />
              </label>
              <button
                className="button button-secondary export-route-button"
                type="button"
                disabled={isExporting || !routeName.trim()}
                onClick={() => void exportRoute()}
              >
                {isExporting ? 'Preparing GPX…' : 'Export GPX'}
              </button>
              <p className="export-hint">
                Open the downloaded file in a GPX-compatible map app on your
                phone.
              </p>
            </section>
          )}
        </aside>

        <section className="route-map-panel" aria-label="Bicycle route map">
          <div className="map-instruction" aria-hidden="true">
            <span>+</span>
            Click anywhere to add a route point
          </div>
          <RouteMap
            waypoints={waypoints}
            routeCoordinates={plannedRoute?.coordinates ?? []}
            onAddWaypoint={addWaypoint}
          />
        </section>
      </div>
    </main>
  )
}
