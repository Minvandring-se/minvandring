// Visa i 3D: områdena som har ett kartpaket, paketets format och vad som står på kartan. Rena funktioner utan WebGL och
// nät. Paketen ligger i public/3d och görs av scripts/terrang/kart3d.py.
import { avstandKm, type Dagslinje, type Punkt } from '@/moduler/turer/logik/karta'
import { dagmarken } from '@/moduler/turer/logik/etappvy'
import type { Namnpost, Platsnamn } from '@/moduler/turer/logik/platsnamn'

export interface Omrade3D {
  /** Mappen i public/3d. */
  nyckel: string
  /** [väst, syd, öst, nord], samma som i skriptet. */
  ram: [number, number, number, number]
  /** Höjdrutans bredd och höjd. */
  bredd: number
  hojd: number
}

/** Lederna med 3D: Padjelantaleden och Jämtlandstriangeln, med stugorna runt dem. Samma som OMRADEN i skriptet. */
export const OMRADEN_3D: readonly Omrade3D[] = [
  { nyckel: 'padjelanta', ram: [16.25, 66.84, 17.995, 67.76], bredd: 1280, hojd: 1600 },
  { nyckel: 'jamtland', ram: [11.86, 62.79, 13.0, 63.33], bredd: 960, hojd: 1008 },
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

/** Topparna och sjöarna i ett kartpaket. */
export interface Namn3D {
  toppar: Namnpost[]
  sjoar: Namnpost[]
}

export function arNamn3D(v: unknown): v is Namn3D {
  const n = v as Namn3D | null
  const arLista = (l: unknown) => Array.isArray(l) && l.every((p) => Array.isArray(p) && typeof p[0] === 'string' && p.slice(1).every(Number.isFinite))
  return typeof n === 'object' && n !== null && arLista(n.toppar) && arLista(n.sjoar)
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
