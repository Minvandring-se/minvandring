import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef, useState } from 'react'
import { visaKartnamn } from '@/moduler/turer/komponenter/kartnamn'
import { visaTerrang } from '@/moduler/turer/komponenter/terranglager'
import { skapaKartlager, type Kartlager } from '@/moduler/turer/komponenter/kartlagret'
import { lagerVidZoom, ZOOM_RUTOR, type Lagertyp, type Ledpost } from '@/moduler/turer/logik/kartlager'
import { avrundaPunkt, dagklass, omrade, type Dagslinje, type Kartkalla, type Punkt } from '@/moduler/turer/logik/karta'
import { cn } from '@/lib/utils'

// Utan linjer visas fjällen från Jämtland till Lappland.
const START: L.LatLngTuple = [65.5, 15.5]
const START_ZOOM = 5

const TERRANG_KALLOR = ['Leder, sjöar och namn © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', 'Höjder <a href="/kallor">Copernicus</a>']
const OSM_KALLA = 'Leder och platser © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

function latlng(p: Punkt): L.LatLngTuple {
  return [p[1], p[0]]
}

/** Så långt måste man dra innan punkten följer med, i px, så att ett tryck inte flyttar den. */
const DRA_PX = 5

/**
 * Låter en punkt följa pekaren tills man släpper. Kartan står still under tiden. Svarar med en funktion som avbryter och
 * lägger tillbaka punkten, till exempel när ett andra finger börjar zooma.
 */
