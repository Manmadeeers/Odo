import { useEffect, useMemo } from 'react'
import { latLngBounds } from 'leaflet'
import {
  CircleMarker,
  MapContainer,
  Polyline,
  TileLayer,
  Tooltip,
  ZoomControl,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import type { RouteLocation, RouteProfile } from '../../api/routing-api'
import { useLocale } from '../../i18n/useLocale'

interface RouteMapProps {
  routes: Array<{
    profile: RouteProfile
    coordinates: RouteLocation[]
    color: string
    isSelected: boolean
  }>
  waypoints: RouteLocation[]
  focusPoint?: RouteLocation
  onAddWaypoint: (location: RouteLocation) => void
  onSelectRoute: (profile: RouteProfile) => void
}

function MapClickHandler({
  onAddWaypoint,
}: Pick<RouteMapProps, 'onAddWaypoint'>) {
  useMapEvents({
    click(event) {
      onAddWaypoint({ lat: event.latlng.lat, lon: event.latlng.lng })
    },
  })

  return null
}

function RouteFitter({
  coordinates,
  focusPoint,
}: {
  coordinates: RouteLocation[]
  focusPoint?: RouteLocation
}) {
  const map = useMap()

  useEffect(() => {
    if (coordinates.length < 2) {
      if (focusPoint) map.panTo([focusPoint.lat, focusPoint.lon])
      return
    }

    map.fitBounds(
      latLngBounds(
        coordinates.map(({ lat, lon }): [number, number] => [lat, lon]),
      ),
      { padding: [45, 45] },
    )
  }, [coordinates, focusPoint, map])

  return null
}

export function RouteMap({
  routes,
  waypoints,
  focusPoint,
  onAddWaypoint,
  onSelectRoute,
}: RouteMapProps) {
  const { t } = useLocale()
  const allRouteCoordinates = useMemo(
    () => routes.flatMap((route) => route.coordinates),
    [routes],
  )
  const orderedRoutes = [...routes].sort(
    (first, second) => Number(first.isSelected) - Number(second.isSelected),
  )

  return (
    <MapContainer
      className="route-map"
      center={[53.9006, 27.559]}
      zoom={12}
      zoomControl={false}
      scrollWheelZoom
    >
      <ZoomControl
        position="topleft"
        zoomInTitle={t('planner.zoomIn')}
        zoomOutTitle={t('planner.zoomOut')}
      />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapClickHandler onAddWaypoint={onAddWaypoint} />
      <RouteFitter coordinates={allRouteCoordinates} focusPoint={focusPoint} />

      {orderedRoutes.map(
        (route) =>
          route.coordinates.length > 1 && (
            <Polyline
              key={route.profile}
              bubblingMouseEvents={false}
              positions={route.coordinates.map(
                ({ lat, lon }): [number, number] => [lat, lon],
              )}
              pathOptions={{
                color: route.color,
                opacity: route.isSelected ? 0.95 : 0.42,
                weight: route.isSelected ? 7 : 5,
              }}
              eventHandlers={{
                click: () => onSelectRoute(route.profile),
              }}
            />
          ),
      )}

      {waypoints.map((waypoint, index) => (
        <CircleMarker
          key={`${waypoint.lat}-${waypoint.lon}-${index}`}
          center={[waypoint.lat, waypoint.lon]}
          radius={13}
          pathOptions={{
            color: '#0d2a1d',
            fillColor: '#c7f36b',
            fillOpacity: 1,
            weight: 3,
          }}
        >
          <Tooltip className="waypoint-map-label" direction="center" permanent>
            {index + 1}
          </Tooltip>
        </CircleMarker>
      ))}
    </MapContainer>
  )
}
