// Hur man tar sig till leden: bilvägar, parkeringar, hållplatser, stationer och båtar ur OpenStreetMap. Filerna ligger i
// public/osm/anslutning och görs av scripts/osm/anslutning.py (se docs/kartlager.md). Rena funktioner utan karta och nät.
import type { IkonNamn } from '@/components/ikoner/Ikon'
import { avstandKm, type Dagslinje, type Punkt } from '@/moduler/turer/logik/karta'
import { kartplatser, packaUppLinje, PLATSSORTER, type Filplats, type Kartplats } from '@/moduler/turer/logik/kartlager'

/** 1 är stora vägar, 2 mellanstora, 3 små och 4 båtlinjer. */
export type Vagklass = 1 | 2 | 3 | 4

export interface Anslutningsfil {
  vagar: [klass: Vagklass, linjer: number[][]][]
  platser: Filplats[]
}

export function arAnslutningsfil(v: unknown): v is Anslutningsfil {
  const f = v as Anslutningsfil | null
  return typeof f === 'object' && f !== null && Array.isArray(f.platser) && Array.isArray(f.vagar) && f.vagar.every((r) => Array.isArray(r) && [1, 2, 3, 4].includes(r[0]) && Array.isArray(r[1]))
}

export interface Vaglinje {
  klass: Vagklass
  delar: Punkt[][]
}

export const vaglinjer = (fil: Anslutningsfil): Vaglinje[] => fil.vagar.map(([klass, linjer]) => ({ klass, delar: linjer.map(packaUppLinje) }))

/** Platserna i filen. De har egna id, så att de aldrig blandas ihop med platserna i lederutan. */
export const anslutningsplatser = (ruta: string, fil: Anslutningsfil): Kartplats[] => kartplatser(`anslutning/${ruta}`, { leder: [], linjer: [], platser: fil.platser })

/** Härifrån hämtas vägarna. Längre ut är rutorna för många, och vägarna skulle dölja terrängen. */
export const ZOOM_VAGAR = 8
const VAGZOOM: Record<Vagklass, number> = { 1: ZOOM_VAGAR, 2: 9, 3: 11.5, 4: 10 }

export const visarVag = (klass: Vagklass, zoom: number): boolean => zoom >= VAGZOOM[klass]

/** Linjens bredd i px: smal på håll och lite bredare nära. */
export function vagbredd(klass: Vagklass, zoom: number): number {
  const nara = zoom >= 12.5 ? 1 : 0
  return { 1: 1.75, 2: 1.25, 3: 1, 4: 1.25 }[klass] + nara
}

/** Så långt från turens linje visas det, i km. Till ett tåg eller en båt går man gärna längre. */
const NARA_KM = { parkering: 1.5, buss: 1.5, tag: 3, bat: 3 }

/** Ungefär en dag i taget. Längre ut visas bara det som ligger där turen börjar och slutar. */
export const ZOOM_LANGS_TUREN = 10.5

/** Turens första och sista punkt. */
export const turensAndar = (linjer: readonly (readonly Punkt[])[]): Punkt[][] => {
  const punkter = linjer.flat()
  return punkter.length > 0 ? [[punkter[0]], [punkter[punkter.length - 1]]] : []
}

/** Det som ligger nära turens egna linjer, så att kartan över etapperna inte fylls av annat. */
export function naraTuren(platser: readonly Kartplats[], linjer: readonly (readonly Punkt[])[]): Kartplats[] {
  return platser.filter((p) => {
    const max = NARA_KM[p.sort as keyof typeof NARA_KM]
    if (!max) return false
    const lat = max / 111
    const lng = lat / Math.cos((p.punkt[1] * Math.PI) / 180)
    return linjer.some((l) => l.some((q) => Math.abs(q[1] - p.punkt[1]) < lat && Math.abs(q[0] - p.punkt[0]) < lng && avstandKm(q, p.punkt) <= max))
  })
}

export interface Ankomst3D {
  punkt: Punkt
  ikon: IkonNamn
  namn: string
  /** Dagarna som går förbi. */
  dagar: number[]
  /** Ligger där turen börjar eller slutar. */
  vidAnde: boolean
}

