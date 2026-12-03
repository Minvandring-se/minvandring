import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef, useState } from 'react'
import { nattText } from '@/moduler/turer/logik/etapper'
import { avrundaPunkt, omrade, type Dagslinje, type Kartkalla, type Punkt } from '@/moduler/turer/logik/karta'
import { cn } from '@/lib/utils'

// Utan linjer visas fjällen från Jämtland till Lappland.
const START: L.LatLngTuple = [65.5, 15.5]
const START_ZOOM = 5

function latlng(p: Punkt): L.LatLngTuple {
  return [p[1], p[0]]
}

/**
 * Kartan med dagarnas linjer och övernattningarna. Används på etappsidan, där man också ritar, och i översikten.
 * Laddas bara där den visas (Leaflet är stort). Första gången visas alla linjer, sedan flyttas kartan inte av sig
 * själv förrän omradeNyckel ändras. Går kartbilden inte att hämta visas ett meddelande under kartan.
 */
export function Kartvy({
  linjer,
  kalla,
  ritar = null,
  utkast = [],
  onKlick,
  omradeNyckel = '',
  className,
  etikett = 'Karta över etapperna',
}: {
  linjer: readonly Dagslinje[]
  kalla: Kartkalla
  /** Dagen som ritas. Dess sparade linje döljs, och utkastet visas i stället. */
  ritar?: number | null
  utkast?: readonly Punkt[]
  /** Anropas med punkten man trycker på. Utan den går det inte att trycka på kartan, och då visas inget sikte. */
  onKlick?: (p: Punkt) => void
  /** När den ändras visas alla linjer igen, till exempel när en GPX-fil har lästs. */
  omradeNyckel?: string | number
  className?: string
  etikett?: string
}) {
  const [kartfel, setKartfel] = useState(false)
  const behallare = useRef<HTMLDivElement>(null)
  const karta = useRef<L.Map | null>(null)
  const lager = useRef<L.LayerGroup | null>(null)
  const anpassadFor = useRef<string | number | null>(null)
  const klick = useRef<((p: Punkt) => void) | undefined>(undefined)
  useEffect(() => {
    klick.current = onKlick
  }, [onKlick])

  useEffect(() => {
    if (!behallare.current) return
    const k = L.map(behallare.current, { center: START, zoom: START_ZOOM, zoomSnap: 0.5 })
    k.attributionControl.setPrefix('<a href="https://leafletjs.com/">Leaflet</a>')
    lager.current = L.layerGroup().addTo(k)
    k.on('click', (e: L.LeafletMouseEvent) => {
      klick.current?.(avrundaPunkt(e.latlng.lng, e.latlng.lat))
    })
    karta.current = k
    return () => {
      k.remove()
      karta.current = null
    }
  }, [])

  useEffect(() => {
    const k = karta.current
    if (!k) return
    setKartfel(false)
    let fel = 0
    let laddade = 0
    const t = L.tileLayer(kalla.url, { attribution: kalla.attribution, maxZoom: kalla.maxZoom, referrerPolicy: 'origin' })
    t.on('tileerror', () => {
      fel += 1
      if (fel >= 4 && laddade === 0) setKartfel(true)
    })
    t.on('tileload', () => {
      laddade += 1
    })
    t.addTo(k)
    return () => {
      t.remove()
    }
  }, [kalla])

  useEffect(() => {
    const k = karta.current
    const g = lager.current
    if (!k || !g) return
    g.clearLayers()
    const synliga = linjer.filter((l) => l.dag.dag !== ritar)
    // Alla linjer först och punkterna sist, så att ingen linje lägger sig över en övernattning.
    for (const { linje } of synliga) {
      L.polyline(linje.map(latlng), { className: 'etapplinje-kant', weight: 8, interactive: false }).addTo(g)
      L.polyline(linje.map(latlng), { className: 'etapplinje', weight: 4, interactive: false }).addTo(g)
    }
    for (const { dag, linje } of synliga) {
      const natt = nattText(dag.etapp) ?? dag.etapp?.till ?? null
      L.circleMarker(latlng(linje[linje.length - 1]), { className: 'etapppunkt', radius: 7, weight: 2 })
        .bindTooltip(`Dag ${dag.dag}${natt ? `: ${natt}` : ''}`)
        .addTo(g)
    }
    if (ritar !== null && utkast.length > 0) {
      if (utkast.length > 1) {
        L.polyline(utkast.map(latlng), { className: 'etapplinje-kant', weight: 8, interactive: false }).addTo(g)
        L.polyline(utkast.map(latlng), { className: 'etapplinje-ritas', weight: 4, interactive: false }).addTo(g)
      }
      L.circleMarker(latlng(utkast[utkast.length - 1]), { className: 'etapppunkt-ritas', radius: 7, weight: 2, interactive: false }).addTo(g)
    }
    if (anpassadFor.current !== omradeNyckel) {
      const o = omrade(linjer.map((l) => l.linje))
      if (o) {
        k.invalidateSize()
        k.fitBounds(o, { padding: [24, 24], maxZoom: 13 })
        anpassadFor.current = omradeNyckel
      }
    }
  }, [linjer, ritar, utkast, omradeNyckel])

  useEffect(() => {
    behallare.current?.classList.toggle('karta-ritar', onKlick !== undefined)
  }, [onKlick])

  return (
    <div className="space-y-2">
      <div ref={behallare} role="region" aria-label={etikett} className={cn('isolate overflow-hidden rounded-ruta border border-border', className)} />
      {kartfel && (
        <p className="text-sm font-semibold text-accent-strong" role="status">
          Kartbilden går inte att hämta just nu. Linjerna finns kvar, och kartan syns igen när den går att hämta.
        </p>
      )}
    </div>
  )
}
