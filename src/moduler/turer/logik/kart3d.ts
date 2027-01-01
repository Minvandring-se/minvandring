// Visa i 3D: områdena som har ett kartpaket, paketets format och vad som står på kartan. Rena funktioner utan WebGL och
// nät. Paketen ligger i public/3d och görs av scripts/terrang/kart3d.py.
import type { IkonNamn } from '@/components/ikoner/Ikon'
import { avstandKm, type Dagslinje, type Punkt } from '@/moduler/turer/logik/karta'
import { dagmarken } from '@/moduler/turer/logik/etappvy'
import type { Kartplats, Platssort } from '@/moduler/turer/logik/kartlager'
import type { Namnpost, Platsnamn } from '@/moduler/turer/logik/platsnamn'

export interface Omrade3D {
  /** Mappen i public/3d. */
  nyckel: string
  /** [väst, syd, öst, nord], samma som i skriptet. */
  ram: [number, number, number, number]
  /** Höjdrutans bredd och höjd. */
  bredd: number
  hojd: number
  /** Så långt från mitten omlandet når, i km åt varje håll. */
  omland: number
}

/** Omlandets höjdruta, samma på bredden och höjden. */
export const OMLAND_RUTOR = 640

/** Lederna med 3D: Padjelantaleden och Jämtlandstriangeln, med stugorna runt dem. Samma som OMRADEN i skriptet. */
export const OMRADEN_3D: readonly Omrade3D[] = [
  { nyckel: 'padjelanta', ram: [16.25, 66.84, 17.995, 67.76], bredd: 1280, hojd: 1600, omland: 200 },
  { nyckel: 'jamtland', ram: [11.86, 62.79, 13.0, 63.33], bredd: 960, hojd: 1008, omland: 130 },
]

/** Så långt från kanten måste turen hålla sig, i grader, så att det finns fjäll att se på alla sidor. */
const KANT_LNG = 0.02
const KANT_LAT = 0.01

/** Området som rymmer hela turen, eller null. Går en dag utanför visas bara den vanliga kartan. */
export function omradeForTuren(linjer: readonly Dagslinje[]): Omrade3D | null {
  if (!linjer.some((l) => !l.vila)) return null
  return (
    OMRADEN_3D.find(({ ram: [v, s, o, n] }) =>
      linjer.every((l) => l.linje.every(([lng, lat]) => lng > v + KANT_LNG && lng < o - KANT_LNG && lat > s + KANT_LAT && lat < n - KANT_LAT)),
    ) ?? null
  )
}

export interface Terrang3D {
  /** Meter över havet, rad för rad från nordväst. */
  hojder: Float32Array
  /** 0 är land och 255 är vatten. */
  vatten: Uint8Array
}

/** Höjderna och vattnet ur hojder.bin, när den är uppackad ur gzip. Varje höjd är skillnaden mot det grannarna säger, i halvmeter. */
export function packaUppTerrang(bytes: Uint8Array, bredd: number, hojd: number): Terrang3D {
  const antal = bredd * hojd
  if (bytes.length !== antal * 3) throw new Error('Kartpaketet har fel storlek')
  const rutor = new Int32Array(antal)
  const hojder = new Float32Array(antal)
  for (let y = 0, i = 0; y < hojd; y++) {
    for (let x = 0; x < bredd; x++, i++) {
      const z = bytes[i] | (bytes[antal + i] << 8)
      const skillnad = (z >>> 1) ^ -(z & 1)
      const gissning = x && y ? rutor[i - 1] + rutor[i - bredd] - rutor[i - bredd - 1] : x ? rutor[i - 1] : y ? rutor[i - bredd] : 0
      rutor[i] = gissning + skillnad
      hojder[i] = rutor[i] / 2
    }
  }
  return { hojder, vatten: bytes.slice(antal * 2) }
}

/** Topparna, sjöarna, broarna och båtarna i ett kartpaket. */
export interface Namn3D {
  toppar: Namnpost[]
  sjoar: Namnpost[]
  broar: Punkt[]
  batar: [namn: string, linje: Punkt[]][]
}