/** Parkeringarna, hållplatserna, stationerna och båtarna nära turen i Visa i 3D. De närmast turens början och slut först. */
export function ankomster3D(linjer: readonly Dagslinje[], platser: readonly Kartplats[]): Ankomst3D[] {
  const gar = linjer.filter((l) => !l.vila)
  const vidAnde = new Set(naraTuren(platser, turensAndar(gar.map((l) => l.linje))).map((p) => p.id))
  const perDag = gar.map((l) => ({ dag: l.dag.dag, nara: new Set(naraTuren(platser, [l.linje]).map((p) => p.id)) }))
  return platser
    .map((p) => ({ punkt: p.punkt, ikon: p.sort as 'parkering' | 'tag' | 'buss' | 'bat', namn: p.namn ?? PLATSSORTER[p.sort].namn, dagar: perDag.filter((d) => d.nara.has(p.id)).map((d) => d.dag), vidAnde: vidAnde.has(p.id) }))
    .filter((p) => p.dagar.length > 0)
    .sort((a, b) => Number(b.vidAnde) - Number(a.vidAnde) || ORDNING.indexOf(a.ikon) - ORDNING.indexOf(b.ikon))
}

const ORDNING = ['parkering', 'tag', 'bat', 'buss']
/** Märkets bredd med luft, och hur långt under en siffra ett märke läggs när det annars hamnar bakom den, i px. */
const MARKE_PX = 24
const SIFFRA_PX = 32
const UNDER_PX = 38

/** En ruta på kartan i px. */
export interface Ruta {
  vanster: number
  hoger: number
  topp: number
  botten: number
}

export interface Placerad {
  plats: Kartplats
  /** Hur långt från sitt rätta ställe märket ritas, i px. */
  flytt: [x: number, y: number]
}

/**
 * Var märkena ritas. Det som ligger där turen börjar eller en dag slutar skulle hamna bakom siffran, så det läggs på
 * rad under den, högst ett av varje slag. Märken som annars ligger på varandra flyttas åt sidan eller väntar tills man
 * har zoomat in, och det gör också de som skulle hamna bakom ett platsnamn.
 */
export function placeraMarken(platser: readonly Kartplats[], siffror: readonly Punkt[], px: (p: Punkt) => { x: number; y: number }, namn: readonly Ruta[] = []): Placerad[] {
  const marken = siffror.map(px)
  const under = new Map<number, Kartplats[]>()
  const ut: Placerad[] = []
  const tagna: { x: number; y: number }[] = []
  const fri = (x: number, y: number) => tagna.every((t) => Math.abs(t.x - x) >= MARKE_PX || Math.abs(t.y - y) >= MARKE_PX)
  const halv = MARKE_PX / 2
  const bakomNamn = (x: number, y: number) => namn.some((r) => x + halv > r.vanster && x - halv < r.hoger && y + halv > r.topp && y - halv < r.botten)
  const egna: { plats: Kartplats; x: number; y: number }[] = []
  for (const plats of platser.toSorted((a, b) => ORDNING.indexOf(a.sort) - ORDNING.indexOf(b.sort))) {
    const { x, y } = px(plats.punkt)
    const i = marken.findIndex((m) => Math.hypot(m.x - x, m.y - y) < SIFFRA_PX)
    if (i < 0) egna.push({ plats, x, y })
    else if (!under.get(i)?.some((p) => p.sort === plats.sort)) under.set(i, [...(under.get(i) ?? []), plats])
  }
  for (const [i, rad] of under) {
    rad.forEach((plats, j) => {
      const mal = { x: marken[i].x + (j - (rad.length - 1) / 2) * MARKE_PX, y: marken[i].y + UNDER_PX }
      if (!fri(mal.x, mal.y)) return
      tagna.push(mal)
      const p = px(plats.punkt)
      ut.push({ plats, flytt: [mal.x - p.x, mal.y - p.y] })
    })
  }
  for (const { plats, x, y } of egna) {
    const dx = [0, MARKE_PX, -MARKE_PX].find((d) => fri(x + d, y) && !bakomNamn(x + d, y))
    if (dx === undefined) continue
    tagna.push({ x: x + dx, y })
    ut.push({ plats, flytt: [dx, 0] })
  }
  return ut
}
