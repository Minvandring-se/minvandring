/**
 * Jämför två eller tre saker av samma sort: produkter ur katalogen (i Utrustningskatalogen och Mitt förråd) eller påsar ur
 * matkatalogen. Här står vilka saker som får jämföras, hur ett val ändras, hur det sparas i sessionStorage, vilka rader
 * jämförelsen visar och vilket värde som är bäst på en rad. Komponenterna i src/components/jamfor bara visar.
 */
import { formateraVikt, kategoriFor, underkategoriFor, egenskaperFor, visaEgenskaper } from '@/moduler/utrustning'
import { formateraKcal, kcalPer100g, allergentext, formateraNaring, NARINGSETIKETT, NARINGSORDNING, type Naring100, type Allergen, type FlerAllergen } from '@/moduler/mat'
import { allaOrdFinns } from '@/lib/sok'
import type { Katalogprodukt, Matprodukt } from '@/lib/typer'

/** Högst så många saker jämförs åt gången. */
export const MAX_JAMFOR = 3
/** Nyckeln i sessionStorage. */
export const LAGRING = 'minvandring.jamfor'
export const INTE_ANGETT = 'Inte angett'

export type Jamforsort = { typ: 'produkt'; kategori: string; underkategori: string } | { typ: 'pase' } | { typ: 'vara' } | { typ: 'livsmedel' }

/** En sak i valet: id är produktens eller påsens id. Namnet och sorten räcker för listen och för att kontrollera sorten. */
export interface Jamforsak {
  id: string
  namn: string
  sort: Jamforsort
}

/** En produkt som sak i valet, från katalogen eller från en sak i förrådet. */
export function produktTillSak(p: { id: string; marke: string; modell: string; version: string | null; kategori: string; underkategori: string }): Jamforsak {
  return { id: p.id, namn: [`${p.marke} ${p.modell}`, p.version].filter(Boolean).join(', '), sort: { typ: 'produkt', kategori: p.kategori, underkategori: p.underkategori } }
}

/** En påse som sak i valet. */
export function paseTillSak(p: { id: string; marke: string; namn: string }): Jamforsak {
  return { id: p.id, namn: `${p.marke} ${p.namn}`, sort: { typ: 'pase' } }
}

/** En butiksvara som sak i valet. */
export function varaTillSak(v: { id: string; marke: string; namn: string }): Jamforsak {
  return { id: v.id, namn: `${v.marke} ${v.namn}`, sort: { typ: 'vara' } }
}

/** Ett livsmedel som sak i valet. id är livsmedelsnumret som text. */
export function livsmedelTillSak(l: { nummer: number; namn: string }): Jamforsak {
  return { id: String(l.nummer), namn: l.namn, sort: { typ: 'livsmedel' } }
}

/** Om två saker är av samma sort: samma kategori och underkategori, eller båda påsar, butiksvaror eller livsmedel. */
export function sammaSort(a: Jamforsort, b: Jamforsort): boolean {
  if (a.typ !== 'produkt' || b.typ !== 'produkt') return a.typ === b.typ
  return a.kategori === b.kategori && a.underkategori === b.underkategori
}

/** Sortens namn i plural med liten bokstav, till exempel "tält" eller "påsar". */
export function sortnamn(sort: Jamforsort): string {
  if (sort.typ === 'pase') return 'påsar'
  if (sort.typ === 'vara') return 'butiksvaror'
  if (sort.typ === 'livsmedel') return 'livsmedel'
  const under = underkategoriFor(sort.kategori, sort.underkategori)
  return (under?.etikett ?? kategoriFor(sort.kategori).etikett).toLowerCase()
}

export type Tillagg =
  | { typ: 'tillagd'; val: Jamforsak[] }
  | { typ: 'finns' }
  | { typ: 'annan_sort'; text: string }
  /** Alla platser är tagna. Appen frågar vilken som ska ersättas, med ersatt. */
  | { typ: 'fullt' }