export function arNamn3D(v: unknown): v is Namn3D {
  const n = v as Namn3D | null
  const arLista = (l: unknown) => Array.isArray(l) && l.every((p) => Array.isArray(p) && typeof p[0] === 'string' && p.slice(1).every(Number.isFinite))
  const arLinje = (l: unknown) => Array.isArray(l) && l.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))
  return (
    typeof n === 'object' &&
    n !== null &&
    arLista(n.toppar) &&
    arLista(n.sjoar) &&
    arLinje(n.broar) &&
    Array.isArray(n.batar) &&
    n.batar.every((b) => Array.isArray(b) && typeof b[0] === 'string' && arLinje(b[1]) && b[1].length > 1)
  )
}

/** Ett ställe med skylt: där en dag börjar eller slutar, och stugorna i området. */
export interface Stalle3D {
  namn: string
  punkt: Punkt
  /** Det som ritas på marken: en stuga, ett tält eller bara skylten. */
  sort: 'stuga' | 'talt' | 'plats'
  /** Dagarna som börjar eller slutar här. */
  dagar: number[]
  /** Hur långt från turen det ligger, i km. 0 för ställen där dagarna börjar och slutar. */
  fran: number
}

/** Närmare än så här är en stuga på kartan samma ställe som där dagen slutar, i km. */
const SAMMA_KM = 0.8

/**
 * Ställena på kartan: först där dagarna börjar och slutar, sedan de andra stugorna i området. Sover man i tält står
 * där ett tält, också när det finns en stuga intill.
 */
export function stallen3D(linjer: readonly Dagslinje[], stugor: readonly Platsnamn[], [v, s, o, n]: Omrade3D['ram']): Stalle3D[] {
  const ordning = linjer.map((l) => l.dag.dag)
  const namn = (dag: number) => linjer.find((l) => l.dag.dag === dag)?.dag.etapp?.till ?? null
  const ut = dagmarken(linjer, linjer[0]?.dag.etapp?.fran ?? null, namn).flatMap((m): Stalle3D[] => {
    // Slutar turen där den började har starten inget eget namn, och då räcker stället där den slutar.
    if (m.dag === 0 && m.text === null && linjer.some((l) => avstandKm(l.linje[l.linje.length - 1], m.punkt) < SAMMA_KM)) return []
    const natt = linjer.filter((l) => m.dagar.includes(l.dag.dag)).map((l) => l.dag.etapp?.boende)
    const vidStuga = stugor.some((p) => avstandKm(p.punkt, m.punkt) < SAMMA_KM)
    return [{ namn: m.text ?? `Dag ${m.dagar[0]}`, punkt: m.punkt, sort: natt.includes('talt') ? 'talt' : natt.includes('stuga') || vidStuga ? 'stuga' : 'plats', dagar: [], fran: 0 }]
  })
  for (const l of linjer) {
    for (const p of [l.linje[0], l.linje[l.linje.length - 1]]) {
      const nara = ut.reduce<{ i: number; km: number } | null>((b, a, i) => {
        const km = avstandKm(a.punkt, p)
        return km < SAMMA_KM && (!b || km < b.km) ? { i, km } : b
      }, null)
      if (nara && !ut[nara.i].dagar.includes(l.dag.dag)) ut[nara.i].dagar.push(l.dag.dag)
    }
  }
  for (const a of ut) a.dagar.sort((x, y) => ordning.indexOf(x) - ordning.indexOf(y))
  const vag = linjer.flatMap((l) => l.linje)
  for (const { ort, punkt } of stugor) {
    const [lng, lat] = punkt
    if (lng < v || lng > o || lat < s || lat > n || ut.some((a) => avstandKm(a.punkt, punkt) < SAMMA_KM)) continue
    ut.push({ namn: ort, punkt, sort: 'stuga', dagar: [], fran: Math.min(...vag.map((p) => avstandKm(p, punkt))) })
  }
  return ut
}

