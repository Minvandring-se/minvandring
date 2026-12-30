// Kartan över etapperna: linjernas längd, kontroll av det som kommer från databasen och kartkällorna. Rena
// funktioner utan karta och databas.
import { MAX_KM, stannarKvar, type Etappdag } from '@/moduler/turer/logik/etapper'
import type { Hojdprofil } from '@/moduler/turer/logik/ledhojd'

/** En punkt som [longitud, latitud], samma ordning som GeoJSON och databasen. */
export type Punkt = [number, number]

/** Samma gränser som triggern skydda_etapplinje i databasen. */
export const MIN_PUNKTER = 2
export const MAX_PUNKTER = 1000

const JORDRADIE_KM = 6371.0088

function radianer(grader: number): number {
  return (grader * Math.PI) / 180
}

/** Avståndet längs jordytan mellan två punkter i km (haversine). */
export function avstandKm(a: Punkt, b: Punkt): number {
  const dLat = radianer(b[1] - a[1])
  const dLng = radianer(b[0] - a[0])
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radianer(a[1])) * Math.cos(radianer(b[1])) * Math.sin(dLng / 2) ** 2
  return 2 * JORDRADIE_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Linjens längd i km. */
export function linjeKm(linje: readonly Punkt[]): number {
  let km = 0
  for (let i = 1; i < linje.length; i++) km += avstandKm(linje[i - 1], linje[i])
  return km
}

/** Hur långt från linjens början varje punkt ligger, i km. */
export function kmLangs(linje: readonly Punkt[]): number[] {
  let km = 0
  return linje.map((p, i) => (km += i ? avstandKm(linje[i - 1], p) : 0))
}

/**
 * Linjens längd som etappens km: en decimal, som i formuläret. null när linjen är kortare än 0,1 km eller längre
 * än vad etappen rymmer.
 */
export function kmForLinje(linje: readonly Punkt[]): number | null {
  const km = Math.round(linjeKm(linje) * 10) / 10
  return km > 0 && km <= MAX_KM ? km : null
}

/**
 * Km att spara med en ritad linje: när dagen saknar sträcka, eller när sträckan är den som räknades ur den förra linjen.
 * undefined när någon har skrivit in en egen.
 */
export function kmMedLinje(linje: readonly Punkt[], km: number | null, forra: readonly Punkt[] | null): number | undefined {
  if (km !== null && !(forra && kmForLinje(forra) === km)) return undefined
  return kmForLinje(linje) ?? undefined
}

/**
 * De ritade dagarna intill som ska följa med när man har flyttat var en dag börjar eller slutar. Bara när dagarna satt
 * ihop i samma punkt förut, så att en rättad sovplats inte lämnar ett glapp i turen.
 */
export function foljandeLinjer(ritade: readonly Dagslinje[], dag: number, ny: readonly Punkt[]): { dag: number; linje: Punkt[] }[] {
  const gammal = ritade.find((l) => l.dag.dag === dag)?.linje
  if (!gammal) return []
  const samma = (a: Punkt, b: Punkt) => a[0] === b[0] && a[1] === b[1]
  const [start, slut] = [ny[0], ny[ny.length - 1]]
  return ritade.flatMap(({ dag: { dag: d }, linje }) => {
    if (d === dag - 1 && samma(linje[linje.length - 1], gammal[0]) && !samma(start, gammal[0])) return [{ dag: d, linje: [...linje.slice(0, -1), start] }]
    if (d === dag + 1 && samma(linje[0], gammal[gammal.length - 1]) && !samma(slut, gammal[gammal.length - 1])) return [{ dag: d, linje: [slut, ...linje.slice(1)] }]
    return []
  })
}

