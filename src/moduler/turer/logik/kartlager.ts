// Lederna, stugorna och platserna ur OpenStreetMap som visas på kartan. Filerna ligger i public/osm och skapas med
// "npm run kartlager" (se docs/kartlager.md). Här står formatet, hur filerna läses och vad som visas när. Rena
// funktioner utan karta och nät.
import type { Punkt } from '@/moduler/turer/logik/karta'
import { sokniva } from '@/lib/sok'

/** Det som går att slå av och på, i den ordning valen visas. */
export const LAGERTYPER = [
  { nyckel: 'leder', namn: 'Leder' },
  { nyckel: 'stugor', namn: 'Stugor' },
  { nyckel: 'parkering', namn: 'Parkeringar' },
  { nyckel: 'hallplats', namn: 'Tåg, buss och båt' },
  { nyckel: 'vagar', namn: 'Bilvägar' },
  { nyckel: 'vindskydd', namn: 'Vindskydd' },
  { nyckel: 'talt', namn: 'Tältplatser' },
  { nyckel: 'vatten', namn: 'Vatten' },
  { nyckel: 'eld', namn: 'Eldplatser' },
  { nyckel: 'rast', namn: 'Rastplatser' },
  { nyckel: 'topp', namn: 'Toppar' },
  { nyckel: 'utsikt', namn: 'Utsikt' },
  { nyckel: 'vad', namn: 'Vadställen' },
  { nyckel: 'toalett', namn: 'Toaletter' },
] as const

export type Lagertyp = (typeof LAGERTYPER)[number]['nyckel']
export type Platslager = Exclude<Lagertyp, 'leder' | 'vagar'>

/** Det som visas från början: det man planerar dagarna efter. */
export const FORVALDA_LAGER: readonly Lagertyp[] = ['leder', 'stugor', 'parkering', 'hallplats', 'vagar', 'vindskydd', 'talt', 'vatten', 'eld']

/** Sorterna av platser i filerna: vilket lager de hör till och vad de heter. */
export const PLATSSORTER = {
  stuga: { lager: 'stugor', namn: 'Stuga' },
  obemannad: { lager: 'stugor', namn: 'Obemannad stuga' },
  hydda: { lager: 'stugor', namn: 'Enkel stuga' },
  vindskydd: { lager: 'vindskydd', namn: 'Vindskydd' },
  vaderskydd: { lager: 'vindskydd', namn: 'Väderskydd' },
  talt: { lager: 'talt', namn: 'Tältplats eller camping' },
  vatten: { lager: 'vatten', namn: 'Vatten' },
  eld: { lager: 'eld', namn: 'Eldplats' },
  rast: { lager: 'rast', namn: 'Rastplats' },
  topp: { lager: 'topp', namn: 'Topp' },
  utsikt: { lager: 'utsikt', namn: 'Utsiktsplats' },
  vad: { lager: 'vad', namn: 'Vadställe' },
  toalett: { lager: 'toalett', namn: 'Toalett' },
  parkering: { lager: 'parkering', namn: 'Parkering' },
  tag: { lager: 'hallplats', namn: 'Tågstation' },
  buss: { lager: 'hallplats', namn: 'Busshållplats' },
  bat: { lager: 'hallplats', namn: 'Båt' },
} as const satisfies Record<string, { lager: Platslager; namn: string }>

export type Platssort = keyof typeof PLATSSORTER

/** Det som kan stå om en plats utöver namnet. Allt är frivilligt. */
export interface Platsfakta {
  agare?: string
  baddar?: string
  hemsida?: string
  /** Meter över havet, för toppar. */
  hojd?: string
  avgift?: 'ja' | 'nej'
}

/** En plats i en fil: [sort, longitud, latitud, namn, fakta]. Koordinaterna är heltal, hundratusendels grader. */
export type Filplats = [sort: Platssort, lng: number, lat: number, namn?: string, fakta?: Platsfakta]

/**
 * En ruta som den ligger i filen. leder är [ledens namn, etappens namn], där etappen är tom när den inte har något
 * eget namn. En linje är vilka leder som går där och delarna, som [longitud, latitud, skillnad, skillnad, ...] i
 * hundratusendels grader, så att filerna blir små.
 */
export interface Lagerfil {
  leder: [led: string, etapp: string][]
  linjer: [leder: number[], delar: number[][]][]
  platser: Filplats[]
}

