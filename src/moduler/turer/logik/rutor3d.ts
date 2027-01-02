// Rutnätet bakom Visa i 3D. Hela fjällen har ett gemensamt nät av rutor i fyra skärpor, och kartan runt en tur sätts ihop
// av dem. Rutorna ligger i public/3d och görs av scripts/terrang/kart3d.py, som också skriver rutor3d.json. Rena funktioner.
import type { Dagslinje } from '@/moduler/turer/logik/karta'
import type { Rutfil } from '@/moduler/turer/logik/terrang3d'
import finns from '@/moduler/turer/logik/rutor3d.json'

/** En skärpa: rutans bredd och höjd i grader, och hur många höjdvärden den har. Bilden är dubbelt så skarp. */
interface Niva {
  lng: number
  lat: number
  bredd: number
  hojd: number
}

/** Från ungefär 60 meter mellan höjdvärdena till 240, och sist omlandet. Samma som NIVAER i skriptet. */
export const NIVAER: readonly Niva[] = [
  { lng: 0.5, lat: 0.25, bredd: 384, hojd: 448 },
  { lng: 1, lat: 0.5, bredd: 384, hojd: 448 },
  { lng: 2, lat: 1, bredd: 384, hojd: 448 },
  { lng: 2, lat: 1, bredd: 192, hojd: 224 },
]
export const OMLANDSNIVA = 3
/** Rutorna med namn är lika stora som de på nivå 2. */
const NAMNNIVA = 2
/** Och rutorna med vattendrag som de på nivå 1. */
const VATTENNIVA = 1

/** En rektangel i nätet: höjdvärdena från x till x + bredd och från y till y + hojd, räknade från nordväst. */
export interface Fonster {
  niva: number
  x: number
  y: number
  bredd: number
  hojd: number
  /** [väst, syd, öst, nord] */
  ram: [number, number, number, number]
}
/** Området runt en tur, och omlandet runt det. */
export interface Omrade3D extends Fonster {
  omland: Fonster
}

/** Rutorna som finns på varje nivå, med ett märke som ändras när rutan görs om. */
export type Rutlista = Record<string, Record<string, string>>

/** Så långt utanför turen når området, i km, och så stort är det minst, så att stugorna och fjällen runt om kommer med. */
const RUNT_KM = 15
const MINST_KM = 60
/** Så långt från kanten måste turen hålla sig. */
const KANT_KM = 1
/** Fler höjdvärden än så blir tungt för en telefon, och då används en grövre skärpa. */
const MAX_VARDEN = 2_600_000
const MAX_SIDA = 2048
/** Så stor del av området får kapas i taget för att slippa rutor som saknas. */
const MAX_KAPAT = 0.3
const KM_PER_GRAD = 111.32

const kmPerLng = (lat: number) => KM_PER_GRAD * Math.cos((lat * Math.PI) / 180)

/** Fönstret på en nivå som täcker en ram, avrundat utåt till hela värden. */
export function fonster(niva: number, [v, s, o, n]: Fonster['ram']): Fonster {
  const { lng, lat, bredd, hojd } = NIVAER[niva]
  const [px, py] = [bredd / lng, hojd / lat]
  // Avrundningen tål att ett halvt grads steg inte blir exakt.
  const [x, x2, y, y2] = [Math.floor(v * px + 1e-6), Math.ceil(o * px - 1e-6), Math.floor(-n * py + 1e-6), Math.ceil(-s * py - 1e-6)]
  return { niva, x, y, bredd: x2 - x, hojd: y2 - y, ram: [x / px, -y2 / py, x2 / px, -y / py] }
}

/** Rutorna som en ram går över, som kolumn och rad. */
export function rutorI(niva: number, [v, s, o, n]: Fonster['ram']): [kolumn: number, rad: number][] {
  const { lng, lat } = NIVAER[niva]
  const ut: [number, number][] = []
  for (let k = Math.floor(v / lng + 1e-6); k < o / lng - 1e-6; k++) for (let r = Math.floor(s / lat + 1e-6); r < n / lat - 1e-6; r++) ut.push([k, r])
  return ut
}

/** Om det finns skarpa rutor överallt där turen går, med lite marginal. */
function finnsLangs(linjer: readonly Dagslinje[], utat: (ram: Fonster['ram']) => Fonster['ram'], lista: Rutlista): boolean {
  const sedda = new Set<string>()
  for (const { linje } of linjer) {
    for (let i = 0; i < linje.length; i++) {
      const [[ax, ay], [bx, by]] = [linje[i], linje[Math.min(i + 1, linje.length - 1)]]
      for (const [k, r] of rutorI(0, utat([Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)]))) sedda.add(`${k}_${r}`)
    }
  }
  return [...sedda].every((ruta) => lista[0]?.[ruta])
}

/**
 * Ramen minskad så att rutor som saknas i kanten inte kommer med. De som ligger innanför turens egna hörn blir kvar, och där
 * används omlandet, så att också en lång led som går på snedden fungerar.
 */
