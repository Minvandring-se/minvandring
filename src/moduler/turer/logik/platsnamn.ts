// Namnen i public/osm/namn (görs av npm run kartnamn): platserna man får förslag på när man skriver Från och Till,
// orterna vid ledernas ändar och sjöarna och topparna på terrängkartan. Rena funktioner utan nät.
import { avstandKm, type Punkt } from '@/moduler/turer/logik/karta'
import { sokniva } from '@/lib/sok'

export const PLATSTYPER = { stuga: 'Stuga', ort: 'Ort', annat: 'Boende', talt: 'Tältplats', vindskydd: 'Vindskydd' } as const
export type Platstyp = keyof typeof PLATSTYPER

/** [ort, hela namnet eller tomt när det är detsamma, typ, longitud, latitud] */
export type Platspost = [ort: string, namn: string, typ: Platstyp, lng: number, lat: number]

/** [namn, longitud, latitud, sjöns bredd i km eller toppens höjd i meter] */
export type Namnpost = [namn: string, lng: number, lat: number, matt: number]

export interface Kartnamn {
  sjoar: Namnpost[]
  toppar: Namnpost[]
}

export interface Platsnamn {
  ort: string
  namn: string
  typ: Platstyp
  punkt: Punkt
}

export function arPlatslista(v: unknown): v is { platser: Platspost[] } {
  const l = (v as { platser?: unknown } | null)?.platser
  return Array.isArray(l) && l.every((p) => Array.isArray(p) && typeof p[0] === 'string' && Object.hasOwn(PLATSTYPER, p[2] as string) && Number.isFinite(p[3]) && Number.isFinite(p[4]))
}

export function arAndar(v: unknown): v is { andar: Record<string, [string, number, number][]> } {
  const a = (v as { andar?: unknown } | null)?.andar
  return typeof a === 'object' && a !== null && !Array.isArray(a)
}

export function arKartnamn(v: unknown): v is Kartnamn {
  const k = v as Kartnamn | null
  return typeof k === 'object' && k !== null && Array.isArray(k.sjoar) && Array.isArray(k.toppar)
}

export const tolkaPlats = ([ort, namn, typ, lng, lat]: Platspost): Platsnamn => ({ ort, namn: namn || ort, typ, punkt: [lng, lat] })

const lika = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Platsen med precis det namnet, den närmaste när flera heter likadant. */
export function platsSomHeter(platser: readonly Platspost[], text: string, nara: Punkt | null): Platsnamn | null {
  if (!text.trim()) return null
  const traffar = platser.filter(([ort, namn]) => lika(ort, text) || (namn !== '' && lika(namn, text))).map(tolkaPlats)
  return nara ? (traffar.sort((a, b) => avstandKm(a.punkt, nara) - avstandKm(b.punkt, nara))[0] ?? null) : (traffar[0] ?? null)
}

/** Platsen vid en punkt, till exempel där en ritad dag slutar. */
export function platsVidPunkt(platser: readonly Platspost[], punkt: Punkt, km = 0.7): Platsnamn | null {
  let bast: Platspost | null = null
  let kort = km
  for (const p of platser) {
    // En snabb koll först, eftersom listan är lång.
    if (Math.abs(p[4] - punkt[1]) > 0.02 || Math.abs(p[3] - punkt[0]) > 0.06) continue
    const d = avstandKm([p[3], p[4]], punkt)
    if (d <= kort) [bast, kort] = [p, d]
  }
  return bast && tolkaPlats(bast)
}

/** Platserna som passar det man skriver, bäst först och på samma nivå den närmaste. */
export function sokPlatsnamn(platser: readonly Platspost[], text: string, nara: Punkt | null, max = 6): Platsnamn[] {
  if (text.trim().length < 2) return []
  return platser
    .flatMap((p) => {
      const niva = Math.min(sokniva(p[0], text) ?? 9, sokniva(p[1], text) ?? 9)
      return niva === 9 ? [] : [{ plats: tolkaPlats(p), niva }]
    })
    .map((t) => ({ ...t, bort: nara ? avstandKm(t.plats.punkt, nara) : t.plats.typ === 'stuga' ? 0 : 1 }))
    .sort((a, b) => a.niva - b.niva || a.bort - b.bort)
    .slice(0, max)
    .map((t) => t.plats)
}

export interface Namnmarke {
  text: string
  sort: 'sjo' | 'topp'
  punkt: Punkt
}

/** Så mycket plats ett namn tar på kartan, ungefär, i px. */
const BOKSTAV_PX = 6.5
const RAD_PX = 26
const FLEST_NAMN = 9

/**
 * Namnen som får plats i rutan: de största sjöarna och högsta topparna först, och aldrig två på varandra. En sjö måste
 * synas ordentligt på kartan för att få sitt namn.
 */
export function gallraNamn(filer: readonly Kartnamn[], px: (p: Punkt) => { x: number; y: number }, ruta: { bredd: number; hojd: number }, zoom: number, upptaget: readonly { x: number; y: number; halv: number }[] = []): Namnmarke[] {
  // Km per bildpunkt mitt i Sverige.
  const kmPx = 70 / 2 ** zoom
  const alla = [
    ...filer.flatMap((f) => f.sjoar.filter(([, , , km]) => km / kmPx > 28).map((n) => ({ n, sort: 'sjo' as const, vikt: n[3] * 300 }))),
    ...filer.flatMap((f) => f.toppar.map((n) => ({ n, sort: 'topp' as const, vikt: n[3] }))),
  ].sort((a, b) => b.vikt - a.vikt)
  const ut: Namnmarke[] = []
  const tagna = [...upptaget]
  for (const { n: [hela, lng, lat], sort } of alla) {
    // Många ställen har ett norskt och ett samiskt namn. Det första räcker.
    const text = hela.split(' - ')[0]
    const { x, y } = px([lng, lat])
    const halv = (text.length * BOKSTAV_PX) / 2 + 6
    if (x < halv || x > ruta.bredd - halv || y < 14 || y > ruta.hojd - 40) continue
    if (tagna.some((t) => Math.abs(t.y - y) < RAD_PX && Math.abs(t.x - x) < t.halv + halv)) continue
    tagna.push({ x, y, halv })
    ut.push({ text, sort, punkt: [lng, lat] })
    if (ut.length === FLEST_NAMN) break
  }
  return ut
}
