import { useEffect } from 'react'
import { latLngBounds } from 'leaflet'
import {
  MapContainer,
  Polygon,
  TileLayer,
  Tooltip,
  ZoomControl,
  useMap,
} from 'react-leaflet'
import type { Territory } from '../../api/territories-api'

function polygons(territory: Territory) {
  return territory.polygons ?? [[territory.coordinates]]
}

function toLatLng([lon, lat]: number[]): [number, number] {
  return [lat, lon]
}

function TerritoryFitter({ territories }: { territories: Territory[] }) {
  const map = useMap()

  useEffect(() => {
    const points = territories.flatMap((territory) =>
      polygons(territory).flatMap(([outer]) => outer.map(toLatLng)),
    )
    if (points.length > 1) {
      map.fitBounds(latLngBounds(points), { padding: [40, 40], maxZoom: 15 })
    }
  }, [map, territories])

  return null
}

export function TerritoryMap({ territories }: { territories: Territory[] }) {
  return (
    <MapContainer
      className="territory-map"
      center={[53.9006, 27.559]}
      zoom={12}
      zoomControl={false}
      scrollWheelZoom
    >
      <ZoomControl position="topleft" />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <TerritoryFitter territories={territories} />
      {territories.toReversed().map((territory) => (
        <Polygon
          key={territory.id}
          positions={polygons(territory).map((rings) =>
            rings.map((ring) => ring.map(toLatLng)),
          )}
          pathOptions={{
            color: territory.color,
            fillColor: territory.color,
            fillOpacity: territory.isOwn ? 0.42 : 0.24,
            opacity: territory.isOwn ? 1 : 0.78,
            weight: territory.isOwn ? 4 : 2,
          }}
        >
          <Tooltip sticky>
            <strong>{territory.ownerName}</strong>
            <br />
            {(territory.areaSquareMeters / 1_000_000).toLocaleString(undefined, {
              maximumFractionDigits: 2,
            })}{' '}
            km²
          </Tooltip>
        </Polygon>
      ))}
    </MapContainer>
  )
}
