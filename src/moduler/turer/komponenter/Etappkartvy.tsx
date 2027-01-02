import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Layers } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { visaAnslutningar } from '@/moduler/turer/komponenter/anslutningsmarken'
import { visaVagar } from '@/moduler/turer/komponenter/vaglager'
import { visaKartnamn } from '@/moduler/turer/komponenter/kartnamn'
import { visaTerrang } from '@/moduler/turer/komponenter/terranglager'
import { bredvid, dagmarken, SAMMA_STALLE_KM, mercator, namnsidor, perioder } from '@/moduler/turer/logik/etappvy'
import { avstandKm, forvaldKalla, kartkallor, omrade, type Dagslinje, type Punkt } from '@/moduler/turer/logik/karta'
import { ikonDom } from '@/components/ikoner/ikonDom'
import { LAGERIKONER } from '@/moduler/turer/komponenter/lagerikoner'
import { cn } from '@/lib/utils'
import type { Friyta, Kartstyrning } from '@/moduler/turer/komponenter/karta2d'

const OSM = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
const COPERNICUS = 'Höjder <a href="/kallor">Copernicus</a>'

/** Så lång tid tar det att rita upp leden, flyga till en dag och rita dagen, i ms. */
const OPPNA_MS = 2300
const FLYG_MS = 850
const DAG_MS = 700
/** Så nära en linje räknas ett tryck som ett tryck på dagen, i px. */
const TRAFF_PX = 22
/** Så långt drar man med fingret för att byta dag, i px. */
const SVEP_PX = 50
/** Närmare än så finns inget mer att se i terrängkartan. */
const NARMAST_ZOOM = 15
/** Så mycket får zoomen skilja sig från utsnittet innan kartan räknas som inzoomad. */
const ZOOM_MARGINAL = 0.15
/** Så långt bredvid den valda dagen ritas nästa dag där de går på samma led, i px. */
const BREDVID_PX = 11
/** Så länge efter att sidan har rullat räknas scrollhjulet fortfarande till sidan, i ms. */
const RULLAR_MS = 200

const latlng = ([lng, lat]: Punkt): L.LatLngTuple => [lat, lng]
const xy = ({ x, y }: L.Point) => ({ x, y })
const mjuk = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
/** Samma kurva som Leaflets egen zoom, cubic-bezier(0, 0, 0.25, 1). */
function zoomkurva(x: number): number {
  let [a, b] = [0, 1]
  for (let i = 0; i < 20; i++) {
    const s = (a + b) / 2
    if (0.75 * s * s * (1 - s) + s ** 3 < x) a = s
    else b = s
  }
  return 3 * a * a * (1 - a) + a ** 3
}

/** Linjernas punkter i web mercator, två tal per punkt. De räknas en gång, så att kartan kan ritas om i varje bild. */
const raknade = new WeakMap<readonly Punkt[], Float64Array>()
function merc(linje: readonly Punkt[]): Float64Array {
  const finns = raknade.get(linje)
  if (finns) return finns
  const ny = new Float64Array(linje.length * 2)
  linje.forEach((p, i) => {
    const { x, y } = mercator(p)
    ny[i * 2] = x
    ny[i * 2 + 1] = y
  })
  raknade.set(linje, ny)
  return ny
}

/** Leaflet ger markörerna fokus men inget tryck från tangentbordet. */
function medTangenter(el: HTMLElement, m: L.Marker) {
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    m.fire('click')
  })
}

const arLugn = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

interface Bild {
  linjer: readonly Dagslinje[]
  vald: number | null
  prick: Punkt | null
  forhand: (Forhand & { sida: number[] }) | null
  /** Hur mycket av leden och av den valda dagen som är ritad, 0 till 1. */
  ritat: number
  dag: number
}

/** Ett byte av stuga som visas innan det sparas: dagen och nästa dag som de blir. */
interface Forhand {
  id: string
  dag: readonly Punkt[]
  nasta: readonly Punkt[] | null
  nastaDag: number | null
  /** Ingen led går dit, så dagen visas som en streckad linje fågelvägen. */
  rak: boolean
}

/** Kartan över hela skärmen (Visa i 2D). Knapparna och panelen ligger då utanför, och kartan styrs genom onKarta. */
export interface Helskarm {
  detaljerad: boolean
  friyta: () => Friyta
  onKarta: (styrning: Kartstyrning | null) => void
  /** Ett tryck på siffran där en dag slutar, eller på starten. */
  onMarke: (punkt: Punkt) => void
}

/**
 * Kartan i etappvyn. Leden ritas upp när den öppnas, varje dag har en siffra där den slutar, och ett tryck på en dag
 * flyttar kartan dit och ritar dagen i hjortron. Terrängkartan visas från början, och den detaljerade går att välja.
 * Med ett finger rullar man sidan eller sveper till nästa dag, och med två zoomar man. Scrollhjulet zoomar, utom i
 * översikten. Laddas bara när den visas.
 */