/** Fem decimaler räcker till ungefär en meter och håller raden liten. */
export function avrundaPunkt(lng: number, lat: number): Punkt {
  return [Math.round(lng * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5]
}

function arPunkt(p: unknown): p is Punkt {
  return (
    Array.isArray(p) &&
    p.length === 2 &&
    typeof p[0] === 'number' &&
    typeof p[1] === 'number' &&
    Number.isFinite(p[0]) &&
    Number.isFinite(p[1]) &&
    p[0] >= -180 &&
    p[0] <= 180 &&
    p[1] >= -90 &&
    p[1] <= 90
  )
}

/** Linjen från databasen, eller null om den saknas eller inte har rätt form. */
export function tolkaLinje(varde: unknown): Punkt[] | null {
  if (!Array.isArray(varde) || varde.length < MIN_PUNKTER || varde.length > MAX_PUNKTER) return null
  return varde.every(arPunkt) ? (varde as Punkt[]) : null
}

/** Antalet nyanser för dagarnas linjer (--color-kartdag-1 till -6 i src/index.css). Sedan börjar de om. */
export const DAGNYANSER = 6

/** CSS-klassen med dagens nyans: dag 1 och dag 7 får kartdag-1. */
export function dagklass(dag: number): string {
  return `kartdag-${((Math.max(1, dag) - 1) % DAGNYANSER) + 1}`
}

/**
 * Vad kartan ska visa när man börjar rita en dag: dagens linje om den finns, annars förra dagens slut, där dagen börjar.
 * null betyder att kartan stannar där den är.
 */
export function ritfokus(linjer: readonly Dagslinje[], dag: number): Punkt[] | null {
  const egen = linjer.find((l) => l.dag.dag === dag)
  if (egen) return egen.linje
  const forra = linjer.filter((l) => l.dag.dag < dag).at(-1)
  return forra ? [forra.linje[forra.linje.length - 1]] : null
}

/**
 * Punkterna man börjar med när man ritar en dag: dagens linje om den finns, annars förra dagens sovplats, så att dagen
 * börjar där förra slutade. Den första punkten går att ta bort som alla andra.
 */
export function startutkast(linjer: readonly Dagslinje[], dag: number): Punkt[] {
  const egen = linjer.find((l) => l.dag.dag === dag)
  if (egen) return [...egen.linje]
  const forra = linjer.filter((l) => l.dag.dag < dag).at(-1)
  return forra ? [forra.linje[forra.linje.length - 1]] : []
}

/**
 * Orten att zooma till när kartan inte har något att visa för dagen: dagens Från, annars turens startpunkt och sist
 * destinationen. null när inget är ifyllt.
 */
export function platsfraga(fran: string | null | undefined, startpunkt: string | null | undefined, destination: string | null | undefined): string | null {
  for (const t of [fran, startpunkt, destination]) {
    const v = t?.trim()
    if (v && v.length >= 2) return v
  }
  return null
}

/** Var på leden en dag ligger, för höjderna och texterna. Km räknas i kartdatans ordning, som i public/osm/hojd. */
export interface Dagslage {
  led: string
  /** Ledens hela längd i km. */
  langd: number
  fran: number
  till: number
  /** Hur långt från dagens början varje punkt i linjen ligger, i km. */
  km: number[]
  texter: { fran: string; till: string; text: string }[]
  /** Namngivna stugor, vindskydd och tältplatser på vägen, i den ordning man passerar dem. */
  passerar?: string[]
}

export interface Dagslinje {
  dag: Etappdag
  linje: Punkt[]
  /** Linjen är räknad ur kartlagret (OpenStreetMap) och inte ritad i turen. Då ska källan stå på kartan. */
  efterLed?: true
  lage?: Dagslage
  /** km: platsen finns inte på leden, så slutet är räknat ur kilometrarna. namn: platsen finns, men kilometrarna säger något annat. */
  gissad?: 'km' | 'namn'
  /** Dagen går längs lederna i nätet (lednat.ts) och har sin egen höjdkurva. */
  vag?: { profil: Hojdprofil | null; km: number[] }
  /** Man stannar kvar på samma ställe hela dagen. Linjen är bara stället. */
  vila?: true
}

/** Dagarna som har en ritad linje, i dagarnas ordning. */
export function dagslinjer(dagar: readonly Etappdag[]): Dagslinje[] {
  return dagar.flatMap((d) => {
    const linje = tolkaLinje(d.etapp?.linje)
    return linje ? [{ dag: d, linje }] : []
  })
}

/** De ritade linjerna och linjerna ur leden, i dagarnas ordning. En ritad linje går före ledens. */
export function allaDagslinjer(ritade: readonly Dagslinje[], efterLed: readonly Dagslinje[]): Dagslinje[] {
  const dagar = new Set(ritade.map((l) => l.dag.dag))
  return [...ritade, ...efterLed.filter((l) => !dagar.has(l.dag.dag))].sort((a, b) => a.dag.dag - b.dag.dag)
}

/** Linjerna med dagarna man stannar kvar och dagsturerna som inte är ritade, som bara är stället där den förra dagen slutade eller nästa dag börjar. */
export function medVilodagar(linjer: readonly Dagslinje[], dagar: readonly Etappdag[]): Dagslinje[] {
  const ut = [...linjer]
  for (const [i, dag] of dagar.entries()) {
    if (dag.efterTuren || !stannarKvar(dag.etapp)) continue
    const forra = ut.find((l) => l.dag.dag === dagar[i - 1]?.dag)
    const nasta = dagar.slice(i + 1).find((d) => !stannarKvar(d.etapp))
    const punkt = forra ? forra.linje[forra.linje.length - 1] : linjer.find((l) => l.dag.dag === nasta?.dag)?.linje[0]
    if (punkt) ut.push({ dag, linje: [punkt, punkt], vila: true })
  }
  return ut.sort((a, b) => a.dag.dag - b.dag.dag)
}

/** Området som rymmer alla linjer, som [[sydligast, västligast], [nordligast, östligast]], eller null. */
export function omrade(linjer: readonly (readonly Punkt[])[]): [[number, number], [number, number]] | null {
  const alla = linjer.flat()
  if (alla.length === 0) return null
  const lat = alla.map((p) => p[1])
  const lng = alla.map((p) => p[0])
  return [
    [Math.min(...lat), Math.min(...lng)],
    [Math.max(...lat), Math.max(...lng)],
  ]
}

export interface Kartkalla {
  nyckel: 'sverige' | 'norge'
  /** Knappens text när det finns flera källor. */
  namn: string
  url: string
  attribution: string
  maxZoom: number
}

/**
 * Kartorna som går att visa. Kartverket (Norge) är öppen och kräver ingen nyckel. Thunderforest Outdoors visar
 * Sverige tills Lantmäteriets karta kommer, och finns bara när nyckeln är satt. Kartverkets karta är grå utanför
 * Norge, så källorna visas en i taget.
 */
export function kartkallor(thunderforestNyckel: string | undefined): Kartkalla[] {
  const norge: Kartkalla = {
    nyckel: 'norge',
    namn: 'Norge',
    url: 'https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png',
    attribution: '© <a href="https://www.kartverket.no/">Kartverket</a>',
    maxZoom: 18,
  }
  const nyckel = thunderforestNyckel?.trim()
  if (!nyckel) return [norge]
  const sverige: Kartkalla = {
    nyckel: 'sverige',
    namn: 'Sverige',
    url: `https://tile.thunderforest.com/outdoors/{z}/{x}/{y}.png?apikey=${encodeURIComponent(nyckel)}`,
    attribution:
      'Karta © <a href="https://www.thunderforest.com/">Thunderforest</a>, data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 18,
  }
  return [sverige, norge]
}

/**
 * Källan som passar linjerna: Norge när linjernas mitt ligger i Norge (grovt, väster om gränsen i fjällen), annars
 * den första. Den som tittar kan alltid byta.
 */
export function forvaldKalla(kallor: readonly Kartkalla[], linjer: readonly (readonly Punkt[])[]): Kartkalla {
  const o = omrade(linjer)
  const norge = kallor.find((k) => k.nyckel === 'norge')
  if (o && norge && arINorge([(o[0][1] + o[1][1]) / 2, (o[0][0] + o[1][0]) / 2])) return norge
  return kallor[0]
}

/**
 * Grov gräns mellan Sverige och Norge: punkter längs riksgränsen från söder till norr. Duger för att välja karta,
 * inte för något annat.
 */
const GRANS: Punkt[] = [
  [11.4, 58.9],
  [12.5, 60.4],
  [12.2, 61.0],
  [12.9, 61.7],
  [12.1, 63.3],
  [14.2, 64.5],
  [15.5, 66.1],
  [16.6, 67.6],
  [18.2, 68.5],
  [20.3, 69.0],
]

/** Om punkten ligger väster om riksgränsen (Norge) eller norr om Sveriges nordligaste spets. */
export function arINorge(p: Punkt): boolean {
  const [lng, lat] = p
  if (lat < GRANS[0][1]) return false
  if (lat > GRANS[GRANS.length - 1][1]) return lng < 31
  for (let i = 1; i < GRANS.length; i++) {
    const [lngA, latA] = GRANS[i - 1]
    const [lngB, latB] = GRANS[i]
    if (lat >= latA && lat <= latB) {
      const gransLng = lngA + ((lat - latA) / (latB - latA)) * (lngB - lngA)
      return lng < gransLng
    }
  }
  return false
}