function draPunkt(k: L.Map, ner: PointerEvent, fran: L.LatLngTuple, val: { visa: (ny: L.LatLngExpression) => void; slapp: (ny: L.LatLng) => void }): (() => void) | null {
  if (!ner.isPrimary || ner.button !== 0) return null
  const start = k.mouseEventToContainerPoint(ner)
  // Man tar sällan tag mitt i punkten, så den hoppar inte till pekaren.
  const skillnad = k.latLngToContainerPoint(fran).subtract(start)
  const ruta = k.getContainer()
  let ny: L.LatLng | null = null
  k.dragging.disable()
  const flyttar = (e: PointerEvent) => {
    if (e.pointerId !== ner.pointerId) return
    const nu = k.mouseEventToContainerPoint(e)
    if (!ny && nu.distanceTo(start) < DRA_PX) return
    ny = k.containerPointToLatLng(nu.add(skillnad))
    ruta.classList.add('karta-drar')
    val.visa(ny)
  }
  const slut = () => {
    document.removeEventListener('pointermove', flyttar)
    document.removeEventListener('pointerup', upp)
    document.removeEventListener('pointercancel', avbryt)
    document.removeEventListener('pointerdown', avbryt, { capture: true })
    ruta.classList.remove('karta-drar')
    k.dragging.enable()
  }
  const avbryt = () => {
    slut()
    if (ny) val.visa(fran)
    ny = null
  }
  const upp = (e: PointerEvent) => {
    if (e.pointerId !== ner.pointerId) return
    slut()
    if (ny) val.slapp(ny)
    ny = null
  }
  document.addEventListener('pointermove', flyttar)
  document.addEventListener('pointerup', upp)
  document.addEventListener('pointercancel', avbryt)
  document.addEventListener('pointerdown', avbryt, { capture: true })
  return avbryt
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
  onFlyttaPunkt,
  omradeNyckel = '',
  fokus = null,
  lager,
  led = null,
  onLed,
  className,
  etikett = 'Karta över etapperna',
}: {
  linjer: readonly Dagslinje[]
  /** Den detaljerade kartan, eller null för terrängkartan. */
  kalla: Kartkalla | null
  /** Dagen som ritas. Dess sparade linje döljs, och utkastet visas i stället. */
  ritar?: number | null
  utkast?: readonly Punkt[]
  /** Anropas med punkten man trycker på. Utan den går det inte att trycka på kartan, och då visas inget sikte. */
  onKlick?: (p: Punkt) => void
  /** Anropas med punktens plats i utkastet vid högerklick, eller ett långt tryck i mobil, på en punkt. */
  onTaBortPunkt?: (index: number) => void
  /** Anropas med punktens plats i utkastet och var den släpptes, när man har dragit den. */
  onFlyttaPunkt?: (index: number, p: Punkt) => void
  /** När den ändras visas alla linjer igen, till exempel när en GPX-fil har lästs. */
  omradeNyckel?: string | number
  /** Det kartan visar när omradeNyckel ändras, i stället för alla linjer. En enda punkt visas inzoomad. */
  fokus?: readonly Punkt[] | null
  /** Lederna och platserna ur OpenStreetMap som visas. Utan den visas bara turens egna linjer. */
  lager?: ReadonlySet<Lagertyp>
  /** Leden som är markerad på kartan. */
  led?: Ledpost | null
  /** Anropas med ledens namn när man trycker på en led. */
  onLed?: (namn: string) => void
  className?: string
  etikett?: string
}) {
  const [kartfel, setKartfel] = useState(false)
  const [lagerfel, setLagerfel] = useState(false)
  const [zoom, setZoom] = useState(START_ZOOM)
  const behallare = useRef<HTMLDivElement>(null)
  const karta = useRef<L.Map | null>(null)
  const linjelager = useRef<L.LayerGroup | null>(null)
  const osm = useRef<Kartlager | null>(null)
  const anpassadFor = useRef<string | number | null>(null)
  const klick = useRef<((p: Punkt) => void) | undefined>(undefined)
  const taBort = useRef<((index: number) => void) | undefined>(undefined)
  const flytta = useRef<((index: number, p: Punkt) => void) | undefined>(undefined)
  /** Avbryter en punkt som dras. */
  const slappPunkt = useRef<(() => void) | null>(null)
  /** Webbläsaren skickar ett klick när man släpper en punkt. Det får inte bli en ny punkt. */
  const nyssDragen = useRef(false)
  const valjLed = useRef<((namn: string) => void) | undefined>(undefined)
  useEffect(() => {
    klick.current = onKlick
    taBort.current = onTaBortPunkt
    flytta.current = onFlyttaPunkt
    valjLed.current = onLed
  }, [onKlick, onTaBortPunkt, onFlyttaPunkt, onLed])

  useEffect(() => {
    if (!behallare.current) return
    // Mjukare zoom med scrollhjulet och styrplattan: ett halvt steg i taget.
    const k = L.map(behallare.current, { center: START, zoom: START_ZOOM, minZoom: 4, zoomSnap: 0.5, zoomDelta: 0.5, wheelPxPerZoomLevel: 90, zoomControl: false })
    L.control.zoom({ position: 'topright', zoomInTitle: 'Zooma in', zoomOutTitle: 'Zooma ut' }).addTo(k)
    k.attributionControl.setPrefix(false)
    linjelager.current = L.layerGroup().addTo(k)
    k.on('zoomend', () => setZoom(k.getZoom()))
    k.on('click', (e: L.LeafletMouseEvent) => {
      if (nyssDragen.current) return
      klick.current?.(avrundaPunkt(e.latlng.lng, e.latlng.lat))
    })
    karta.current = k
    // Kartan ritas om när rutan byter storlek, till exempel när den blir högre medan man ritar.
    const storlek = new ResizeObserver(() => k.invalidateSize())
    storlek.observe(behallare.current)
    return () => {
      storlek.disconnect()
      osm.current?.stang()
      osm.current = null
      k.remove()
      karta.current = null
      anpassadFor.current = null
    }
  }, [])

  useEffect(() => {
    const k = karta.current
    if (!k) return
    setKartfel(false)
    if (!kalla) {
      for (const t of TERRANG_KALLOR) k.attributionControl.addAttribution(t)
      const bort = visaTerrang(k, () => setKartfel(true), k.getContainer())
      return () => {
        bort()
        for (const t of TERRANG_KALLOR) k.attributionControl?.removeAttribution(t)
      }
    }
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
    const g = linjelager.current
    if (!k || !g) return
    slappPunkt.current?.()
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
      const utkastlinjer = utkast.length > 1 ? ['etapplinje-kant', `etapplinje-ritas ${dagklass(ritar)}`].map((className, i) => L.polyline(utkast.map(latlng), { className, weight: i === 0 ? 8 : 4, interactive: false }).addTo(g)) : []
      // Varje punkt i utkastet syns, och går att dra och att ta bort med högerklick eller ett långt tryck. Ytan man tar
      // tag i är större än pricken, och ett tryck på själva pricken lägger inte till en ny punkt.
      const grepp = window.matchMedia('(pointer: coarse)').matches ? 20 : 11
      utkast.forEach((p, i) => {
        const sista = i === utkast.length - 1
        const radie = sista ? 7 : 5
        const prick = L.circleMarker(latlng(p), { className: `etapppunkt-ritas ${dagklass(ritar)}`, radius: radie, weight: 2, interactive: false }).addTo(g)
        const yta = L.circleMarker(latlng(p), { className: 'etapppunkt-grepp', radius: grepp, stroke: false, bubblingMouseEvents: false })
          .on('contextmenu', (e: L.LeafletMouseEvent) => {
            L.DomEvent.preventDefault(e.originalEvent)
            slappPunkt.current?.()
            taBort.current?.(i)
          })
          .on('click', (e: L.LeafletMouseEvent) => {
            if (nyssDragen.current || e.containerPoint.distanceTo(k.latLngToContainerPoint(latlng(p))) <= radie + 2) return
            klick.current?.(avrundaPunkt(e.latlng.lng, e.latlng.lat))
          })
          .addTo(g)
        yta.getElement()?.addEventListener('pointerdown', (e) => {
          slappPunkt.current = draPunkt(k, e as PointerEvent, latlng(p), {
            visa: (ny) => {
              prick.setLatLng(ny)
              yta.setLatLng(ny)
              for (const l of utkastlinjer) l.setLatLngs(utkast.map((q, j) => (j === i ? ny : latlng(q))))
            },
            slapp: (ny) => {
              nyssDragen.current = true
              setTimeout(() => (nyssDragen.current = false), 50)
              flytta.current?.(i, avrundaPunkt(ny.lng, ny.lat))
            },
          })
        })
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

  // Leder och platser hämtas först när de ska visas, och efter att kartan har flyttats till turens linjer.
  useEffect(() => {
    const k = karta.current
    if (!k || !lager) return
    osm.current ??= skapaKartlager(k, setLagerfel, (namn) => valjLed.current?.(namn))
    osm.current.val(lager)
  }, [lager])
  useEffect(() => {
    osm.current?.markera(led)
  }, [led])
  // Namnen står på båda kartorna. Den detaljerade har egna, men i fjällen är de få och små.
  const namnlage = useRef({ linjer, stugor: false })
  const visarStugor = lager?.has('stugor') ?? false
  useEffect(() => {
    namnlage.current = { linjer, stugor: visarStugor }
  }, [linjer, visarStugor])
  useEffect(() => {
    const k = karta.current
    if (!k) return
    return visaKartnamn(k, () => ({ punkter: namnlage.current.linjer.flatMap((l) => l.linje), marken: [] }), { orter: true, stugor: () => namnlage.current.stugor })
  }, [visarStugor])
  const visarOsm = !!lager && (lager.size > 0 || led !== null)
  // Terrängkartan och Thunderforests karta anger redan OpenStreetMap.
  const behoverKalla = (visarOsm || linjer.some((l) => l.efterLed)) && !!kalla && !kalla.attribution.includes('openstreetmap.org')
  useEffect(() => {
    const k = karta.current
    if (!k || !behoverKalla) return
    k.attributionControl.addAttribution(OSM_KALLA)
    return () => {
      k.attributionControl.removeAttribution(OSM_KALLA)
    }
  }, [behoverKalla])

  // Medan man trycker ut punkter zoomar inte ett dubbeltryck, så att två snabba tryck blir två punkter.
  const klickbar = onKlick !== undefined
  useEffect(() => {
    behallare.current?.classList.toggle('karta-ritar', klickbar)
    osm.current?.ritar(klickbar)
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
        <div ref={behallare} className="ritkarta absolute inset-0" />
      </div>
      {visarOsm && lagerVidZoom(lager, zoom).size < lager.size && (
        <p className="text-sm text-muted-foreground">
          {led || zoom >= ZOOM_RUTOR ? 'Zooma in för att se alla platser du har valt.' : 'Sök en led, eller zooma in för att se leder och platser.'}
        </p>
      )}
      {lagerfel && visarOsm && (
        <p className="text-sm font-semibold text-accent-strong" role="status">
          Några leder och platser gick inte att hämta. Flytta kartan för att försöka igen.
        </p>
      )}
      {kartfel && (
        <p className="text-sm font-semibold text-accent-strong" role="status">
          Kartbilden går inte att hämta just nu. Linjerna finns kvar, och kartan syns igen när den går att hämta.
        </p>
      )}
    </div>
  )
}