export interface Ledlinje {
  /** Lederna som går här, den viktigaste först. Tom när ingen av dem har något namn. */
  leder: { led: string; etapp: string }[]
  delar: Punkt[][]
}

export interface Kartplats {
  id: string
  sort: Platssort
  punkt: Punkt
  namn: string | null
  fakta: Platsfakta
}

/** En led som går att söka på, med området den går i och rutorna där den finns. */
export interface Ledpost {
  namn: string
  land: ('SE' | 'NO')[]
  /** [väst, syd, öst, nord] */
  ram: [number, number, number, number]
  rutor: string[]
  /** Bara lokala leder (slingor.json): orterna vid ändarna, platsen leden ligger vid och länet. */
  andar?: [namn: string, lng: number, lat: number][]
  vid?: string
  lan?: string
  kust?: true
}

/** Filen med de rutor som finns, så att appen aldrig frågar efter en ruta som saknas. */
export interface Lagerindex {
  /** Dagen datan hämtades från OpenStreetMap, ÅÅÅÅ-MM-DD. */
  hamtad: string
  rutor: string[]
}

const SKALA = 1e5
/** Rutornas storlek i grader. Ungefär 55 × 55 km i Mellansverige. */
export const RUTA_LNG = 1
export const RUTA_LAT = 0.5

/**
 * Från den här zoomen hämtas rutorna och lederna ritas. Utzoomat ritas bara leden man har valt: alla leder på en gång
 * ser ut som ett enda nät över hela landet.
 */
export const ZOOM_RUTOR = 9
/** Från den här zoomen visas vindskydd, vatten och de andra platserna. Stugorna är få och visas så fort rutorna hämtas. */
export const ZOOM_PLATSER = 11
/** Fler platser än så här visas aldrig samtidigt, så att kartan inte blir trög eller full. */
export const MAX_PLATSER = 300

/** Lagren som visas på kartan vid zoomen. */
export function lagerVidZoom(val: ReadonlySet<Lagertyp>, zoom: number): ReadonlySet<Lagertyp> {
  if (zoom >= ZOOM_PLATSER) return val
  return new Set(zoom >= ZOOM_RUTOR ? [...val].filter((l) => l === 'leder' || l === 'stugor' || l === 'vagar') : [])
}

/** Rutans namn för en punkt, till exempel 18_136: longituden och latituden delade med rutans storlek, avrundade nedåt. */
export function rutnyckel([lng, lat]: Punkt): string {
  return `${Math.floor(lng / RUTA_LNG)}_${Math.floor(lat / RUTA_LAT)}`
}

export interface Kartomrade {
  vast: number
  syd: number
  ost: number
  nord: number
}

/** Rutorna som syns i området, bara de som finns. */
export function rutorIOmradet(o: Kartomrade, finns: ReadonlySet<string>): string[] {
  const ut: string[] = []
  for (let y = Math.floor(o.syd / RUTA_LAT); y <= Math.floor(o.nord / RUTA_LAT); y++) {
    for (let x = Math.floor(o.vast / RUTA_LNG); x <= Math.floor(o.ost / RUTA_LNG); x++) {
      const nyckel = `${x}_${y}`
      if (finns.has(nyckel)) ut.push(nyckel)
    }
  }
  return ut
}

/** Punkterna som heltal där varje punkt efter den första är skillnaden mot förra. */
export function packaLinje(linje: readonly Punkt[]): number[] {
  const ut: number[] = []
  let x = 0
  let y = 0
  for (const [lng, lat] of linje) {
    const nx = Math.round(lng * SKALA)
    const ny = Math.round(lat * SKALA)
    ut.push(nx - x, ny - y)
    x = nx
    y = ny
  }
  return ut
}

export function packaUppLinje(tal: readonly number[]): Punkt[] {
  const ut: Punkt[] = []
  let x = 0
  let y = 0
  for (let i = 0; i + 1 < tal.length; i += 2) {
    x += tal[i]
    y += tal[i + 1]
    ut.push([x / SKALA, y / SKALA])
  }
  return ut
}

export function arLagerindex(v: unknown): v is Lagerindex {
  const i = v as Lagerindex | null
  return typeof i === 'object' && i !== null && typeof i.hamtad === 'string' && Array.isArray(i.rutor) && i.rutor.every((r) => /^-?\d+_-?\d+$/.test(r))
}