/** Lägger till en sak i valet, om den får plats och är av samma sort. Ingenting försvinner när det inte går. */
export function laggTill(val: readonly Jamforsak[], ny: Jamforsak): Tillagg {
  if (val.some((s) => s.id === ny.id)) return { typ: 'finns' }
  const forsta = val[0]
  if (forsta && !sammaSort(forsta.sort, ny.sort))
    return { typ: 'annan_sort', text: `Du jämför ${sortnamn(forsta.sort)}. Bara samma sort kan jämföras, så ta bort det du har valt för att jämföra ${sortnamn(ny.sort)}.` }
  if (val.length >= MAX_JAMFOR) return { typ: 'fullt' }
  return { typ: 'tillagd', val: [...val, ny] }
}

/**
 * Valet när man trycker på Jämför i en saks vy, som öppnar jämförelsen direkt: saken läggs till det man redan har valt om
 * det är en av samma sort. Annars börjar en ny jämförelse med saken, så att man aldrig fastnar i ett gammalt val.
 */
export function borjaMed(val: readonly Jamforsak[], ny: Jamforsak): Jamforsak[] {
  if (val.some((s) => s.id === ny.id)) return [...val]
  const svar = laggTill(val, ny)
  return svar.typ === 'tillagd' ? svar.val : [ny]
}

/** Ersätter en vald sak med en ny på samma plats. Är den nya redan vald, eller av en annan sort, ändras ingenting. */
export function ersatt(val: readonly Jamforsak[], gammal: string, ny: Jamforsak): Jamforsak[] {
  if (val.some((s) => s.id === ny.id)) return [...val]
  const ovriga = val.filter((s) => s.id !== gammal)
  if (ovriga.some((s) => !sammaSort(s.sort, ny.sort))) return [...val]
  return val.map((s) => (s.id === gammal ? ny : s))
}

export function taBort(val: readonly Jamforsak[], id: string): Jamforsak[] {
  return val.filter((s) => s.id !== id)
}

function arSort(x: unknown): x is Jamforsort {
  if (typeof x !== 'object' || x === null) return false
  const s = x as Record<string, unknown>
  if (s.typ === 'pase' || s.typ === 'vara' || s.typ === 'livsmedel') return true
  return s.typ === 'produkt' && typeof s.kategori === 'string' && typeof s.underkategori === 'string'
}

/** Läser valet ur sessionStorage. Det som inte går att läsa, eller inte hänger ihop, blir ett tomt val. */
export function lasVal(text: string | null): Jamforsak[] {
  if (!text) return []
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return []
  }
  if (!Array.isArray(data)) return []
  const val: Jamforsak[] = []
  for (const x of data.slice(0, MAX_JAMFOR)) {
    if (typeof x !== 'object' || x === null) return []
    const s = x as Record<string, unknown>
    if (typeof s.id !== 'string' || typeof s.namn !== 'string' || !arSort(s.sort)) return []
    val.push({ id: s.id.slice(0, 100), namn: s.namn.slice(0, 200), sort: s.sort })
  }
  if (new Set(val.map((s) => s.id)).size < val.length || val.some((s) => !sammaSort(s.sort, val[0].sort))) return []
  return val
}

export interface Jamforrad {
  etikett: string
  /** Ett värde per kolumn. */
  varden: string[]
  /** Samma värde i alla kolumner. Raden visas då svagare. */
  lika: boolean
  /** Kolumnerna som är bäst på raden och märket de får, till exempel "Lättast". Flera när de delar det bästa värdet. */
  basta: { kolumner: number[]; marke: string } | null
}

type Riktning = 'lagst' | 'hogst'

/** Kolumnerna som är bäst: lägst eller högst värde. Ingen när ett värde saknas eller alla är lika. */
export function bastaKolumner(varden: readonly (number | null)[], riktning: Riktning): number[] {
  const kanda = varden.filter((v) => v !== null)
  if (kanda.length < varden.length || new Set(kanda).size < 2) return []
  const bast = riktning === 'lagst' ? Math.min(...kanda) : Math.max(...kanda)
  return varden.flatMap((v, i) => (v === bast ? [i] : []))
}