export function Etappkartvy({
  linjer,
  vald,
  onVald,
  prick = null,
  namn,
  start,
  forslag = null,
  forhand = null,
  onForslag,
  liten = false,
  andar = null,
  avLeden = false,
  on3D = null,
  med3D = false,
  hel = null,
  className,
}: {
  linjer: readonly Dagslinje[]
  /** Dagen som är vald, eller null för hela turen. */
  vald: number | null
  onVald: (dag: number | null) => void
  /** Punkten man pekar på i höjdkurvan. */
  prick?: Punkt | null
  /** Platsen där dagen slutar. */
  namn: (dag: number) => string | null
  /** Platsen där turen börjar. */
  start: string | null
  /** Stugorna man kan byta till, medan man byter. null annars. */
  forslag?: readonly { id: string; ort: string; punkt: Punkt }[] | null
  forhand?: Forhand | null
  onForslag?: (id: string) => void
  /** I översikten: utan knappar, och ett tryck på en dag leder till etappsidan. */
  liten?: boolean
  /** Hela leden innan turen finns (Ny tur): ändarna i stället för dagarnas siffror, inget att trycka på och ingen rörelse. */
  andar?: readonly { punkt: Punkt; text: string | null }[] | null
  /** Linjerna är ledens etapper och inte en turs dagar, så texterna säger leden och etapp. Ritas utan rörelse. */
  avLeden?: boolean
  /** Öppnar kartan över hela skärmen, i 2D och där det finns i 3D. */
  on3D?: ((vy: '3d' | '2d') => void) | null
  med3D?: boolean
  hel?: Helskarm | null
  className?: string
}) {
  const behallare = useRef<HTMLDivElement>(null)
  const duk = useRef<HTMLCanvasElement | null>(null)
  const karta = useRef<L.Map | null>(null)
  const markor = useRef<{ dag: number; dagar: number[]; el: HTMLElement; punkt: Punkt }[]>([])
  const stugor = useRef<{ id: string; el: HTMLElement; punkt: Punkt }[]>([])
  const bild = useRef<Bild>({ linjer, vald: null, prick: null, forhand: null, ritat: 0, dag: 1 })
  /** En pågående zoom i Leaflet: vyn den går till och hur långt den har kommit. */
  const zoomar = useRef<{ mitt: L.LatLng; zoom: number; t: number } | null>(null)
  const kor = useRef(0)
  const [valdDetaljerad, setDetaljerad] = useState(false)
  const detaljerad = hel ? hel.detaljerad : valdDetaljerad
  /** Har man själv zoomat medan Följ leden går ligger kartan kvar när dagen byts. */
  const styrning = useRef<Kartstyrning | null>(null)
  // Har man zoomat in i utsnittet går kartan att dra med ett finger, och Hela turen går tillbaka.
  const [inzoomad, setInzoomad] = useState(false)
  const grundzoom = useRef(0)
  const [fel, setFel] = useState(false)
  const [kalla] = useState(() => forvaldKalla(kartkallor(import.meta.env.VITE_THUNDERFOREST_KEY), linjer.map((l) => l.linje)))

  /** Var web mercator ligger i rutan, också mitt i en zoom: en punkt syns i x * skala + vanster och y * skala + topp. */
  function laget(k: L.Map): { skala: number; vanster: number; topp: number } {
    const varld = (zoom: number) => 256 * 2 ** zoom
    const hornet = k.getPixelOrigin().add(k.containerPointToLayerPoint([0, 0]))
    const nu = { skala: varld(k.getZoom()), vanster: -hornet.x, topp: -hornet.y }
    const z = zoomar.current
    if (!z) return nu
    const sen = k.getSize().divideBy(2).subtract(k.project(z.mitt, z.zoom))
    const mot = (a: number, b: number) => a + (b - a) * z.t
    return { skala: mot(nu.skala, varld(z.zoom)), vanster: mot(nu.vanster, sen.x), topp: mot(nu.topp, sen.y) }
  }

  function rita() {
    const k = karta.current
    const c = duk.current
    const g = c?.getContext('2d')
    if (!k || !c || !g) return
    const { x: b, y: h } = k.getSize()
    const tathet = Math.min(window.devicePixelRatio || 1, 2)
    if (c.width !== Math.round(b * tathet) || c.height !== Math.round(h * tathet)) {
      c.width = Math.round(b * tathet)
      c.height = Math.round(h * tathet)
    }
    c.style.width = `${b}px`
    c.style.height = `${h}px`
    // Duken ligger i kartans lager, under siffrorna, men täcker alltid hela rutan.
    L.DomUtil.setPosition(c, k.containerPointToLayerPoint([0, 0]))
    g.setTransform(tathet, 0, 0, tathet, 0, 0)
    g.clearRect(0, 0, b, h)
    g.lineJoin = g.lineCap = 'round'
    const stil = getComputedStyle(c)
    const [led, kant, dagfarg, bla, nastafarg] = ['--color-etapp-led', '--color-etapp-kant', '--color-hjortron', '--color-etapp-prick', '--color-primary'].map((n) => stil.getPropertyValue(n))
    const { linjer, vald, prick, forhand, ritat, dag } = bild.current
    const antal = linjer.reduce((s, l) => s + l.linje.length, 0)
    const { skala, vanster, topp } = laget(k)
    const plats = (p: Punkt) => {
      const m = mercator(p)
      return { x: m.x * skala + vanster, y: m.y * skala + topp }
    }
    const drag = (linje: readonly Punkt[], andel: number, bredd: number, farg: string, styrka = 1, streck: number[] = []) => {
      const slut = andel * (linje.length - 1)
      if (slut <= 0) return
      g.beginPath()
      const m = merc(linje)
      const hela = Math.floor(slut)
      let [fx, fy] = [0, 0]
      for (let i = 0; i <= hela; i++) {
        const [x, y] = [m[i * 2] * skala + vanster, m[i * 2 + 1] * skala + topp]
        if (i === 0) g.moveTo(x, y)
        // Punkter som ligger tätare än en pixel syns inte, och en lång led har tusentals.
        else if (i < hela && Math.abs(x - fx) + Math.abs(y - fy) < 1.2) continue
        else g.lineTo(x, y)
        fx = x
        fy = y
      }
      if (slut > hela) {
        const [p, q] = [plats(linje[hela]), plats(linje[hela + 1])]
        g.lineTo(p.x + (q.x - p.x) * (slut - hela), p.y + (q.y - p.y) * (slut - hela))
      }
      g.setLineDash(streck)
      g.lineWidth = bredd
      g.strokeStyle = farg
      g.globalAlpha = styrka
      g.stroke()
      g.globalAlpha = 1
      g.setLineDash([])
    }
    /** Nästa dag som en egen linje: bredvid den valda dagen där de går på samma led. */
    const dragBredvid = (linje: readonly Punkt[], sida: readonly number[], andel: number, lager: readonly (readonly [bredd: number, farg: string])[]) => {
      const punkter: { x: number; y: number; s: number }[] = []
      for (let i = 0; i <= Math.floor(andel * (linje.length - 1)); i++) {
        const p = plats(linje[i])
        const forra = punkter.at(-1)
        // Glesare punkter ger en jämn linje i stället för en som hackar i varje krök.
        if (forra && i < linje.length - 1 && Math.hypot(p.x - forra.x, p.y - forra.y) < 5) continue
        punkter.push({ x: p.x, y: p.y, s: sida[i] })
      }
      if (punkter.length < 2) return
      g.beginPath()
      punkter.forEach(({ x, y, s }, i) => {
        const [a, b] = [punkter[Math.max(0, i - 2)], punkter[Math.min(punkter.length - 1, i + 2)]]
        const langd = Math.hypot(b.x - a.x, b.y - a.y) || 1
        const [px, py] = [x - ((b.y - a.y) / langd) * s * BREDVID_PX, y + ((b.x - a.x) / langd) * s * BREDVID_PX]
        if (i === 0) g.moveTo(px, py)
        else g.lineTo(px, py)
      })
      for (const [bredd, farg] of lager) {
        g.lineWidth = bredd
        g.strokeStyle = farg
        g.stroke()
      }
    }
    const allt = (bredd: number, farg: string, styrka: number, streck?: number[]) => {
      let fore = 0
      for (const { linje } of linjer) {
        drag(linje, Math.min(1, Math.max(0, (ritat * antal - fore) / linje.length)), bredd, farg, styrka, streck)
        fore += linje.length
      }
    }
    allt(9, kant, forhand ? 0.5 : 0.85)
    allt(4.5, led, vald === null ? 1 : forhand ? 0.35 : 0.55, [10, 8])
    const valdLinje = linjer.find((l) => l.dag.dag === vald)
    if (forhand) {
      if (forhand.nasta) {
        dragBredvid(forhand.nasta, forhand.sida, dag, [
          [10, kant],
          [5, nastafarg],
        ])
      }
      if (!forhand.rak) drag(forhand.dag, 1, 13, kant)
      drag(forhand.dag, dag, forhand.rak ? 5 : 8, dagfarg, 1, forhand.rak ? [10, 10] : [])
    } else if (valdLinje) {
      drag(valdLinje.linje, 1, 13, kant)
      drag(valdLinje.linje, dag, 8, dagfarg)
    }
    if (prick) {
      const p = plats(prick)
      for (const [r, f] of [
        [12, kant],
        [9, bla],
        [4, dagfarg],
      ] as const) {
        g.beginPath()
        g.arc(p.x, p.y, r, 0, 7)
        g.fillStyle = f
        g.fill()
      }
    }
    let fore = 0
    const slutAndel = new Map<number, number>()
    for (const l of linjer) {
      fore += l.linje.length
      slutAndel.set(l.dag.dag, (fore - 1) / antal)
    }
    const valdIndex = linjer.findIndex((l) => l.dag.dag === vald)
    const forraDag = valdIndex > 0 ? linjer[valdIndex - 1].dag.dag : 0
    for (const { dag, dagar, el } of markor.current) {
      el.classList.toggle('inne', ritat >= (dag === 0 ? 0 : (slutAndel.get(dag) ?? 0)) - 0.001)
      const arVald = dag !== 0 && vald !== null && dagar.includes(vald)
      el.classList.toggle('vald', arVald)
      el.classList.toggle('dov', valdLinje !== undefined && (!arVald || !!forhand) && !dagar.includes(forraDag) && !(forhand?.nastaDag && dagar.includes(forhand.nastaDag)))
    }
    const nastaMarke = forhand?.nastaDag && markor.current.find((m) => m.dagar.includes(forhand.nastaDag!))
    for (const { id, el, punkt } of stugor.current) {
      // Där nästa dag slutar syns dagens siffra i stället för stugan.
      el.classList.toggle('gomd', !!nastaMarke && id !== forhand?.id && avstandKm(nastaMarke.punkt, punkt) < 1)
      el.classList.toggle('vald', id === forhand?.id)
      el.classList.toggle('dov', !!forhand && id !== forhand.id)
    }
  }

  /** Lägger platsnamnen på den sida av siffrorna där de får plats. */
  function placeraNamn() {
    const k = karta.current
    if (!k) return
    const px = (p: Punkt) => k.latLngToContainerPoint(latlng(p))
    const alla = [...markor.current, ...stugor.current]
    const namnen = alla.map(({ el }) => el.querySelector('b'))
    const { x: b } = k.getSize()
    const sidor = namnsidor(
      [
        // Slutar en dag vid en stuga man kan byta till står namnet bara en gång.
        ...alla.map(({ punkt }, i) => ({ ...xy(px(punkt)), bredd: i < markor.current.length && stugor.current.some((s) => avstandKm(s.punkt, punkt) < 1) ? 0 : (namnen[i]?.offsetWidth ?? 0) })),
        // Knapparna uppe till höger är också upptagna.
        ...(hel ? [] : liten ? [25, 60] : on3D ? [25, 60, 95, 130, 180, ...(med3D ? [232] : [])] : [25, 60, 95, 130]).map((y) => ({ x: b - 34, y, bredd: 0 })),
      ],
      bild.current.linjer.flatMap((l) => l.linje.map(px)),
      b,
    )
    namnen.forEach((b, i) => {
      if (b) b.className = sidor[i] ?? 'dold'
    })
  }

  /** Kör en animation, och avbryter den som pågår. */
  function animera(ms: number, steg: (t: number) => void, vanta = 0) {
    const nr = ++kor.current
    const t0 = performance.now() + vanta
    const ruta = (nu: number) => {
      if (nr !== kor.current || !karta.current) return
      const t = arLugn() ? 1 : Math.min(1, Math.max(0, (nu - t0) / ms))
      steg(t)
      rita()
      if (t < 1) requestAnimationFrame(ruta)
    }
    requestAnimationFrame(ruta)
  }

  function ram(dag: number | null): L.LatLngBoundsExpression | null {
    const egen = bild.current.linjer.find((l) => l.dag.dag === dag)
    if (forhand) return omrade([forhand.dag, forhand.nasta ?? []])
    if (forslag && egen) return omrade([egen.linje, forslag.map((f) => f.punkt)])
    return omrade(egen ? [egen.linje] : bild.current.linjer.map((l) => l.linje))
  }

  /** Luften runt leden, så att siffror och platsnamn får plats. Panelen täcker de nedersta pixlarna i mobil. */
  function luft(k: L.Map, dag: number | null): L.FitBoundsOptions {
    const { x: b, y: h } = k.getSize()
    if (hel) {
      const { vanster, topp, hoger, nere } = hel.friyta()
      const [sida, hojd] = [Math.min((hoger - vanster) * 0.14, 90), Math.min((nere - topp) * 0.12, 60)]
      return { paddingTopLeft: [vanster + sida, topp + hojd], paddingBottomRight: [b - hoger + sida, h - nere + hojd], maxZoom: dag === null ? 11 : 12.5 }
    }
    if (liten) return { paddingTopLeft: [Math.min(b * 0.24, 84), 36], paddingBottomRight: [Math.min(b * 0.24, 84), 44], maxZoom: 11 }
    const bred = b > 500
    const sida = Math.min(b * 0.28, bred ? 90 : dag === null ? 70 : 62)
    return { paddingTopLeft: [sida, bred ? 56 : dag === null ? 40 : 72], paddingBottomRight: [sida, bred ? 56 : 64], maxZoom: dag === null ? 11 : 12.5 }
  }

  /** Zoomen och rutan på kartan när ett område visas med luften runt om. */
  function vy(k: L.Map, omr: L.LatLngBoundsExpression, dag: number | null): { zoom: number; ruta: L.LatLngBounds } {
    const { paddingTopLeft, paddingBottomRight, maxZoom = Infinity } = luft(k, dag)
    const [uppe, nere] = [L.point(paddingTopLeft as L.PointTuple), L.point(paddingBottomRight as L.PointTuple)]
    const b = L.latLngBounds(omr as L.LatLngBoundsLiteral)
    const zoom = Math.min(maxZoom, k.getBoundsZoom(b, false, uppe.add(nere)))
    const mitt = k.project(b.getSouthWest(), zoom).add(k.project(b.getNorthEast(), zoom)).divideBy(2).add(nere.subtract(uppe).divideBy(2))
    const halv = k.getSize().divideBy(2)
    return { zoom, ruta: L.latLngBounds(k.unproject(mitt.subtract(halv), zoom), k.unproject(mitt.add(halv), zoom)) }
  }

  /** Utzoomningen och draget stannar vid utsnittet med hela turen, eller vid det som visas om det är större. */
  function begransa(k: L.Map, dag: number | null) {
    // Över hela skärmen går man runt fritt.
    if (hel) return
    // Leaflet räknar in den förra gränsen i getBoundsZoom.
    k.options.minZoom = 0
    k.options.maxBounds = undefined
    const [hela, nu] = [omrade(bild.current.linjer.map((l) => l.linje)), ram(dag)]
    if (!hela || !nu) return
    const [a, b] = [vy(k, hela, null), vy(k, nu, dag)]
    k.options.minZoom = Math.min(a.zoom, b.zoom)
    k.options.maxBounds = a.ruta.extend(b.ruta)
    grundzoom.current = b.zoom
  }

  const valj = useEffectEvent((dag: number | null) => onVald(dag))
  const valjStuga = useEffectEvent((id: string) => onForslag?.(id))
  const foreslar = useEffectEvent(() => forslag !== null)
  const arLiten = useEffectEvent(() => liten)
  const arHel = useEffectEvent(() => hel !== null)
  const lamnaUt = useEffectEvent((s: Kartstyrning | null) => {
    styrning.current = s
    hel?.onKarta(s)
  })
  const visaDag = useEffectEvent((dag: number | null) => {
    const r = ram(dag)
    if (karta.current && r) flygTill(karta.current, r, dag)
  })
  const valjMarke = useEffectEvent((punkt: Punkt) => hel?.onMarke(punkt))
  const arLeden = useEffectEvent(() => andar !== null)
  const stilla = useEffectEvent(() => andar !== null || avLeden)
  const bladdra = useEffectEvent((steg: 1 | -1) => {
    // Ett svep mitt i ett byte av stuga skulle stänga det.
    if (forslag) return
    const i = linjer.findIndex((l) => l.dag.dag === vald)
    const nasta = i >= 0 ? linjer[i + steg] : undefined
    if (nasta) onVald(nasta.dag.dag)
  })
  const ritaOm = useEffectEvent(rita)
  const placeraOm = useEffectEvent(placeraNamn)
  const foljStorlek = useEffectEvent((k: L.Map) => {
    k.invalidateSize({ animate: false })
    const r = ram(bild.current.vald)
    begransa(k, bild.current.vald)
    if (r) k.fitBounds(r, { ...luft(k, bild.current.vald), animate: false })
    rita()
  })
  function flygTill(k: L.Map, r: L.LatLngBoundsExpression, dag: number | null) {
    if (arLugn()) k.fitBounds(r, { ...luft(k, dag), animate: false })
    else k.flyToBounds(r, { ...luft(k, dag), duration: FLYG_MS / 1000, easeLinearity: 0.35 })
  }
  const oppna = useEffectEvent((k: L.Map) => {
    const r = ram(vald)
    begransa(k, vald)
    if (r) k.fitBounds(r, { ...luft(k, vald), animate: false })
    // Efter ett drag eller en zoom ligger kartan kvar inom gränsen.
    if (k.options.maxBounds) k.setMaxBounds(k.options.maxBounds)
    bild.current = { ...bild.current, vald, ritat: vald === null && !andar && !avLeden ? 0 : 1, dag: 0 }
    rita()
  })
  /** Leden ritas från start till mål första gången kartan syns, i takt med höjdkurvan. */
  const ritaFram = useEffectEvent(() =>
    animera(bild.current.vald === null ? OPPNA_MS : DAG_MS, (t) => {
      if (bild.current.vald === null) bild.current.ritat = mjuk(t)
      else bild.current.dag = mjuk(t)
    }, 200),
  )

  // Kartan skapas en gång.
  useEffect(() => {
    const el = behallare.current
    if (!el) return
    const finger = window.matchMedia('(pointer: coarse)').matches
    const k = L.map(el, {
      center: [65.5, 15.5],
      zoom: 5,
      zoomSnap: 0.05,
      zoomDelta: 1,
      // Ett hack på scrollhjulet zoomar ungefär ett halvt steg.
      wheelPxPerZoomLevel: 160,
      maxZoom: NARMAST_ZOOM,
      minZoom: arHel() ? 6 : undefined,
      maxBoundsViscosity: 1,
      dragging: !finger || arHel(),
      keyboard: false,
      zoomControl: false,
      attributionControl: false,
      fadeAnimation: !arLugn(),
      zoomAnimation: !arLugn(),
      markerZoomAnimation: !arLugn(),
    })
    L.control.attribution({ position: 'bottomright', prefix: false }).addTo(k)
    if (!arHel()) L.control.zoom({ position: 'topright', zoomInTitle: 'Zooma in', zoomOutTitle: 'Zooma ut' }).addTo(k)
    const lager = k.createPane('etapper')
    lager.style.zIndex = '450'
    lager.style.pointerEvents = 'none'
    const c = document.createElement('canvas')
    c.setAttribute('aria-hidden', 'true')
    lager.append(c)
    duk.current = c
    karta.current = k
    oppna(k)
    const syns = new IntersectionObserver(
      ([post]) => {
        if (!post.isIntersecting) return
        syns.disconnect()
        // Har man hunnit välja en dag ritas den redan.
        if (kor.current === 0 && !stilla()) ritaFram()
      },
      { threshold: 0.35 },
    )
    syns.observe(el)

    // Leaflet skickar move också för varje steg i en zoom.
    k.on('move viewreset resize', () => ritaOm())
    k.on('moveend', () => placeraOm())
    k.on('zoomanim', (e: L.ZoomAnimEvent) => {
      const z = { mitt: e.center, zoom: e.zoom, t: 0 }
      zoomar.current = z
      const t0 = performance.now()
      const ruta = (nu: number) => {
        if (zoomar.current !== z) return
        z.t = zoomkurva(Math.min(1, Math.max(0, (nu - t0) / 250)))
        ritaOm()
        requestAnimationFrame(ruta)
      }
      requestAnimationFrame(ruta)
    })
    const foljZoom = () => {
      if (arHel()) return
      const inne = k.getZoom() > grundzoom.current + ZOOM_MARGINAL
      setInzoomad(inne)
      el.classList.toggle('inzoomad', inne)
      // I utsnittet rullar ett finger sidan och byter dag. Inzoomad drar det kartan.
      if (finger) k.dragging[inne ? 'enable' : 'disable']()
    }
    k.on('zoomend', () => {
      zoomar.current = null
      ritaOm()
      foljZoom()
    })

    /** Dagen vars linje ligger närmast ett tryck, om den ligger nära nog. */
    const narmast = (p: L.Point): number | null => {
      if (arLeden()) return null
      let bast: number | null = null
      let kort = TRAFF_PX
      const { skala, vanster, topp } = laget(k)
      for (const l of bild.current.linjer) {
        const m = merc(l.linje)
        for (let i = 0; i < m.length; i += 2) {
          const d = Math.hypot(m[i] * skala + vanster - p.x, m[i + 1] * skala + topp - p.y)
          if (d < kort) {
            kort = d
            bast = l.dag.dag
          }
        }
      }
      return bast
    }
    k.on('click', (e: L.LeafletMouseEvent) => {
      if (arHel()) return
      const dag = foreslar() ? null : narmast(e.containerPoint)
      if (dag !== null) valj(dag)
    })
    k.on('mousemove', (e: L.LeafletMouseEvent) => el.classList.toggle('over-led', narmast(e.containerPoint) !== null))

    // Scrollhjulet zoomar kartan. Sidan rullar vidare när kartan glider in under pekaren, och när man scrollar ut och
    // redan ser hela turen, så att man inte fastnar. I översikten zoomar bara Ctrl eller ett nyp på styrplattan.
    let rullade = -Infinity
    const sidanRullar = () => {
      rullade = performance.now()
    }
    const hjul = (e: WheelEvent) => {
      if (e.ctrlKey) return
      const heltUte = e.deltaY > 0 && k.getZoom() <= k.getMinZoom() + 0.01
      if (arLiten() || heltUte || performance.now() - rullade < RULLAR_MS) e.stopPropagation()
    }
    window.addEventListener('scroll', sidanRullar, { passive: true })
    el.addEventListener('wheel', hjul, { capture: true, passive: true })

    // Ett svep åt sidan med ett finger byter dag.
    let fran: { x: number; y: number } | null = null
    const ner = (e: TouchEvent) => {
      fran = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null
    }
    const upp = (e: TouchEvent) => {
      if (!fran || bild.current.vald === null || k.dragging.enabled()) return
      const [dx, dy] = [e.changedTouches[0].clientX - fran.x, e.changedTouches[0].clientY - fran.y]
      fran = null
      if (Math.abs(dx) > SVEP_PX && Math.abs(dx) > Math.abs(dy) * 1.5) bladdra(dx < 0 ? 1 : -1)
    }
    el.addEventListener('touchstart', ner, { passive: true })
    el.addEventListener('touchend', upp, { passive: true })

    if (arHel()) {
      el.classList.add('hel')
      lamnaUt({
        karta: k,
        prick(p) {
          bild.current.prick = p
          ritaOm()
        },
        visa: (dag) => visaDag(dag),
        narmast,
        ligger: false,
      })
    }

    let bredd = el.clientWidth
    const storlek = new ResizeObserver(() => {
      if (el.clientWidth === bredd) return
      bredd = el.clientWidth
      foljStorlek(k)
    })
    storlek.observe(el)
    // Linjerna följer med när läget byts mellan ljust och mörkt.
    const tema = new MutationObserver(() => ritaOm())
    tema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] })
    return () => {
      if (styrning.current) lamnaUt(null)
      zoomar.current = null
      storlek.disconnect()
      syns.disconnect()
      tema.disconnect()
      window.removeEventListener('scroll', sidanRullar)
      el.removeEventListener('wheel', hjul, { capture: true })
      el.removeEventListener('touchstart', ner)
      el.removeEventListener('touchend', upp)
      k.stop()
      k.remove()
      karta.current = null
      duk.current = null
    }
  }, [])

  // Kartbilden.
  useEffect(() => {
    const k = karta.current
    if (!k) return
    setFel(false)
    const medOsm = linjer.some((l) => l.efterLed)
    // Terrängkartans sjöar är också från OpenStreetMap, så källan står där även när ingen dag följer en led.
    const osm = detaljerad ? (medOsm && !kalla.attribution.includes('openstreetmap.org') ? `Leden ${OSM}` : null) : `${medOsm ? 'Leden, vägarna och sjöarna' : 'Vägarna och sjöarna'} ${OSM}`
    const text = [osm, detaljerad ? kalla.attribution : COPERNICUS].filter((t) => t !== null)
    for (const t of text) k.attributionControl.addAttribution(t)
    let bort: () => void
    if (detaljerad) {
      let laddade = 0
      let missade = 0
      const lager = L.tileLayer(kalla.url, { maxZoom: kalla.maxZoom, referrerPolicy: 'origin' })
      lager.on('tileload', () => laddade++)
      lager.on('tileerror', () => {
        if (++missade >= 4 && laddade === 0) setFel(true)
      })
      lager.addTo(k)
      bort = () => lager.remove()
    } else {
      const [terrang, namn] = [visaTerrang(k, () => setFel(true)), visaKartnamn(k, () => ({ punkter: linjer.flatMap((l) => l.linje), marken: [...markor.current, ...stugor.current].map((m) => m.punkt) }))]
      const vagar = visaVagar(k)
      bort = () => {
        vagar()
        terrang()
        namn()
      }
    }
    return () => {
      bort()
      for (const t of text) k.attributionControl?.removeAttribution(t)
    }
  }, [detaljerad, kalla, linjer])

  // Siffrorna där dagarna slutar, och ringen där turen börjar.
  useEffect(() => {
    const k = karta.current
    if (!k || linjer.length === 0) return
    bild.current.linjer = linjer
    const lista = andar ? andar.map((a) => ({ dag: 0, dagar: [0], ...a })) : dagmarken(linjer, start, namn)
    const grupp = L.layerGroup().addTo(k)
    const ord = avLeden ? 'etapp' : 'dag'
    // Börjar och slutar turen på samma ställe ligger starten under siffran, och då frågar siffran vad man menar.
    const malet = andar || liten ? undefined : lista.find((m) => m.dag > 0 && avstandKm(m.punkt, lista[0].punkt) < SAMMA_STALLE_KM)
    const [forsta, sista] = [linjer[0].dag.dag, linjer[linjer.length - 1].dag.dag]
    /** Valen där turen börjar och slutar: "Start · dag 1" och "Mål · dag 4", och dagar som slutar här på vägen. */
    const fraga = (dagar: readonly number[]) => {
      const ruta = document.createElement('div')
      ruta.setAttribute('role', 'group')
      ruta.setAttribute('aria-label', avLeden ? 'Leden börjar och slutar här' : 'Turen börjar och slutar här')
      const val = [{ dag: forsta, text: `Start · ${ord} ${forsta}` }, ...dagar.filter((d) => d !== forsta).map((d) => ({ dag: d, text: d === sista ? `Mål · ${ord} ${d}` : `${avLeden ? 'Etapp' : 'Dag'} ${d} slutar här` }))]
      for (const v of val) {
        const knapp = document.createElement('button')
        knapp.type = 'button'
        knapp.textContent = v.text
        knapp.addEventListener('click', () => {
          k.closePopup()
          valj(v.dag)
        })
        ruta.append(knapp)
      }
      // Esc stänger bara valen, och fokus går tillbaka till siffran.
      ruta.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return
        e.stopPropagation()
        k.closePopup()
        markor.current.find((m) => m.dagar === dagar)?.el.focus()
      })
      return ruta
    }
    markor.current = lista.map(({ dag, dagar, punkt, text }) => {
      const delar = !hel && malet !== undefined && dagar === malet.dagar && dagar.some((d) => d !== forsta)
      const siffra = document.createElement('i')
      if (dag > 0) siffra.textContent = perioder(dagar)
      const innehall = document.createElement('div')
      innehall.append(siffra)
      if (text) {
        const b = document.createElement('b')
        b.textContent = text
        innehall.append(b)
      }
      const m = L.marker(latlng(punkt), {
        icon: L.divIcon({ className: cn('etappmarke', dag === 0 && 'start', dagar.length > 1 && 'flera'), html: innehall, iconSize: [44, 44] }),
        keyboard: !andar && !(malet && dag === 0),
        interactive: !andar && !(malet && dag === 0),
        riseOnHover: true,
        zIndexOffset: dag === 0 ? -500 : dag * 10,
      })
        .on('click', () => {
          if (hel) return valjMarke(punkt)
          if (delar) {
            const ruta = L.popup({ className: 'etappval', closeButton: false, autoPan: false }).setLatLng(latlng(punkt)).setContent(fraga(dagar))
            k.openPopup(ruta)
            // Ovanför siffran, eller under den när den ligger högt upp, och aldrig utanför kartan eller på knapparna.
            const el = ruta.getElement()!
            const [{ x, y }, bredd, hojd] = [k.latLngToContainerPoint(latlng(punkt)), el.offsetWidth, el.offsetHeight]
            const mitt = Math.min(Math.max(x, 12 + bredd / 2), k.getSize().x - 64 - bredd / 2)
            ruta.options.offset = [mitt - x, y - hojd > 24 ? -4 : hojd + 36]
            ruta.update()
            el.querySelector('button')?.focus({ preventScroll: true })
            return
          }
          // Ett tryck till visar nästa dag på samma ställe.
          const nu = bild.current.vald === null ? -1 : dagar.indexOf(bild.current.vald)
          valj(dag === 0 ? linjer[0].dag.dag : dagar[(nu + 1) % dagar.length])
        })
        .addTo(grupp)
      const el = m.getElement()!
      medTangenter(el, m)
      if (delar) el.setAttribute('aria-haspopup', 'true')
      if (!andar) el.setAttribute('aria-label', delar ? `${avLeden ? 'Leden' : 'Turen'} börjar och slutar här${text ? `, i ${text}` : ''}. Välj ${ord} ${forsta} eller ${sista}` : dag === 0 ? `Start${text ? ` i ${text}` : ''}. Visa ${avLeden ? 'etapp' : 'dag'} ${linjer[0].dag.dag}` : `Visa ${avLeden ? 'etapp' : 'dag'} ${perioder(dagar)}${text ? `, till ${text}` : ''}`)
      return { dag, dagar, el, punkt }
    })
    placeraOm()
    ritaOm()
    return () => {
      grupp.remove()
      markor.current = []
    }
  }, [linjer, namn, start, andar, avLeden, liten, hel !== null])

  // Parkeringar, hållplatser och båtar nära turen. Medan man byter stuga, och i de små kartorna, visas de inte.
  const byter = forslag !== null
  useEffect(() => {
    const k = karta.current
    if (!k || liten || byter) return
    return visaAnslutningar(k, linjer.map((l) => l.linje), () => markor.current)
  }, [linjer, liten, byter])

  // Stugorna man kan byta till.
  useEffect(() => {
    const k = karta.current
    if (!k || !forslag) return
    const grupp = L.layerGroup().addTo(k)
    stugor.current = forslag.map(({ id, ort, punkt }) => {
      const siffra = document.createElement('i')
      siffra.append(ikonDom(LAGERIKONER.stugor, 18))
      const b = document.createElement('b')
      b.textContent = ort
      const innehall = document.createElement('div')
      innehall.append(siffra, b)
      const m = L.marker(latlng(punkt), { icon: L.divIcon({ className: 'etappmarke stuga inne', html: innehall, iconSize: [44, 44] }), keyboard: true, riseOnHover: true, zIndexOffset: 1000 })
        .on('click', () => valjStuga(id))
        .addTo(grupp)
      const el = m.getElement()!
      medTangenter(el, m)
      el.setAttribute('aria-label', `Visa vägen till ${ort}`)
      return { id, el, punkt }
    })
    placeraOm()
    ritaOm()
    return () => {
      grupp.remove()
      stugor.current = []
    }
  }, [forslag])

  // En ny dag eller stuga är vald, eller så har etapperna ändrats: kartan flyger dit och dagen ritas.
  const flyg = useEffectEvent(() => {
    const k = karta.current
    if (!k) return
    // Har hela turen fått en ny väg, till exempel åt andra hållet, ritas den upp från början.
    const ritaUpp = vald === null && bild.current.vald === null
    bild.current = { ...bild.current, vald, forhand: forhand && { ...forhand, sida: forhand.nasta ? bredvid(forhand.nasta, forhand.dag) : [] }, prick: null, ritat: ritaUpp ? 0 : 1, dag: 0 }
    const r = ram(vald)
    begransa(k, vald)
    if (r && !styrning.current?.ligger) flygTill(k, r, vald)
    if (ritaUpp) animera(OPPNA_MS, (t) => (bild.current.ritat = mjuk(t)))
    else animera(DAG_MS, (t) => (bild.current.dag = mjuk(t)), FLYG_MS * 0.55)
  })
  const mal = [vald, forslag?.map((f) => f.id).join(), forhand?.id, ...linjer.map((l) => `${l.linje.length} ${l.linje[0]}`)].join('|')
  const forraMal = useRef(mal)
  useEffect(() => {
    if (forraMal.current === mal) return
    forraMal.current = mal
    flyg()
  }, [mal])

  useEffect(() => {
    if (arHel()) return
    bild.current.prick = prick
    ritaOm()
  }, [prick])

  /** Från en inzoomad karta till hela turen igen. */
  function tillbaka() {
    const k = karta.current
    const r = ram(null)
    if (k && r) k.flyToBounds(r, { ...luft(k, null), duration: FLYG_MS / 1000, easeLinearity: 0.35, animate: !arLugn() })
  }
  const harTillbaka = vald !== null || inzoomad

  return (
    <div className={cn('relative isolate overflow-hidden bg-terrang-mark', liten && 'etappkarta-liten', className)}>
      <div role="region" aria-label={andar ? 'Karta över leden' : 'Karta över etapperna'} className="absolute inset-0">
        {/* Leaflet lägger egna klasser på rutan, så den har en fast className som React aldrig skriver om. */}
        <div ref={behallare} className="etappkarta absolute inset-0" />
      </div>
      {!hel && <Button
        type="button"
        variant="outline"
        onClick={() => (vald === null ? tillbaka() : onVald(null))}
        inert={!harTillbaka}
        className={cn('absolute top-3 left-3 z-[1000] border-transparent bg-card font-semibold shadow-soft transition-all duration-300 motion-reduce:transition-none', !harTillbaka && 'pointer-events-none -translate-y-3 opacity-0')}
      >
        {andar || avLeden ? 'Hela leden' : 'Hela turen'}
      </Button>}
      {!liten && !hel && (
          <IkonKnapp
            yta="paBild"
            etikett={detaljerad ? 'Visa terrängkartan' : 'Visa den detaljerade kartan'}
            title={detaljerad ? 'Terrängkartan' : 'Detaljerad karta'}
            className="absolute top-[6.75rem] right-2.5 z-[1000] rounded-knapp"
            onClick={() => setDetaljerad((d) => !d)}
          >
            <Layers className="size-5" aria-hidden />
          </IkonKnapp>
      )}
      {on3D && (
        <div className={cn('absolute right-2.5 z-[1000] grid gap-2', liten ? 'top-[6.75rem]' : 'top-[10rem]')}>
          {(med3D ? (['3d', '2d'] as const) : (['2d'] as const)).map((vy) => (
            <IkonKnapp key={vy} yta="paBild" etikett={`Visa i ${vy.toUpperCase()}`} title={vy === '2d' ? '2D i helskärm' : 'Visa i 3D'} className="rounded-knapp font-bold" onClick={() => on3D(vy)}>
              <span aria-hidden>{vy.toUpperCase()}</span>
            </IkonKnapp>
          ))}
        </div>
      )}
      {fel && (
        <p role="status" className={cn('absolute inset-x-3 z-[1000] rounded-knapp bg-card p-3 text-sm font-semibold text-accent-strong shadow-soft', hel ? 'top-28 mr-16 w-fit' : 'bottom-12')}>
          Kartbilden går inte att hämta just nu. {andar ? 'Leden syns ändå.' : 'Leden och dagarna fungerar ändå.'}
        </p>
      )}
    </div>
  )
}