export function arLagerfil(v: unknown): v is Lagerfil {
  const f = v as Lagerfil | null
  return typeof f === 'object' && f !== null && Array.isArray(f.leder) && Array.isArray(f.linjer) && Array.isArray(f.platser)
}

export function ledlinjer(fil: Lagerfil): Ledlinje[] {
  return fil.linjer.map(([leder, delar]) => ({
    leder: leder.flatMap((i) => (fil.leder[i] ? [{ led: fil.leder[i][0], etapp: fil.leder[i][1] }] : [])),
    delar: delar.map(packaUppLinje),
  }))
}

/** Delarna av en vald led i en ruta. */
export function delarAvLed(fil: Lagerfil, namn: string): Punkt[][] {
  const nummer = new Set(fil.leder.flatMap(([led], i) => (led === namn ? [i] : [])))
  return fil.linjer.filter(([leder]) => leder.some((i) => nummer.has(i))).flatMap(([, delar]) => delar.map(packaUppLinje))
}

export function arLedlista(v: unknown): v is { leder: Ledpost[] } {
  const l = (v as { leder?: unknown } | null)?.leder
  return (
    Array.isArray(l) &&
    l.every((p: Ledpost) => typeof p?.namn === 'string' && Array.isArray(p.land) && Array.isArray(p.ram) && p.ram.length === 4 && p.ram.every(Number.isFinite) && Array.isArray(p.rutor))
  )
}

/** Lederna som passar det man skriver, bäst först. Listan ligger med de största lederna först, och den ordningen behålls. */
export function sokLeder(leder: readonly Ledpost[], sok: string, max = 5): Ledpost[] {
  if (sok.trim().length < 2) return []
  return leder
    .flatMap((led) => {
      const niva = sokniva(led.namn, sok)
      return niva === null ? [] : [{ led, niva }]
    })
    .toSorted((a, b) => a.niva - b.niva)
    .slice(0, max)
    .map((t) => t.led)
}

const KANDA_LEDER = ['Kungsleden', 'Padjelantaleden', 'Jämtlandstriangeln', 'Höga Kusten-leden', 'Bohusleden']

/** Lederna man får förslag på när turen är tom: först den som turens destination liknar, sedan några kända. */
export function ledforslag(leder: readonly Ledpost[], destination: string | null): Ledpost[] {
  const egen = destination?.trim() ? sokLeder(leder, destination, 1) : []
  return [...egen, ...KANDA_LEDER.flatMap((n) => leder.filter((l) => l.namn === n && l !== egen[0]))].slice(0, KANDA_LEDER.length)
}

/** Var leden går: länet för en lokal led, annars landet. */
export const varLeden = (l: Pick<Ledpost, 'land' | 'lan'>): string => l.lan ?? landText(l.land)

export function landText(land: readonly string[]): string {
  return land.map((l) => (l === 'NO' ? 'Norge' : 'Sverige')).join(' och ')
}

/**
 * Vadställen i OpenStreetMap där det finns en bro. Öster om Vaisaluokta har samma stig en bro 100 m bort, och
 * Länsstyrelsens beskrivning av leden till Akka (Naturkartan, 2027-01-01) nämner en hängbro men inget vad.
 */
const BRO_INTE_VAD = new Set(['1707050,6760314'])

/** Platserna i en ruta. En sort som appen inte känner till, till exempel ur en nyare fil, hoppas över. */
export function kartplatser(ruta: string, fil: Lagerfil): Kartplats[] {
  return fil.platser.flatMap(([sort, lng, lat, namn, fakta], i) =>
    Object.hasOwn(PLATSSORTER, sort) && !(sort === 'vad' && BRO_INTE_VAD.has(`${lng},${lat}`)) ? [{ id: `${ruta}/${i}`, sort, punkt: [lng / SKALA, lat / SKALA] as Punkt, namn: namn || null, fakta: fakta ?? {} }] : [],
  )
}

/**
 * Platserna att visa: de valda lagren inom området, högst max. Ryms inte alla går stugor och vindskydd först, sedan
 * det som ligger närmast kartans mitt.
 */
