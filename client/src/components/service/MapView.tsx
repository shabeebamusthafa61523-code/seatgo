import { useEffect, useRef, useState } from 'react'
import type { LayerGroup, Map as LeafletMap } from 'leaflet'
import { env } from '@/config/env'
import type { GeoPoint } from '@/types/service'

export interface MapMarker extends GeoPoint {
  id: string
  label: string
  tone?: 'primary' | 'accent' | 'danger'
}

interface MapViewProps {
  label: string
  markers: MapMarker[]
  /** Makes the map a picker: a tap moves the pin. */
  onPick?: (point: GeoPoint) => void
  className?: string
}

const KERALA: [number, number] = [10.5, 76.3]
const COLOURS = { primary: '#1d5fbf', accent: '#f4a340', danger: '#b42318' }

/** Leaflet is downloaded only by pages that show a map. The same facts are always in text too. */
export function MapView({ label, markers, onPick, className = 'h-64' }: MapViewProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const pickRef = useRef(onPick)
  const [view, setView] = useState<{ map: LeafletMap; layer: LayerGroup; L: typeof import('leaflet') }>()
  const [hasFailed, setHasFailed] = useState(false)
  const places = JSON.stringify(markers)

  useEffect(() => {
    pickRef.current = onPick
  })

  useEffect(() => {
    let map: LeafletMap | undefined
    let isGone = false
    Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')])
      .then(([module]) => {
        if (isGone || !boxRef.current) return
        const L = 'default' in module ? (module.default as typeof module) : module
        map = L.map(boxRef.current, { scrollWheelZoom: false }).setView(KERALA, 7)
        L.tileLayer(env.mapTiles, {
          maxZoom: 19,
          attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(map)
        map.on('click', ({ latlng }) => pickRef.current?.({ lat: latlng.lat, lng: latlng.lng }))
        setView({ map, layer: L.layerGroup().addTo(map), L })
      })
      .catch(() => setHasFailed(true))
    return () => {
      isGone = true
      map?.remove()
    }
  }, [])

  useEffect(() => {
    if (!view) return
    const { map, layer, L } = view
    const items = JSON.parse(places) as MapMarker[]
    layer.clearLayers()
    for (const { lat, lng, label: name, tone = 'primary' } of items) {
      L.circleMarker([lat, lng], {
        radius: 10,
        weight: 4,
        color: '#ffffff',
        fillColor: COLOURS[tone],
        fillOpacity: 1,
      })
        // As text: names come from people.
        .bindTooltip(document.createTextNode(name) as unknown as HTMLElement)
        .addTo(layer)
    }
    const [first] = items
    if (first && items.length === 1) map.setView([first.lat, first.lng], Math.max(map.getZoom(), 15))
    else if (first) map.fitBounds(L.latLngBounds(items.map(({ lat, lng }) => [lat, lng])), { padding: [40, 40], maxZoom: 15 })
  }, [view, places])

  if (hasFailed) {
    return (
      <p className="rounded-xl bg-canvas p-4 text-sm text-muted">
        The map did not load. You can continue without it.
      </p>
    )
  }
  return (
    <div
      ref={boxRef}
      role="region"
      aria-label={label}
      className={`isolate z-0 w-full overflow-hidden rounded-xl bg-[#e9efec] ${className}`}
    />
  )
}