function tackt(ram: Fonster['ram'], turen: Fonster['ram'], lista: Rutlista): Fonster['ram'] {
  const { lng, lat } = NIVAER[0]
  const ut: Fonster['ram'] = [...ram]
  for (;;) {
    const val = rutorI(0, ut)
      .filter(([k, r]) => !lista[0]?.[`${k}_${r}`])
      .flatMap(([k, r]) => [
        { kant: 0, till: (k + 1) * lng, gar: (k + 1) * lng <= turen[0], pris: ((k + 1) * lng - ut[0]) / (ut[2] - ut[0]) },
        { kant: 1, till: (r + 1) * lat, gar: (r + 1) * lat <= turen[1], pris: ((r + 1) * lat - ut[1]) / (ut[3] - ut[1]) },
        { kant: 2, till: k * lng, gar: k * lng >= turen[2], pris: (ut[2] - k * lng) / (ut[2] - ut[0]) },
        { kant: 3, till: r * lat, gar: r * lat >= turen[3], pris: (ut[3] - r * lat) / (ut[3] - ut[1]) },
      ])
      .filter((v) => v.gar)
      .sort((a, b) => a.pris - b.pris)[0]
    if (!val || val.pris > MAX_KAPAT) return ut
    ut[val.kant] = val.till
  }
}

/** Området runt turen, i den skarpaste nivå som telefonen klarar. null när en del av turen ligger där det inte finns rutor. */
export function omradeForTuren(linjer: readonly Dagslinje[], lista: Rutlista = finns): Omrade3D | null {
  if (!linjer.some((l) => !l.vila)) return null
  let [v, s, o, n] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const { linje } of linjer) {
    for (const [lng, lat] of linje) {
      v = Math.min(v, lng)
      o = Math.max(o, lng)
      s = Math.min(s, lat)
      n = Math.max(n, lat)
    }
  }
  if (![v, s, o, n].every(Number.isFinite)) return null
  const perLng = kmPerLng((s + n) / 2)
  const utat = ([a, b, c, d]: Fonster['ram'], kx: number, ky: number): Fonster['ram'] => [a - kx / perLng, b - ky / KM_PER_GRAD, c + kx / perLng, d + ky / KM_PER_GRAD]
  if (!finnsLangs(linjer, (ram) => utat(ram, KANT_KM, KANT_KM), lista)) return null
  const runt = (km: number) => Math.max(RUNT_KM, (MINST_KM - km) / 2)
  const turen: Fonster['ram'] = [v, s, o, n]
  const ram = tackt(utat(turen, runt((o - v) * perLng), runt((n - s) * KM_PER_GRAD)), utat(turen, KANT_KM, KANT_KM), lista)
  const omrade = [0, 1, 2].map((niva) => fonster(niva, ram)).find((f) => f.bredd * f.hojd <= MAX_VARDEN && Math.max(f.bredd, f.hojd) <= MAX_SIDA)
  if (!omrade) return null
  const [bredd, hojd] = [(ram[2] - ram[0]) * perLng, (ram[3] - ram[1]) * KM_PER_GRAD]
  // Omlandet når så långt att det försvinner i diset, också när man ser hela turen.
  const ut = Math.min(Math.max(1.85 * Math.max(bredd, hojd), 130), 250)
  const [cx, cy] = [(ram[0] + ram[2]) / 2, (ram[1] + ram[3]) / 2]
  return { ...omrade, omland: fonster(OMLANDSNIVA, [cx - ut / perLng, cy - ut / KM_PER_GRAD, cx + ut / perLng, cy + ut / KM_PER_GRAD]) }
}

/** Märket i adressen gör att telefonen kan spara rutan länge och ändå hämtar en ny när rutan har gjorts om. */
const adress = (mapp: string | number, ruta: string, marke: string, typ: string) => `/3d/${mapp}/${ruta}.${typ}?v=${marke}`

/** Rutorna med höjder i ett fönster. De som saknas, långt ut till havs, hoppas över. */
export function hojdfiler(f: Fonster, lista: Rutlista = finns): Rutfil[] {
  const { bredd, hojd } = NIVAER[f.niva]
  return rutorI(f.niva, f.ram).flatMap(([k, r]) => {
    const marke = lista[f.niva]?.[`${k}_${r}`]
    return marke ? [{ adress: adress(f.niva, `${k}_${r}`, marke, 'bin'), x: k * bredd - f.x, y: -(r + 1) * hojd - f.y, bredd, hojd }] : []
  })
}

/**
 * Bilderna i ett fönster. Bilden på nästa nivå är lika skarp som höjderna på den här, och det räcker för små skärmar. skala
 * är hur många bildpunkter bilden har per höjdvärde.
 */