function rad(etikett: string, texter: readonly (string | null)[], basta?: { varden: (number | null)[]; riktning: Riktning; marke: string }): Jamforrad {
  const varden = texter.map((t) => t ?? INTE_ANGETT)
  const kolumner = basta ? bastaKolumner(basta.varden, basta.riktning) : []
  return { etikett, varden, lika: new Set(varden).size === 1, basta: basta && kolumner.length > 0 ? { kolumner, marke: basta.marke } : null }
}

const pris = (kr: number | null) => (kr ? `${kr.toLocaleString('sv-SE')} kr` : null)

/** En egen sak ur förrådet att jämföra med: produkten den kommer från och ens egen vikt. */
export interface EgenAttJamfora {
  produkt: Katalogprodukt
  vikt_g: number | null
}

/** Ens egna saker av samma sort, i bokstavsordning och varje produkt en gång. Bara de som passar sökningen och inte redan är valda. */
export function egnaAvSorten(rader: readonly { vikt_g: number | null; produkter: Katalogprodukt | null }[], sort: Jamforsort, utan: readonly string[], sok: string): EgenAttJamfora[] {
  const egna = new Map<string, EgenAttJamfora>()
  for (const { produkter: p, vikt_g } of rader) {
    if (!p || egna.has(p.id) || utan.includes(p.id)) continue
    const sak = produktTillSak(p)
    if (sammaSort(sak.sort, sort) && allaOrdFinns(sak.namn, sok)) egna.set(p.id, { produkt: p, vikt_g })
  }
  return [...egna.values()].sort((a, b) => produktTillSak(a.produkt).namn.localeCompare(produktTillSak(b.produkt).namn, 'sv'))
}

/** Ett förslag ur förrådet att jämföra med, och vad det väger. */
export interface Jamforforslag {
  sak: Jamforsak
  vikt_g: number | null
}

/**
 * Förslagen i en saks vy: de av ens andra saker av samma sort som ligger närmast i vikt, så många som får plats i
 * jämförelsen. Varje produkt en gång, och de utan vikt sist.
 */
export function forslagAttJamfora(sak: Jamforsak, vikt_g: number | null, egna: readonly Jamforforslag[]): Jamforforslag[] {
  const andra = new Map<string, Jamforforslag>()
  for (const e of egna) if (e.sak.id !== sak.id && !andra.has(e.sak.id) && sammaSort(e.sak.sort, sak.sort)) andra.set(e.sak.id, e)
  const avstand = (e: Jamforforslag) => (e.vikt_g === null ? Infinity : Math.abs(e.vikt_g - (vikt_g ?? 0)))
  return [...andra.values()].sort((a, b) => (avstand(a) === avstand(b) ? a.sak.namn.localeCompare(b.sak.namn, 'sv') : avstand(a) - avstand(b))).slice(0, MAX_JAMFOR - 1)
}

/**
 * Ens egna vikter per produkt, för sakerna i förrådet där vikten skiljer sig från katalogens. Har man produkten flera
 * gånger med olika egna vikter går det inte att veta vilken som jämförs, och då gäller katalogens.
 */
export function egnaVikter(saker: readonly { produkt_id: string; vikt_g: number | null }[], produkter: ReadonlyMap<string, Pick<Katalogprodukt, 'packvikt_g'>>): Map<string, number> {
  const olika = new Map<string, Set<number>>()
  for (const s of saker) {
    const produkt = produkter.get(s.produkt_id)
    if (!produkt || s.vikt_g === null || s.vikt_g === produkt.packvikt_g) continue
    olika.set(s.produkt_id, (olika.get(s.produkt_id) ?? new Set<number>()).add(s.vikt_g))
  }
  return new Map([...olika].filter(([, vikter]) => vikter.size === 1).map(([id, vikter]) => [id, [...vikter][0]]))
}

/**
 * Raderna för produkterna: vikt först, sedan pris om någon av dem har ett, och sedan egenskaperna för underkategorin
 * i den ordning de står där. En egenskap som ingen av dem har visas inte. Ens egen vikt går före katalogens.
 */
