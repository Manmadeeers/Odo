import { useEffect } from 'react'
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
import type { RouteLocation } from '../../api/routing-api'
import { useLocale } from '../../i18n/useLocale'

interface RouteMapProps {
  routeCoordinates: RouteLocation[]
  waypoints: RouteLocation[]
  onAddWaypoint: (location: RouteLocation) => void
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

function RouteFitter({ coordinates }: { coordinates: RouteLocation[] }) {
  const map = useMap()

  useEffect(() => {
    if (coordinates.length < 2) return

    map.fitBounds(
      latLngBounds(
        coordinates.map(({ lat, lon }): [number, number] => [lat, lon]),
      ),
      { padding: [45, 45] },
    )
  }, [coordinates, map])

  return null
}

export function RouteMap({
  routeCoordinates,
  waypoints,
  onAddWaypoint,
}: RouteMapProps) {
  const { t } = useLocale()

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
      <RouteFitter coordinates={routeCoordinates} />

      {routeCoordinates.length > 1 && (
        <Polyline
          positions={routeCoordinates.map(({ lat, lon }): [number, number] => [
            lat,
            lon,
          ])}
          pathOptions={{ color: '#23653d', opacity: 0.92, weight: 6 }}
        />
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