export function bildfiler(f: Fonster, skarp: boolean, lista: Rutlista = finns): { skala: number; filer: Rutfil[] } {
  const niva = skarp || f.niva === OMLANDSNIVA ? f.niva : f.niva + 1
  const skala = niva === f.niva ? 2 : 1
  const { lng, lat } = NIVAER[f.niva]
  const stor = NIVAER[niva]
  const [bredd, hojd] = [(stor.lng / lng) * NIVAER[f.niva].bredd * skala, (stor.lat / lat) * NIVAER[f.niva].hojd * skala]
  const filer = rutorI(niva, f.ram).flatMap(([k, r]) => {
    const marke = lista[niva]?.[`${k}_${r}`]
    return marke ? [{ adress: adress(niva, `${k}_${r}`, marke, 'webp'), x: k * bredd - f.x * skala, y: -(r + 1) * hojd - f.y * skala, bredd, hojd }] : []
  })
  return { skala, filer }
}

const filerna = (mapp: string, niva: number, f: Fonster, lista: Rutlista) => rutorI(niva, f.ram).flatMap(([k, r]) => (lista[mapp]?.[`${k}_${r}`] ? [adress(mapp, `${k}_${r}`, lista[mapp][`${k}_${r}`], 'json')] : []))
/** Filerna med namn, broar och båtar. */
export const namnfiler = (f: Fonster, lista: Rutlista = finns): string[] => filerna('namn', NAMNNIVA, f, lista)
/** Filerna med älvar och bäckar. */
export const vattenfiler = (f: Fonster, lista: Rutlista = finns): string[] => filerna('vatten', VATTENNIVA, f, lista)

/** Fönstrets mått och mitt i km från områdets mitt, där kartan har sitt origo. */
export function mattKm(f: Fonster, { ram }: Fonster): { bredd: number; hojd: number; mitt: [number, number] } {
  const perLng = kmPerLng((ram[1] + ram[3]) / 2)
  return {
    bredd: (f.ram[2] - f.ram[0]) * perLng,
    hojd: (f.ram[3] - f.ram[1]) * KM_PER_GRAD,
    mitt: [((f.ram[0] + f.ram[2] - ram[0] - ram[2]) / 2) * perLng, ((ram[1] + ram[3] - f.ram[1] - f.ram[3]) / 2) * KM_PER_GRAD],
  }
}

/** Bilderna i full skärpa, tio meter per bildpunkt. Fyra per ruta på nivå 0, och de hämtas först när man tittar nära. */
export const SKARPRUTA = { lng: 0.25, lat: 0.125, bredd: 1152, hojd: 1344 } as const

/** En av dem. x och y räknas från den nordvästra rutan i området. */
export interface Skarpruta {
  x: number
  y: number
  adress: string
}

/**
 * Ett steg i de skarpa rutornas nät, från områdets nordvästra hörn: start är hörnets läge i den första rutan och matt är
 * hur många rutor området är brett och högt.
 */
export function skarpnat({ ram: [v, s, o, n] }: Fonster): { kolumn: number; rad: number; start: [number, number]; matt: [number, number] } {
  const { lng, lat } = SKARPRUTA
  // Raden räknas söderifrån, som i de andra rutorna.
  const [kolumn, rad] = [Math.floor(v / lng + 1e-6), Math.ceil(n / lat - 1e-6) - 1]
  return { kolumn, rad, start: [v / lng - kolumn, rad + 1 - n / lat], matt: [(o - v) / lng, (n - s) / lat] }
}

/**
 * De skarpa rutorna närmast en punkt, den närmaste först. u och v är punkten på kartan, 0 till 1 från nordväst. Det är högst
 * bredd gånger hojd rutor intill varandra, så att de får var sin plats på grafikkortet.
 */
export function skarpaRutor(f: Fonster, [u, v]: readonly [number, number], [bredd, hojd]: readonly [number, number], lista: Rutlista = finns): Skarpruta[] {
  const { kolumn, rad, start, matt } = skarpnat(f)
  const [cx, cy] = [start[0] + u * matt[0], start[1] + v * matt[1]]
  const [x0, y0] = [Math.round(cx - bredd / 2), Math.round(cy - hojd / 2)]
  const ut: (Skarpruta & { bort: number })[] = []
  for (let y = Math.max(0, y0); y < Math.min(y0 + hojd, start[1] + matt[1] - 1e-6); y++) {
    for (let x = Math.max(0, x0); x < Math.min(x0 + bredd, start[0] + matt[0] - 1e-6); x++) {
      const [k, r] = [kolumn + x, rad - y]
      const marke = lista.skarp?.[`${Math.floor(k / 2)}_${Math.floor(r / 2)}`]
      if (marke) ut.push({ x, y, adress: adress('skarp', `${k}_${r}`, marke, 'webp'), bort: Math.hypot(x + 0.5 - cx, y + 0.5 - cy) })
    }
  }
  return ut.sort((a, b) => a.bort - b.bort).map(({ x, y, adress }) => ({ x, y, adress }))
}

/** Om telefonen och nätet orkar med den skarpa bilden. Det som webbläsaren inte berättar räknas som att det går bra. */
export function orkarSkarpt({ textur, minne, sparar, nat }: { textur: number; minne?: number; sparar?: boolean; nat?: string }): boolean {
  return textur >= 8192 && (minne ?? 8) >= 4 && !sparar && !['slow-2g', '2g', '3g'].includes(nat ?? '4g')
}