export function produktrader(produkter: readonly Katalogprodukt[], egna: ReadonlyMap<string, number> = new Map()): Jamforrad[] {
  const vikt = (p: Katalogprodukt) => egna.get(p.id) ?? p.packvikt_g
  const vikttext = (p: Katalogprodukt) => {
    const g = vikt(p)
    return g === null ? null : `${formateraVikt(g)}${egna.has(p.id) ? ', din vikt' : ''}`
  }
  const rader = [rad('Vikt', produkter.map(vikttext), { varden: produkter.map(vikt), riktning: 'lagst', marke: 'Lättast' })]
  if (produkter.some((p) => p.pris_sek_ca)) rader.push(rad('Pris', produkter.map((p) => pris(p.pris_sek_ca))))
  const egenskaper = produkter.map((p) => new Map(visaEgenskaper(p.underkategori, p.egenskaper).map((e) => [e.nyckel, e])))
  for (const e of egenskaperFor(produkter[0]?.underkategori ?? '')) {
    const varden = egenskaper.map((m) => m.get(e.nyckel))
    const forsta = varden.find((v) => v)
    if (forsta) rader.push(rad(forsta.etikett, varden.map((v) => v?.varde ?? null)))
  }
  return rader
}

const vatten = (p: Matprodukt) => (p.tillagning_vatten === 'inget' ? 'Inget' : p.vatten_ml ? `${p.vatten_ml} ml` : null)
const protein = (p: Matprodukt) => (p.protein_g === null ? null : `${p.protein_g.toLocaleString('sv-SE')} g`)

/** Raderna för påsarna: vikt, energi, kcal per 100 g, protein, vatten och allergener. */
export function pasrader(pasar: readonly Matprodukt[]): Jamforrad[] {
  const per100 = pasar.map((p) => kcalPer100g(p.kcal, p.vikt_torr_g))
  return [
    rad('Vikt', pasar.map((p) => formateraVikt(p.vikt_torr_g)), { varden: pasar.map((p) => p.vikt_torr_g), riktning: 'lagst', marke: 'Lättast' }),
    rad('Energi', pasar.map((p) => formateraKcal(p.kcal))),
    rad('Kcal per 100 g', per100.map((k) => (k === null ? null : `${k} kcal`)), { varden: per100, riktning: 'hogst', marke: 'Mest energi' }),
    rad('Protein', pasar.map(protein)),
    rad('Vatten', pasar.map(vatten)),
    rad('Allergener', pasar.map((p) => (p.allergener === null ? null : allergentext(p)))),
  ]
}

/** Det som jämförs för en butiksvara eller ett livsmedel: näringen per 100 g och allergenerna. */
export interface Naringsdata {
  naring: Naring100
  allergener: readonly Allergen[] | null
  fler_allergener: readonly FlerAllergen[] | null
}

/**
 * Raderna för butiksvaror eller livsmedel: näringen per 100 g i ordningen energi, protein, fett, kolhydrater,
 * fiber, socker, salt och vatten, och sist allergenerna. Ett värde som ingen av dem har visas inte. Den med mest energi
 * och den med mest protein får var sitt märke.
 */
export function naringsjamforelse(varor: readonly Naringsdata[]): Jamforrad[] {
  const marke: Partial<Record<keyof Naring100, string>> = { kcal: 'Mest energi', protein: 'Mest protein' }
  const allergener = (n: Naringsdata) =>
    n.allergener === null ? null : allergentext({ allergener: [...n.allergener], fler_allergener: n.fler_allergener && [...n.fler_allergener] })
  const rader: Jamforrad[] = []
  for (const k of NARINGSORDNING) {
    const varden = varor.map((v) => v.naring[k])
    if (varden.every((v) => v === null)) continue
    const etikett = k === 'kcal' ? 'Energi per 100 g' : `${NARINGSETIKETT[k]} per 100 g`
    const m = marke[k]
    rader.push(rad(etikett, varden.map((v) => (v === null ? null : formateraNaring(k, v))), m ? { varden, riktning: 'hogst', marke: m } : undefined))
  }
  rader.push(rad('Allergener', varor.map(allergener)))
  return rader
}