export function synligaPlatser(platser: readonly Kartplats[], o: Kartomrade, lager: ReadonlySet<Lagertyp>, max = MAX_PLATSER): Kartplats[] {
  const inom = platser.filter(
    (p) => lager.has(PLATSSORTER[p.sort].lager) && p.punkt[0] >= o.vast && p.punkt[0] <= o.ost && p.punkt[1] >= o.syd && p.punkt[1] <= o.nord,
  )
  if (inom.length <= max) return inom
  const mitt: Punkt = [(o.vast + o.ost) / 2, (o.syd + o.nord) / 2]
  const breddgrad = Math.cos((mitt[1] * Math.PI) / 180)
  const avstand = (p: Kartplats) => ((p.punkt[0] - mitt[0]) * breddgrad) ** 2 + (p.punkt[1] - mitt[1]) ** 2
  const viktig = (p: Kartplats) => (['stugor', 'vindskydd'].includes(PLATSSORTER[p.sort].lager) ? 0 : 1)
  return inom.sort((a, b) => viktig(a) - viktig(b) || avstand(a) - avstand(b)).slice(0, max)
}

/**
 * Platser av samma slag som skulle hamna på varandra vid zoomen blir ett märke, helst ett med namn, tills man zoomar
 * in. Rutnätet ligger still på kartan, så att märkena inte byter plats när man flyttar den.
 */
export function gallra(platser: readonly Kartplats[], zoom: number, avstandPx = 28): Kartplats[] {
  const valda = new Map<string, Kartplats>()
  for (const p of platser) {
    const [lng, lat] = p.punkt
    const { lager } = PLATSSORTER[p.sort]
    // Parkeringar och hållplatser är många nära städer och glesas ut mer. En station försvinner aldrig bakom en busshållplats.
    const gles = lager === 'parkering' || lager === 'hallplats'
    const steg = ((gles ? 2 : 1) * avstandPx * 360) / (256 * 2 ** zoom)
    const y = Math.floor(lat / (steg * Math.cos((lat * Math.PI) / 180)))
    const k = `${gles ? p.sort : lager}/${Math.floor(lng / steg)}/${y}`
    const finns = valda.get(k)
    if (!finns || (!finns.namn && p.namn)) valda.set(k, p)
  }
  return [...valda.values()]
}

/** Raderna under namnet i platsens ruta, till exempel ["Obemannad stuga", "STF", "20 bäddar"]. */
export function platsrader(p: Kartplats): string[] {
  const { agare, baddar, hojd, avgift } = p.fakta
  return [
    p.namn ? PLATSSORTER[p.sort].namn : null,
    hojd ? `${hojd} m ö.h.` : null,
    agare ?? null,
    baddar ? (baddar === '1' ? '1 bädd' : `${baddar} bäddar`) : null,
    avgift === 'ja' ? 'Kostar pengar' : avgift === 'nej' ? 'Gratis' : null,
  ].filter((r): r is string => !!r)
}

/** Hemsidan om den är en vanlig webbadress. Adresserna skrivs av vem som helst, så allt annat stoppas. */
export function sakerHemsida(adress: string | undefined): string | null {
  if (!adress) return null
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(adress) ? adress : `https://${adress}`)
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.') ? u.href : null
  } catch {
    return null
  }
}

const VALDA = 'minvandring.kartlager'
/** Lagren som har kommit till efter att valen började sparas. */
const NYARE: readonly Lagertyp[] = ['parkering', 'hallplats', 'vagar']

/** Valen som sparades i webbläsaren, eller de förvalda. */
export function lasLagerval(lagring: () => Pick<Storage, 'getItem'>): ReadonlySet<Lagertyp> {
  try {
    const varde: unknown = JSON.parse(lagring().getItem(VALDA) ?? 'null')
    // Ett val från före de nya lagren är en lista. Då har man inte valt bort dem, så de visas.
    const val = Array.isArray(varde) ? [...varde, ...NYARE] : (varde as { val?: unknown } | null)?.val
    if (Array.isArray(val)) return new Set(LAGERTYPER.map((t) => t.nyckel).filter((n) => val.includes(n)))
  } catch {
    // Utan lagring, eller med något oläsligt i den, gäller de förvalda.
  }
  return new Set(FORVALDA_LAGER)
}

export function sparaLagerval(lagring: () => Pick<Storage, 'setItem'>, val: ReadonlySet<Lagertyp>) {
  try {
    lagring().setItem(VALDA, JSON.stringify({ val: [...val] }))
  } catch {
    // Privat läge eller full lagring. Då gäller valet tills sidan laddas om.
  }
}
