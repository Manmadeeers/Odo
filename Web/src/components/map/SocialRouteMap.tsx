import { useEffect, useMemo } from 'react'
import { latLngBounds } from 'leaflet'
import {
  CircleMarker,
  MapContainer,
  Polyline,
  TileLayer,
  useMap,
} from 'react-leaflet'
import type { RouteLocation } from '../../api/routing-api'
import { useLocale } from '../../i18n/useLocale'
import { decodePolyline6 } from '../../lib/polyline6'

function RouteFitter({ coordinates }: { coordinates: RouteLocation[] }) {
  const map = useMap()

  useEffect(() => {
    if (coordinates.length < 2) return

    map.fitBounds(
      latLngBounds(
        coordinates.map(({ lat, lon }): [number, number] => [lat, lon]),
      ),
      { padding: [20, 20], maxZoom: 16 },
    )
  }, [coordinates, map])

  return null
}

export function SocialRouteMap({
  encodedPolylines,
  routeName,
  ariaLabel,
  className = 'social-route-visual',
  interactive = false,
}: {
  encodedPolylines: string[]
  routeName: string
  ariaLabel?: string
  className?: string
  interactive?: boolean
}) {
  const { t } = useLocale()
  const segments = useMemo(
    () => encodedPolylines.map((polyline) => decodePolyline6(polyline)),
    [encodedPolylines],
  )
  const coordinates = segments.flat()
  const start = coordinates.at(0)
  const finish = coordinates.at(-1)

  return (
    <div
      className={className}
      role={interactive ? 'region' : 'img'}
      aria-label={ariaLabel ?? t('social.mapPreview', { name: routeName })}
    >
      <MapContainer
        className="social-route-map"
        center={[53.9006, 27.559]}
        zoom={12}
        zoomControl={interactive}
        dragging={interactive}
        scrollWheelZoom={interactive}
        doubleClickZoom={interactive}
        boxZoom={interactive}
        keyboard={interactive}
        touchZoom={interactive}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <RouteFitter coordinates={coordinates} />

        {segments.map((segment, index) => (
          <Polyline
            key={`${encodedPolylines[index]}-${index}`}
            positions={segment.map(({ lat, lon }): [number, number] => [
              lat,
              lon,
            ])}
            pathOptions={{ color: '#23653d', opacity: 0.95, weight: 5 }}
          />
        ))}

        {start && (
          <CircleMarker
            center={[start.lat, start.lon]}
            radius={6}
            pathOptions={{
              color: '#0d2a1d',
              fillColor: '#c7f36b',
              fillOpacity: 1,
              weight: 2,
            }}
          />
        )}
        {finish && (
          <CircleMarker
            center={[finish.lat, finish.lon]}
            radius={6}
            pathOptions={{
              color: '#ffffff',
              fillColor: '#23653d',
              fillOpacity: 1,
              weight: 2,
            }}
          />
        )}
      </MapContainer>
    </div>
  )
}
