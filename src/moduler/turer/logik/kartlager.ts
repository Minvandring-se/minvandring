// Lederna, stugorna och platserna ur OpenStreetMap som visas på kartan. Filerna ligger i public/osm och skapas med
// "npm run kartlager" (se docs/kartlager.md). Här står formatet, hur filerna läses och vad som visas när. Rena
// funktioner utan karta och nät.
import type { Punkt } from '@/moduler/turer/logik/karta'

/** Det som går att slå av och på, i den ordning valen visas. */
export const LAGERTYPER = [
  { nyckel: 'leder', namn: 'Leder' },
  { nyckel: 'stugor', namn: 'Stugor' },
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
export type Platslager = Exclude<Lagertyp, 'leder'>

/** Det som visas från början: det man planerar dagarna efter. */
export const FORVALDA_LAGER: readonly Lagertyp[] = ['leder', 'stugor', 'vindskydd', 'talt', 'vatten', 'eld']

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
 * En ruta eller översikten som den ligger i filen. En led är sitt namn. En linje är vilka leder som går där och
 * delarna, som [longitud, latitud, skillnad, skillnad, ...] i hundratusendels grader, så att filerna blir små.
 */
export interface Lagerfil {
  leder: string[]
  linjer: [leder: number[], delar: number[][]][]
  platser: Filplats[]
}

export interface Ledlinje {
  /** Namnen på lederna som går här. Tom när ingen av dem har något namn. */
  namn: string[]
  delar: Punkt[][]
}

export interface Kartplats {
  id: string
  sort: Platssort
  punkt: Punkt
  namn: string | null
  fakta: Platsfakta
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

/** Från den här zoomen hämtas rutorna med alla leder. Utzoomat visas översikten med de större lederna. */
export const ZOOM_RUTOR = 9
/** Från den här zoomen visas vindskydd, vatten och de andra platserna. Stugorna är få och visas så fort rutorna hämtas. */
export const ZOOM_PLATSER = 11
/** Fler platser än så här visas aldrig samtidigt, så att kartan inte blir trög eller full. */
export const MAX_PLATSER = 300

/** Lagren som visas på kartan vid zoomen. */
export function lagerVidZoom(val: ReadonlySet<Lagertyp>, zoom: number): ReadonlySet<Lagertyp> {
  if (zoom >= ZOOM_PLATSER) return val
  return new Set([...val].filter((l) => l === 'leder' || (l === 'stugor' && zoom >= ZOOM_RUTOR)))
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
  return fil.linjer.map(([leder, delar]) => ({ namn: leder.map((i) => fil.leder[i]).filter(Boolean), delar: delar.map(packaUppLinje) }))
}

/** Platserna i en ruta. En sort som appen inte känner till, till exempel ur en nyare fil, hoppas över. */
export function kartplatser(ruta: string, fil: Lagerfil): Kartplats[] {
  return fil.platser.flatMap(([sort, lng, lat, namn, fakta], i) =>
    Object.hasOwn(PLATSSORTER, sort) ? [{ id: `${ruta}/${i}`, sort, punkt: [lng / SKALA, lat / SKALA] as Punkt, namn: namn || null, fakta: fakta ?? {} }] : [],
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
  const steg = (avstandPx * 360) / (256 * 2 ** zoom)
  const valda = new Map<string, Kartplats>()
  for (const p of platser) {
    const [lng, lat] = p.punkt
    const y = Math.floor(lat / (steg * Math.cos((lat * Math.PI) / 180)))
    const k = `${PLATSSORTER[p.sort].lager}/${Math.floor(lng / steg)}/${y}`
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

/** Valen som sparades i webbläsaren, eller de förvalda. */
export function lasLagerval(lagring: () => Pick<Storage, 'getItem'>): ReadonlySet<Lagertyp> {
  try {
    const varde: unknown = JSON.parse(lagring().getItem(VALDA) ?? 'null')
    if (Array.isArray(varde)) return new Set(LAGERTYPER.map((t) => t.nyckel).filter((n) => varde.includes(n)))
  } catch {
    // Utan lagring, eller med något oläsligt i den, gäller de förvalda.
  }
  return new Set(FORVALDA_LAGER)
}

export function sparaLagerval(lagring: () => Pick<Storage, 'setItem'>, val: ReadonlySet<Lagertyp>) {
  try {
    lagring().setItem(VALDA, JSON.stringify([...val]))
  } catch {
    // Privat läge eller full lagring. Då gäller valet tills sidan laddas om.
  }
}
