import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef, useState } from 'react'
import { avrundaPunkt, dagklass, omrade, type Dagslinje, type Kartkalla, type Punkt } from '@/moduler/turer/logik/karta'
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
  onTaBortPunkt,
  omradeNyckel = '',
  fokus = null,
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
  /** Anropas med punktens plats i utkastet vid högerklick, eller ett långt tryck i mobil, på en punkt. */
  onTaBortPunkt?: (index: number) => void
  /** När den ändras visas alla linjer igen, till exempel när en GPX-fil har lästs. */
  omradeNyckel?: string | number
  /** Det kartan visar när omradeNyckel ändras, i stället för alla linjer. En enda punkt visas inzoomad. */
  fokus?: readonly Punkt[] | null
  className?: string
  etikett?: string
}) {
  const [kartfel, setKartfel] = useState(false)
  const behallare = useRef<HTMLDivElement>(null)
  const karta = useRef<L.Map | null>(null)
  const lager = useRef<L.LayerGroup | null>(null)
  const anpassadFor = useRef<string | number | null>(null)
  const klick = useRef<((p: Punkt) => void) | undefined>(undefined)
  const taBort = useRef<((index: number) => void) | undefined>(undefined)
  useEffect(() => {
    klick.current = onKlick
    taBort.current = onTaBortPunkt
  }, [onKlick, onTaBortPunkt])

  useEffect(() => {
    if (!behallare.current) return
    // Mjukare zoom med scrollhjulet och styrplattan: ett halvt steg i taget.
    const k = L.map(behallare.current, { center: START, zoom: START_ZOOM, zoomSnap: 0.5, zoomDelta: 0.5, wheelPxPerZoomLevel: 90 })
    k.attributionControl.setPrefix('<a href="https://leafletjs.com/">Leaflet</a>')
    lager.current = L.layerGroup().addTo(k)
    k.on('click', (e: L.LeafletMouseEvent) => {
      klick.current?.(avrundaPunkt(e.latlng.lng, e.latlng.lat))
    })
    karta.current = k
    // Kartan ritas om när rutan byter storlek, till exempel när den blir högre medan man ritar.
    const storlek = new ResizeObserver(() => k.invalidateSize())
    storlek.observe(behallare.current)
    return () => {
      storlek.disconnect()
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
    }
    for (const { dag, linje } of synliga) {
      L.polyline(linje.map(latlng), { className: `etapplinje ${dagklass(dag.dag)}`, weight: 4, interactive: false }).addTo(g)
    }
    for (const { dag, linje } of synliga) {
      const natt = dag.etapp?.natt ?? dag.etapp?.till ?? null
      L.circleMarker(latlng(linje[linje.length - 1]), { className: `etapppunkt ${dagklass(dag.dag)}`, radius: 7, weight: 2 })
        .bindTooltip(`Dag ${dag.dag}${natt ? `: ${natt}` : ''}`)
        .addTo(g)
    }
    if (ritar !== null && utkast.length > 0) {
      if (utkast.length > 1) {
        L.polyline(utkast.map(latlng), { className: 'etapplinje-kant', weight: 8, interactive: false }).addTo(g)
        L.polyline(utkast.map(latlng), { className: `etapplinje-ritas ${dagklass(ritar)}`, weight: 4, interactive: false }).addTo(g)
      }
      // Varje punkt i utkastet syns och går att ta bort med högerklick eller ett långt tryck. Ett tryck på en punkt
      // lägger inte till en ny.
      utkast.forEach((p, i) => {
        const sista = i === utkast.length - 1
        L.circleMarker(latlng(p), { className: `etapppunkt-ritas ${dagklass(ritar)}`, radius: sista ? 7 : 5, weight: 2, bubblingMouseEvents: false })
          .on('contextmenu', (e: L.LeafletMouseEvent) => {
            L.DomEvent.preventDefault(e.originalEvent)
            taBort.current?.(i)
          })
          .addTo(g)
      })
    }
    if (anpassadFor.current !== omradeNyckel) {
      const o = omrade(fokus && fokus.length > 0 ? [fokus] : linjer.map((l) => l.linje))
      if (o) {
        k.invalidateSize()
        if (o[0][0] === o[1][0] && o[0][1] === o[1][1]) k.setView(o[0], Math.max(k.getZoom(), 12))
        else k.fitBounds(o, { padding: [24, 24], maxZoom: 13 })
        anpassadFor.current = omradeNyckel
      }
    }
  }, [linjer, ritar, utkast, omradeNyckel, fokus])

  // Medan man trycker ut punkter zoomar inte ett dubbeltryck, så att två snabba tryck blir två punkter.
  const klickbar = onKlick !== undefined
  useEffect(() => {
    behallare.current?.classList.toggle('karta-ritar', klickbar)
    const k = karta.current
    if (!k) return
    if (klickbar) k.doubleClickZoom.disable()
    else k.doubleClickZoom.enable()
  }, [klickbar])

  return (
    <div className="space-y-2">
      {/* Leaflet lägger egna klasser på kartans ruta. Den inre rutan har därför en fast className som React aldrig skriver
          om, och storleken sitter på den yttre, som kan ändras, till exempel när kartan blir högre medan man ritar. */}
      <div role="region" aria-label={etikett} className={cn('relative isolate overflow-hidden rounded-ruta border border-border', className)}>
        <div ref={behallare} className="absolute inset-0" />
      </div>
      {kartfel && (
        <p className="text-sm font-semibold text-accent-strong" role="status">
          Kartbilden går inte att hämta just nu. Linjerna finns kvar, och kartan syns igen när den går att hämta.
        </p>
      )}
    </div>
  )
}