/** Det man passerar: ikonen, vad det heter på kartan, hur flera skrivs och hur nära turen det måste ligga, i km. */
const PASSERAR = {
  bro: { ikon: 'bro', namn: 'Bro', flera: 'broar', inom: 0.06 },
  vad: { ikon: 'back', namn: 'Vadställe', flera: 'vadställen', inom: 0.06 },
  bat: { ikon: 'bat', namn: 'Båt', flera: 'båtar', inom: 0.4 },
  vindskydd: { ikon: 'vindskydd', namn: 'Vindskydd', flera: 'vindskydd', inom: 0.4 },
  talt: { ikon: 'talt', namn: 'Tältplats', flera: 'tältplatser', inom: 0.25 },
  vatten: { ikon: 'droppe', namn: 'Vattenställe', flera: 'vattenställen', inom: 0.2 },
  eld: { ikon: 'lagereld', namn: 'Eldplats', flera: 'eldplatser', inom: 0.2 },
  rast: { ikon: 'rastplats', namn: 'Rastplats', flera: 'rastplatser', inom: 0.2 },
  utsikt: { ikon: 'utsikt', namn: 'Utsikt', flera: 'utsiktsplatser', inom: 0.3 },
} as const satisfies Record<string, { ikon: IkonNamn; namn: string; flera: string; inom: number }>
export type Passersort = keyof typeof PASSERAR

/** Sorterna i kartlagret som visas längs turen. Stugorna, topparna och rastskydden med dörr visas för sig. */
const UR_LAGRET: Partial<Record<Platssort, Passersort>> = { vad: 'vad', vindskydd: 'vindskydd', vaderskydd: 'vindskydd', talt: 'talt', vatten: 'vatten', eld: 'eld', rast: 'rast', utsikt: 'utsikt' }

export interface Passerar3D {
  sort: Passersort
  ikon: IkonNamn
  /** Det som står på skylten. */
  namn: string
  punkt: Punkt
  /** Dagarna som går förbi. */
  dagar: number[]
}

/** Närmaste avståndet från en punkt till linjen, i km. */
function tillLinjen(p: Punkt, linje: readonly Punkt[]): number {
  const k = Math.cos((p[1] * Math.PI) / 180)
  let bast = Infinity
  for (let i = 1; i < linje.length; i++) {
    const [ax, ay] = [(linje[i - 1][0] - p[0]) * k, linje[i - 1][1] - p[1]]
    const [dx, dy] = [(linje[i][0] - p[0]) * k - ax, linje[i][1] - p[1] - ay]
    const t = Math.min(1, Math.max(0, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)))
    bast = Math.min(bast, Math.hypot(ax + dx * t, ay + dy * t))
  }
  return bast * 111.32
}

/** Broarna, vadställena, båtarna och platserna som turen går förbi. Det som ligger vid en stuga där man stannar är inte med. */
export function passerar3D(linjer: readonly Dagslinje[], platser: readonly Kartplats[], { broar, batar }: Pick<Namn3D, 'broar' | 'batar'>, stallen: readonly Stalle3D[]): Passerar3D[] {
  const gar = linjer.filter((l) => !l.vila)
  const kandidater = [
    ...broar.map((punkt) => ({ sort: 'bro' as Passersort, punkt })),
    // En båt som turen åker står mitt på vägen, och annars vid bryggan.
    ...batar.flatMap(([, linje]) => [linje[Math.floor(linje.length / 2)], linje[0], linje[linje.length - 1]].map((punkt) => ({ sort: 'bat' as Passersort, punkt }))),
    ...platser.flatMap((p) => {
      const sort = UR_LAGRET[p.sort]
      return sort ? [{ sort, punkt: p.punkt }] : []
    }),
  ]
  const ut: Passerar3D[] = []
  for (const { sort, punkt } of kandidater) {
    const { ikon, namn, inom } = PASSERAR[sort]
    const dagar = gar.filter((l) => tillLinjen(punkt, l.linje) < inom).map((l) => l.dag.dag)
    if (!dagar.length) continue
    const overfart = sort === 'bro' || sort === 'vad' || sort === 'bat'
    if (!overfart && stallen.some((s) => s.dagar.length && avstandKm(s.punkt, punkt) < 0.4)) continue
    // Två av samma sort intill varandra är en skylt, till exempel en bro i två delar.
    const samma = ut.find((u) => u.sort === sort && avstandKm(u.punkt, punkt) < (sort === 'bat' ? 3 : 0.15))
    if (samma) samma.dagar = [...new Set([...samma.dagar, ...dagar])]
    else ut.push({ sort, ikon, namn, punkt, dagar })
  }
  return ut
}

