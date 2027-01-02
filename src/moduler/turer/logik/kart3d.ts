// Visa i 3D: vad som står på kartan. Rena funktioner utan WebGL och nät. Rutorna som kartan sätts ihop av står i rutor3d.ts.
import type { IkonNamn } from '@/components/ikoner/Ikon'
import { avstandKm, kmLangs, type Dagslinje, type Punkt } from '@/moduler/turer/logik/karta'
import { dagmarken } from '@/moduler/turer/logik/etappvy'
import type { Omrade3D } from '@/moduler/turer/logik/rutor3d'
import type { Kartplats, Platssort } from '@/moduler/turer/logik/kartlager'
import type { Namnpost, Platsnamn } from '@/moduler/turer/logik/platsnamn'

/** Topparna, sjöarna, broarna och båtarna i en fil med namn. */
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

/** Namnen ur flera filer, bara de som ligger i området och inte alldeles vid kanten. Samma båt kan stå i flera filer. */
export function slaIhopNamn(filer: readonly Namn3D[], [v, s, o, n]: Omrade3D['ram']): Namn3D {
  const inne = (lng: number, lat: number) => lng > v + 0.02 && lng < o - 0.02 && lat > s + 0.01 && lat < n - 0.01
  const batar = new Map(filer.flatMap((f) => f.batar.map((b) => [JSON.stringify(b), b] as const)))
  return {
    toppar: filer.flatMap((f) => f.toppar.filter((p) => inne(p[1], p[2]))),
    sjoar: filer.flatMap((f) => f.sjoar.filter((p) => inne(p[1], p[2]))),
    broar: filer.flatMap((f) => f.broar.filter((p) => inne(p[0], p[1]))),
    batar: [...batar.values()].filter(([, linje]) => linje.some((p) => inne(p[0], p[1]))),
  }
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
export const SAMMA_KM = 0.8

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

/** Texten om natten efter varje dag, till exempel "Natt 3 i tält". Vilar man dagen efter är det flera nätter på samma ställe. */
export function natter3D(linjer: readonly Dagslinje[]): Map<number, string> {
  const ut = new Map<number, string>()
  linjer.forEach(({ dag, vila }, i) => {
    if (vila) return
    const natter = [dag]
    for (let j = i + 1; linjer[j]?.vila; j++) natter.push(linjer[j].dag)
    const sover = natter.filter((d, j) => (d.etapp?.boende ? d.etapp.boende !== 'ingen' : i + j < linjer.length - 1)).map((d) => d.dag)
    if (sover.length === 0) return
    const hur = { stuga: ' i stuga', talt: ' i tält' }[dag.etapp?.boende as string] ?? ''
    ut.set(dag.dag, `Natt ${sover[0]}${sover.length > 1 ? `${sover.length > 2 ? ' till' : ' och'} ${sover[sover.length - 1]}` : ''}${hur}`)
  })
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

/** Går igenom linjen bit för bit: hur långt bort punkten ligger i km, och hur långt in på biten det är närmast (0 till 1). */
function varjeBit(p: Punkt, linje: readonly Punkt[], gor: (i: number, bort: number, t: number) => void) {
  const k = Math.cos((p[1] * Math.PI) / 180)
  for (let i = 1; i < linje.length; i++) {
    const [ax, ay] = [(linje[i - 1][0] - p[0]) * k, linje[i - 1][1] - p[1]]
    const [dx, dy] = [(linje[i][0] - p[0]) * k - ax, linje[i][1] - p[1] - ay]
    const t = Math.min(1, Math.max(0, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)))
    gor(i - 1, Math.hypot(ax + dx * t, ay + dy * t) * 111.32, t)
  }
}
/** Närmaste avståndet från en punkt till linjen, i km. */
function tillLinjen(p: Punkt, linje: readonly Punkt[]): number {
  let bast = Infinity
  varjeBit(p, linje, (_, bort) => (bast = Math.min(bast, bort)))
  return bast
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

/** Något man passerar en dag, och hur långt från dagens start det ligger. */
export interface Passage {
  km: number
  /** Samma plats som andel av dagen, 0 till 1. */
  andel: number
}
/** Går vägen förbi samma plats igen efter så här långt är det en gång till, i km. */
const IGEN_KM = 0.5

/** Gångerna dagen går förbi en plats, i den ordning man går. Går man ut och tillbaka samma väg är det två. */
function passager(punkt: Punkt, { linje, lage, vag }: Dagslinje, inom: number): Passage[] {
  const km = lage?.km ?? vag?.km ?? kmLangs(linje)
  const langd = km[km.length - 1]
  const ut: (Passage & { bort: number; sist: number })[] = []
  varjeBit(punkt, linje, (i, bort, t) => {
    if (bort >= inom) return
    const har = km[i] + (km[i + 1] - km[i]) * t
    const forra = ut.at(-1)
    if (forra && har - forra.sist < IGEN_KM) {
      forra.sist = har
      if (bort < forra.bort) Object.assign(forra, { km: har, andel: har / (langd || 1), bort })
    } else ut.push({ km: har, andel: har / (langd || 1), bort, sist: har })
  })
  return ut.map(({ km, andel }) => ({ km, andel }))
}

/** Det en dag går förbi, till exempel "3 broar" och "1 vadställe", med var längs dagen de ligger i den ordning man går. */
export function passerarPaDagen(platser: readonly Passerar3D[], dagslinje: Dagslinje): { sort: Passersort; ikon: IkonNamn; namn: string; text: string; passager: Passage[] }[] {
  return (Object.keys(PASSERAR) as Passersort[]).flatMap((sort) => {
    const har = platser.filter((p) => p.sort === sort && p.dagar.includes(dagslinje.dag.dag))
    const { ikon, namn, flera, inom } = PASSERAR[sort]
    const alla = har.flatMap((p) => passager(p.punkt, dagslinje, inom)).sort((a, b) => a.km - b.km)
    return har.length ? [{ sort, ikon, namn, text: `${har.length} ${har.length === 1 ? namn.toLowerCase() : flera}`, passager: alla }] : []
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

export interface Topp3D {
  namn: string
  punkt: Punkt
  /** Höjden i meter, 0 när kartdatan saknar den. */
  hojd: number
}
/** Topparna som heter det man söker på, de som börjar så först och sedan de högsta. Utan text inga. */
export function sokToppar(toppar: readonly Topp3D[], text: string): Topp3D[] {
  const sok = utanPrickar(text.trim())
  if (!sok) return []
  const borjar = (t: Topp3D) => (utanPrickar(t.namn).startsWith(sok) ? 0 : 1)
  return toppar
    .filter((t) => utanPrickar(t.namn).includes(sok))
    .sort((a, b) => borjar(a) - borjar(b) || b.hojd - a.hojd)
    .slice(0, MAX_TRAFFAR)
}

/** Var stugan ligger, till exempel "På turen" eller "12 km från leden". */
export function lagetext({ dagar, fran }: Pick<Stalle3D, 'dagar' | 'fran'>): string {
  if (dagar.length) return 'På turen'
  return fran < 1 ? 'Vid leden' : `${fran.toLocaleString('sv-SE', { maximumFractionDigits: 0 })} km från leden`
}

/**
 * Dagarna som man kan gå från ett ställe, utifrån dagen man har valt: dagen som börjar här, eller nästa dag när den valda
 * slutar här. Är hela turen vald och man kommer hit flera gånger är det flera, och då väljer man själv. Tom där turen
 * eller den valda delen av den slutar.
 */
export function dagarFran(linjer: readonly Dagslinje[], { punkt }: Pick<Stalle3D, 'punkt'>, vald: number | null): number[] {
  const vid = (p: Punkt) => avstandKm(p, punkt) < SAMMA_KM
  const borjar = linjer.filter((l) => !l.vila && vid(l.linje[0])).map((l) => l.dag.dag)
  const i = linjer.findIndex((l) => l.dag.dag === vald)
  if (i < 0 || borjar.includes(vald!)) return i < 0 ? borjar : [vald!]
  const { linje } = linjer[i]
  if (!vid(linje[linje.length - 1])) return borjar
  const nasta = linjer.slice(i + 1).find((l) => !l.vila)?.dag.dag
  return nasta !== undefined && borjar.includes(nasta) ? [nasta] : []
}

const uppraknade = (dagar: readonly number[], avLeden: boolean) => `${avLeden ? (dagar.length > 1 ? 'etapperna' : 'etapp') : dagar.length > 1 ? 'dagarna' : 'dag'} ${new Intl.ListFormat('sv').format(dagar.map(String))}`

/** Vad turen gör vid ett ställe, till exempel "Dag 4 slutar här, och dag 5 börjar här.". avLeden gäller en led innan turen finns. */
export function stalletext(linjer: readonly Dagslinje[], stalle: Stalle3D, avLeden: 'etapper' | 'dagar' | null = null): string {
  const turen = avLeden ? 'Leden' : 'Turen'
  if (!stalle.dagar.length) return stalle.fran < 1 ? `${turen} går förbi här.` : `Ligger ${stalle.fran.toLocaleString('sv-SE', { maximumFractionDigits: 0 })} km från leden. ${turen} går inte hit.`
  const vid = (p: Punkt) => avstandKm(p, stalle.punkt) < SAMMA_KM
  const gar = linjer.filter((l) => !l.vila)
  const nr = (l: Dagslinje) => l.dag.dag
  const slutar = gar.filter((l) => vid(l.linje[l.linje.length - 1])).map(nr)
  const borjar = gar.filter((l) => vid(l.linje[0])).map(nr)
  if (gar.length && borjar.includes(nr(gar[0])) && slutar.includes(nr(gar[gar.length - 1]))) return `${turen} börjar och slutar här.`
  const verb = (dagar: number[], ord: string) => `${uppraknade(dagar, avLeden === 'etapper')} ${ord} här`
  const text = [...(slutar.length ? [verb(slutar, 'slutar')] : []), ...(borjar.length ? [verb(borjar, 'börjar')] : [])].join(', och ')
  return text ? `${text[0].toUpperCase()}${text.slice(1)}.` : 'Ni stannar här.'
}