/** Det en dag går förbi, till exempel "3 broar" och "1 vadställe", i samma ordning som i listan ovan. */
export function passerarPaDagen(platser: readonly Passerar3D[], dag: number): { ikon: IkonNamn; text: string }[] {
  return (Object.keys(PASSERAR) as Passersort[]).flatMap((sort) => {
    const antal = platser.filter((p) => p.sort === sort && p.dagar.includes(dag)).length
    const { ikon, namn, flera } = PASSERAR[sort]
    return antal ? [{ ikon, text: `${antal} ${antal === 1 ? namn.toLowerCase() : flera}` }] : []
  })
}

/** Så många stugor visas när man söker. */
const MAX_TRAFFAR = 6
const utanPrickar = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Stugorna som heter det man söker på, de som börjar så först. Utan text de närmaste som turen inte stannar vid. */
export function sokStugor(stallen: readonly Stalle3D[], text: string): Stalle3D[] {
  const sok = utanPrickar(text.trim())
  const borjar = (s: Stalle3D) => (utanPrickar(s.namn).startsWith(sok) ? 0 : 1)
  return stallen
    .filter((s) => s.sort === 'stuga' && (sok ? utanPrickar(s.namn).includes(sok) : s.dagar.length === 0))
    .sort((a, b) => borjar(a) - borjar(b) || a.fran - b.fran)
    .slice(0, MAX_TRAFFAR)
}

/** Var stugan ligger, till exempel "På turen" eller "12 km från leden". */
export function lagetext({ dagar, fran }: Pick<Stalle3D, 'dagar' | 'fran'>): string {
  if (dagar.length) return 'På turen'
  return fran < 1 ? 'Vid leden' : `${fran.toLocaleString('sv-SE', { maximumFractionDigits: 0 })} km från leden`
}

/** Dagen som går vidare från ett ställe, den första när man kommer dit flera gånger, och null där turen slutar. */
export function dagFran(linjer: readonly Dagslinje[], { punkt }: Pick<Stalle3D, 'punkt'>): number | null {
  return linjer.find((l) => !l.vila && avstandKm(l.linje[0], punkt) < SAMMA_KM)?.dag.dag ?? null
}

const uppraknade = (dagar: readonly number[]) => `${dagar.length > 1 ? 'dagarna' : 'dag'} ${new Intl.ListFormat('sv').format(dagar.map(String))}`

/** Vad turen gör vid ett ställe, till exempel "Dag 4 slutar här, och dag 5 börjar här.". */
export function stalletext(linjer: readonly Dagslinje[], stalle: Stalle3D): string {
  if (!stalle.dagar.length) return stalle.fran < 1 ? 'Turen går förbi här.' : `Ligger ${stalle.fran.toLocaleString('sv-SE', { maximumFractionDigits: 0 })} km från leden. Turen går inte hit.`
  const vid = (p: Punkt) => avstandKm(p, stalle.punkt) < SAMMA_KM
  const gar = linjer.filter((l) => !l.vila)
  const nr = (l: Dagslinje) => l.dag.dag
  const slutar = gar.filter((l) => vid(l.linje[l.linje.length - 1])).map(nr)
  const borjar = gar.filter((l) => vid(l.linje[0])).map(nr)
  if (gar.length && borjar.includes(nr(gar[0])) && slutar.includes(nr(gar[gar.length - 1]))) return 'Turen börjar och slutar här.'
  const verb = (dagar: number[], ord: string) => `${uppraknade(dagar)} ${ord} här`
  const text = [...(slutar.length ? [verb(slutar, 'slutar')] : []), ...(borjar.length ? [verb(borjar, 'börjar')] : [])].join(', och ')
  return text ? `${text[0].toUpperCase()}${text.slice(1)}.` : 'Ni stannar här.'
}
