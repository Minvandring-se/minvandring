// Packlistan i en tur: det gruppen behöver gemensamt, vem som tar med vad och dubbletter. Rena funktioner utan databas.
import { formateraPatroner, gasbehov, patronforslag, patronvikt } from '@/moduler/mat'
import { formateraVikt, KATEGORIER, type SakVarden } from '@/moduler/utrustning'
import type { Forradssak, PackradRad, PackstatusRad } from '@/lib/typer'
import type { Packrad, Typ } from './vikt'
import { uppraknade } from '@/lib/texter'

/**
 * Sorter där en grupp oftast klarar sig med en: två rader av samma sort ger frågan om båda behövs.
 * Nyckeln är underkategorin i förrådet. Brännare och kompletta kök räknas som samma sort.
 */
const SORTER: Record<string, { sort: string; etikett: string }> = {
  talt: { sort: 'talt', etikett: 'tält' },
  tarp: { sort: 'tarp', etikett: 'tarp' },
  brannare: { sort: 'kok', etikett: 'kök' },
  komplett_kok: { sort: 'kok', etikett: 'kök' },
  filter: { sort: 'filter', etikett: 'vattenfilter' },
  forband: { sort: 'forband', etikett: 'förbandslåda' },
  karta: { sort: 'karta', etikett: 'karta och kompass' },
  lagning: { sort: 'lagning', etikett: 'lagningssats' },
  yxa: { sort: 'yxa', etikett: 'yxa eller såg' },
  snospade: { sort: 'snospade', etikett: 'snöspade' },
}

export interface Dubblett {
  sort: string
  /** Sorten i löptext, till exempel "kök". */
  etikett: string
  rader: PackradRad[]
}

/**
 * Sorter som flera i gruppen tar med, där en oftast räcker. Gäller rader som ska med och som inte är något alla ska ha.
 * En sort visas så länge någon av raderna inte har svaret att alla behövs (dubblett_ok).
 */
export function dubbletter(rader: readonly PackradRad[]): Dubblett[] {
  const grupper = new Map<string, Dubblett>()
  for (const r of rader) {
    const s = r.underkategori ? SORTER[r.underkategori] : undefined
    if (!s || !r.med || r.alla) continue
    const g = grupper.get(s.sort) ?? { sort: s.sort, etikett: s.etikett, rader: [] }
    g.rader.push(r)
    grupper.set(s.sort, g)
  }
  return [...grupper.values()].filter((g) => {
    const antal = g.rader.reduce((n, r) => n + Math.max(1, r.antal), 0)
    return antal >= 2 && g.rader.some((r) => !r.dubblett_ok)
  })
}

export interface Forslag {
  namn: string
  kategori: string
  underkategori: string
  typ: Typ
  /** En rad under förslaget, till exempel varför gasen räcker. */
  hjalp?: string
  /** Vikten när förslaget vet den, till exempel fulla gaspatroner. */
  vikt_g?: number
}

/** Det en grupp brukar behöva gemensamt. Det man väljer blir gemensamma rader utan bärare. */
export const FORSLAG_GEMENSAMT: readonly Forslag[] = [
  { namn: 'Tält', kategori: 'talt', underkategori: 'talt', typ: 'ryggsack' },
  { namn: 'Kök', kategori: 'kok', underkategori: 'brannare', typ: 'ryggsack' },
  { namn: 'Gas', kategori: 'kok', underkategori: 'bransle', typ: 'forbrukas' },
  { namn: 'Vattenfilter', kategori: 'vatten', underkategori: 'filter', typ: 'ryggsack' },
  { namn: 'Förbandslåda', kategori: 'medicin', underkategori: 'forband', typ: 'ryggsack' },
  { namn: 'Karta och kompass', kategori: 'sakerhet', underkategori: 'karta', typ: 'ryggsack' },
  { namn: 'Lagningssats', kategori: 'verktyg', underkategori: 'lagning', typ: 'ryggsack' },
]

/** Förslagen som turen inte redan har en rad för, med samma underkategori (kök räknas som kök oavsett sort). */
export function forslagSomSaknas(rader: readonly PackradRad[]): Forslag[] {
  const finns = new Set(rader.filter((r) => r.med && r.underkategori).map((r) => sortFor(r.underkategori!)))
  return FORSLAG_GEMENSAMT.filter((f) => !finns.has(sortFor(f.underkategori)))
}

/**
 * Gasförslaget med patronerna som räcker till turen på sommaren enligt Primus, till exempel "Gas, 2 × 230 g".
 * Samma räkning som Gas till köket. Utan personer eller dagar, eller med fler än åtta patroner, står
 * förslaget kvar som Gas. En vintertur räknas med snösmältning.
 */
export function medGas(forslag: readonly Forslag[], personer: number, dagar: number, vinter = false): Forslag[] {
  const patroner = patronforslag(gasbehov(personer, dagar, vinter ? 'vinter' : 'sommar'))
  if (!patroner || patroner.length === 0) return [...forslag]
  const namn = `Gas, ${formateraPatroner(patroner)}`
  const hjalp = vinter
    ? 'Räcker med snösmältning enligt Primus, se Gas till köket.'
    : 'Räcker på sommaren enligt Primus. Med snösmältning behövs mer, se Gas till köket.'
  const vikt = patronvikt(patroner)
  return forslag.map((f) => (f.underkategori === 'bransle' ? { ...f, namn, hjalp, ...(vikt === null ? {} : { vikt_g: vikt }) } : f))
}

/** Patronerna som täcker så mycket gas, som en rad att lägga till. null när inget behövs eller det blir fler än åtta. */
export function gasforslag(behovG: number): Forslag | null {
  const patroner = patronforslag(behovG)
  const gas = FORSLAG_GEMENSAMT.find((f) => f.underkategori === 'bransle')
  if (!gas || !patroner || patroner.length === 0) return null
  const vikt = patronvikt(patroner)
  return { ...gas, namn: `Gas, ${formateraPatroner(patroner)}`, ...(vikt === null ? {} : { vikt_g: vikt }) }
}

/** Underkategorier som går att byta mot varandra utan att vara dubbletter: raden Underkläder gäller båda. */
const BYTS_MOT: Record<string, string> = { trosor: 'underklader' }

/** Är två underkategorier samma sort? Brännare och kompletta kök är det, och kalsonger och trosor. */
export function sammaSort(a: string, b: string): boolean {
  return sortFor(BYTS_MOT[a] ?? a) === sortFor(BYTS_MOT[b] ?? b)
}

function sortFor(underkategori: string): string {
  return SORTER[underkategori]?.sort ?? underkategori
}

/** Gemensamma rader som ska med men som ingen tar med ännu. */
export function utanBarare<T extends Pick<PackradRad, 'gemensam' | 'med' | 'bars_av'>>(rader: readonly T[]): T[] {
  return rader.filter((r) => r.gemensam && r.med && !r.bars_av)
}

/** Raden ovanför packlistan om det som saknas: det viktigaste först, och resten bakom Visa. */
export type Saknas =
  | {
      typ: 'barare'
      text: string
      /** Den gemensamma saken som ingen tar med. */
      rad: PackradRad
      /** Det som inte får plats på raden, till exempel "Visa 2 till". Tom när inget mer finns att visa. */
      mer: string | null
    }
  | { typ: 'dubblett'; text: string }

/**
 * Det viktigaste som behöver ett svar, eller null när inget gör det: en gemensam sak som ingen tar med, och sedan en
 * möjlig dubblett. Det en grupp brukar behöva står bara i raden under listan (behovstext).
 */
export function detSomSaknas(utan: readonly PackradRad[], dubblett: readonly Dubblett[]): Saknas | null {
  if (utan.length > 0) {
    const till = utan.length - 1 + dubblett.length
    return { typ: 'barare', text: `Ingen tar med ${utan[0].namn}`, rad: utan[0], mer: till > 0 ? `Visa ${till} till` : null }
  }
  if (dubblett.length > 0) return { typ: 'dubblett', text: dubblettKort(dubblett[0]) }
  return null
}

/**
 * Raden Det gruppen behöver under packlistan, eller null när inget saknas. Finns bara förslag räknas de första upp,
 * annars antalet av varje: "2 saker utan bärare, 1 möjlig dubblett och 4 förslag".
 */
export function behovstext(utan: number, dubblett: number, forslag: readonly Forslag[]): string | null {
  if (utan === 0 && dubblett === 0) return forslag.length > 0 ? `Saknas i listan: ${forslagKort(forslag)}` : null
  const delar = [
    utan > 0 && `${utan} ${utan === 1 ? 'sak' : 'saker'} utan bärare`,
    dubblett > 0 && `${dubblett} ${dubblett === 1 ? 'möjlig dubblett' : 'möjliga dubbletter'}`,
    forslag.length > 0 && `${forslag.length} förslag`,
  ]
  return uppraknade(delar.filter((d): d is string => !!d))
}

/** De tre första förslagen med små bokstäver, utan gasens patroner och med talet ihop med till: "tält, kök, gas och 4 till". */
function forslagKort(forslag: readonly Forslag[]): string {
  const namn = forslag.slice(0, 3).map((f) => f.namn.split(',')[0].toLowerCase())
  const till = forslag.length - namn.length
  return uppraknade(till > 0 ? [...namn, `${till}\u00a0till`] : namn)
}

// ─── Listan ───────────────────────────────────────────────────────────────────

type Statuskarta = ReadonlyMap<string, Pick<PackstatusRad, 'packad' | 'behovs_inte'>>

/** Har personen sagt att hen inte behöver saken? Gäller bara rader alla har var sin av. */
export function behoverInte(rad: Pick<PackradRad, 'id' | 'alla'>, status: Statuskarta | undefined, deltagareId: string): boolean {
  return rad.alla && !!status?.get(statusnyckel(rad.id, deltagareId))?.behovs_inte
}

export type Packfilter = 'min' | 'alla' | 'gemensamt'

/**
 * Raderna i ett filter. Min packning är det jag bär och det alla ska ha. Gemensamt är det som bärs åt gruppen.
 * Utan mitt deltagar-id (den inloggade är inte med i turen) är Min packning tom. Det jag inte behöver är inte med där.
 */
export function filtrera(rader: readonly PackradRad[], filter: Packfilter, mittId: string | null, status?: Statuskarta): PackradRad[] {
  if (filter === 'gemensamt') return rader.filter((r) => r.gemensam)
  if (filter === 'min') return rader.filter((r) => mittId !== null && (r.alla || r.bars_av === mittId) && !behoverInte(r, status, mittId))
  return [...rader]
}

export interface Packkategori {
  nyckel: string
  etikett: string
  rader: PackradRad[]
}

/** Raderna per kategori, i förrådets ordning, och i varje kategori efter sortering och namn. Tomma kategorier tas inte med. */
export function perKategori(rader: readonly PackradRad[]): Packkategori[] {
  return KATEGORIER.flatMap((k) => {
    const i = rader
      .filter((r) => r.kategori === k.nyckel)
      .sort((a, b) => a.sortering - b.sortering || a.namn.localeCompare(b.namn, 'sv'))
    return i.length ? [{ nyckel: k.nyckel, etikett: k.etikett, rader: i }] : []
  })
}

/** Ordningen i Planera: per kategori eller allt i en lista med det tyngsta först (?ordning=tyngst). */
export type Packordning = 'kategori' | 'tyngst'

export function tolkaPackordning(varde: string | null): Packordning {
  return varde === 'tyngst' ? 'tyngst' : 'kategori'
}

/**
 * Radens vikt som den visas i Planera: vikt gånger antal, med ens egen modell på en rad alla har var sin av. null när
 * vikten saknas.
 */
export function visadRadvikt(rad: Pick<PackradRad, 'id' | 'alla' | 'antal' | 'vikt_g'>, status: ReadonlyMap<string, PackstatusRad>, mittId: string | null): number | null {
  const egen = rad.alla && mittId ? status.get(statusnyckel(rad.id, mittId))?.vikt_g : null
  const styck = egen ?? rad.vikt_g
  return styck === null ? null : styck * Math.max(1, rad.antal)
}

/** En rad alla har var sin av, där jag inte har valt min sak än. Gruppens förslag, som väntar på mig. */
export function vantarPaMig(rad: Pick<PackradRad, 'id' | 'alla' | 'antal' | 'vikt_g'>, status: ReadonlyMap<string, PackstatusRad>, mittId: string | null): boolean {
  if (!rad.alla || mittId === null || behoverInte(rad, status, mittId)) return false
  return !status.get(statusnyckel(rad.id, mittId))?.namn && visadRadvikt(rad, status, mittId) === null
}

/** Hur många av raderna alla har var sin av som jag har valt min sak på. null när det inte finns några sådana rader. */
export function minaVal(rader: readonly PackradRad[], status: ReadonlyMap<string, PackstatusRad>, mittId: string | null): { valda: number; totalt: number } | null {
  const delade = mittId === null ? [] : rader.filter((r) => r.alla && !behoverInte(r, status, mittId))
  if (delade.length === 0) return null
  return { valda: delade.filter((r) => !vantarPaMig(r, status, mittId)).length, totalt: delade.length }
}

/** Det som brukar väga mest av det man har var sin av, i den ordning man väljer det. */
const TYNGST_I_SACKEN = ['ryggsack', 'sovsack', 'liggunderlag']

/**
 * Det tunga jag kan börja med när inget jag bär har en vikt än. Tom lista så fort en av mina rader har en vikt, för då
 * säger startvikten något.
 */
export function borjaMed(rader: readonly PackradRad[], status: ReadonlyMap<string, PackstatusRad>, mittId: string | null): PackradRad[] {
  const mina = filtrera(rader, 'min', mittId, status)
  if (mina.some((r) => visadRadvikt(r, status, mittId) !== null)) return []
  return TYNGST_I_SACKEN.flatMap((u) => mina.find((r) => r.underkategori === u && vantarPaMig(r, status, mittId)) ?? [])
}

/**
 * Vikten i en kategoris band, med samma vikter som på raderna: "1,46 kg", eller "minst 1,04 kg" när någon saknas. null
 * för en enda rad, som redan visar sin vikt, och när ingen vikt finns.
 */
export function bandvikt(rader: readonly PackradRad[], status: ReadonlyMap<string, PackstatusRad>, mittId: string | null): string | null {
  return summaMedLuckor(rader.filter((r) => mittId === null || !behoverInte(r, status, mittId)).map((r) => visadRadvikt(r, status, mittId)))
}

/** Summan av flera vikter, med "minst" när någon saknas. null för en enda vikt och när ingen är känd. */
export function summaMedLuckor(vikter: readonly (number | null)[]): string | null {
  const kanda = vikter.filter((v): v is number => v !== null)
  if (vikter.length < 2 || kanda.length === 0) return null
  return `${kanda.length < vikter.length ? 'minst ' : ''}${formateraVikt(kanda.reduce((a, b) => a + b, 0))}`
}

/** Raderna med det tyngsta först, efter vikten som visas. Lika tunga står efter namn, och de utan vikt sist. */
export function tyngstForst(rader: readonly PackradRad[], status: ReadonlyMap<string, PackstatusRad>, mittId: string | null): PackradRad[] {
  const vikt = new Map(rader.map((r) => [r.id, visadRadvikt(r, status, mittId) ?? -1]))
  return [...rader].sort((a, b) => vikt.get(b.id)! - vikt.get(a.id)! || a.namn.localeCompare(b.namn, 'sv'))
}

/** Bockarna med packrad och deltagare som nyckel. */
export function statusKarta<T extends Pick<PackstatusRad, 'packrad_id' | 'deltagare_id'>>(status: readonly T[]): Map<string, T> {
  return new Map(status.map((s) => [statusnyckel(s.packrad_id, s.deltagare_id), s]))
}

export function statusnyckel(packradId: string, deltagareId: string): string {
  return `${packradId}:${deltagareId}`
}

/** De som ska bocka av raden: alla personer som behöver den på en rad som alla ska ha, annars den som bär den. */
export function somPackar(rad: Pick<PackradRad, 'id' | 'alla' | 'bars_av'>, deltagare: readonly { id: string; typ: 'person' | 'hund' }[], status?: Statuskarta): string[] {
  if (rad.alla) return deltagare.filter((d) => d.typ === 'person' && !behoverInte(rad, status, d.id)).map((d) => d.id)
  return rad.bars_av ? [rad.bars_av] : []
}

/** Det deltagaren själv ska packa: det hen bär och det alla har var sin av, utom det som inte ska med och det hen inte behöver. */
export function attPacka(rader: readonly PackradRad[], deltagareId: string, status?: Statuskarta): PackradRad[] {
  return rader.filter((r) => r.med && (r.alla || r.bars_av === deltagareId) && !behoverInte(r, status, deltagareId))
}

/**
 * Antalet i Planera när man går själv, så att det går ihop med Packa, som också räknar Alltid med: "42 saker och 3 i
 * Alltid med", eller "42 saker, varav 2 du inte packar".
 */
export function antalstext(alla: number, packas: number, alltidMed: number): string {
  const inte = alla - packas
  const saker = `${alla} ${alla === 1 ? 'sak' : 'saker'}${inte > 0 ? `, varav ${inte} du inte packar` : ''}`
  return alltidMed > 0 ? `${saker}${inte > 0 ? ',' : ''} och ${alltidMed} i Alltid med` : saker
}

/** Hur mycket av det deltagaren ska packa som är packat. */
export function packat(
  rader: readonly Pick<PackradRad, 'id' | 'med' | 'alla' | 'bars_av'>[],
  status: Statuskarta,
  deltagare: { id: string; typ: 'person' | 'hund' },
): { packat: number; totalt: number } {
  const mina = rader.filter((r) => r.med && somPackar(r, [deltagare], status).includes(deltagare.id))
  return { packat: mina.filter((r) => status.get(statusnyckel(r.id, deltagare.id))?.packad).length, totalt: mina.length }
}

/** Raderna som viktberäkningen vill ha dem, med var och ens egen vikt på rader som alla ska ha. */
export function viktrader(rader: readonly PackradRad[], status: readonly PackstatusRad[]): Packrad[] {
  return rader.map((r) => ({
    antal: r.antal,
    viktG: r.vikt_g,
    typ: r.typ,
    med: r.med,
    barsAv: r.bars_av,
    alla: r.alla,
    kategori: r.kategori,
    behovsInteFor: r.alla ? new Set(status.filter((s) => s.packrad_id === r.id && s.behovs_inte).map((s) => s.deltagare_id)) : undefined,
    egenVikt: r.alla
      ? new Map(status.filter((s) => s.packrad_id === r.id && s.vikt_g !== null).map((s) => [s.deltagare_id, s.vikt_g]))
      : undefined,
  }))
}

// ─── Nya rader ────────────────────────────────────────────────────────────────

/** Det som sparas när en rad läggs till. Resten av kolumnerna har standardvärden i databasen. */
export type NyPackrad = Pick<
  PackradRad,
  'tur_id' | 'namn' | 'kategori' | 'underkategori' | 'produkt_id' | 'antal' | 'vikt_g' | 'typ' | 'bars_av' | 'alla' | 'gemensam' | 'notering'
> & { storlek?: string | null }

export type Bars = { som: 'jag'; id: string } | { som: 'gemensam'; id: string | null } | { som: 'alla' }

function barsKolumner(bars: Bars): Pick<NyPackrad, 'bars_av' | 'alla' | 'gemensam'> {
  if (bars.som === 'alla') return { bars_av: null, alla: true, gemensam: false }
  return { bars_av: bars.id, alla: false, gemensam: bars.som === 'gemensam' }
}

/** En sak ur förrådet som en rad i turen. Namn och vikt kopieras, eftersom förrådet är privat. */
export function packradFranSak(sak: Forradssak, turId: string, bars: Bars): NyPackrad {
  return {
    tur_id: turId,
    namn: sak.namn,
    kategori: sak.kategori,
    underkategori: sak.underkategori,
    produkt_id: sak.produkt_id,
    antal: sak.antal,
    vikt_g: sak.vikt_g,
    typ: sak.typ,
    notering: null,
    // En rad som alla ska ha delas av alla och har ingen storlek.
    storlek: bars.som === 'alla' ? null : sak.storlek?.trim() || null,
    ...barsKolumner(bars),
  }
}

/** En sak man skriver in själv, från samma formulär som i förrådet. */
export function packradFranVarden(v: SakVarden, turId: string, bars: Bars): NyPackrad {
  return { tur_id: turId, produkt_id: null, ...v, ...barsKolumner(bars) }
}

/** Ett förslag på det gruppen behöver, som en gemensam rad som ingen bär ännu om inget annat sägs. */
export function packradFranForslag(f: Forslag, turId: string, bars: Bars = { som: 'gemensam', id: null }): NyPackrad {
  return {
    tur_id: turId,
    namn: f.namn,
    kategori: f.kategori,
    underkategori: f.underkategori,
    produkt_id: null,
    antal: 1,
    vikt_g: f.vikt_g ?? null,
    typ: f.typ,
    notering: null,
    ...barsKolumner(bars),
  }
}

/**
 * Förrådets saker som redan finns i turens packlista. Kommer både saken och raden ur katalogen är det samma sak bara när
 * det är samma produkt, så att Regular och Long av en sovsäck hålls isär, och för kläder samma storlek när båda har en.
 * Annars räcker samma namn, eftersom saken kopierades in med sitt namn. Ens egen modell på en rad som alla ska ha räknas
 * också.
 */
export function iPacklistan(
  saker: readonly Pick<Forradssak, 'id' | 'namn' | 'produkt_id' | 'storlek'>[],
  rader: readonly Pick<PackradRad, 'namn' | 'produkt_id' | 'storlek'>[],
  minaModeller: readonly Pick<PackstatusRad, 'namn' | 'produkt_id'>[] = [],
): Set<string> {
  const iListan: readonly { namn: string | null; produkt_id: string | null; storlek?: string | null }[] = [...rader, ...minaModeller]
  const lika = (namn: string | null) => (namn ?? '').trim().toLocaleLowerCase('sv-SE')
  return new Set(
    saker
      .filter((s) =>
        iListan.some((r) => {
          if (!s.produkt_id || !r.produkt_id) return lika(r.namn) !== '' && lika(r.namn) === lika(s.namn)
          return s.produkt_id === r.produkt_id && (!s.storlek || !r.storlek || s.storlek === r.storlek)
        }),
      )
      .map((s) => s.id),
  )
}

const ANTALORD = ['noll', 'en', 'två', 'tre', 'fyra', 'fem', 'sex', 'sju', 'åtta', 'nio', 'tio']

/** Hur många av sorten som finns i listan. */
export function dubblettAntal(d: Dubblett): number {
  return d.rader.reduce((n, r) => n + Math.max(1, r.antal), 0)
}

/** Svaret på frågan om en dubblett: "Ja, båda behövs" när de är två, annars "Ja, alla behövs". */
export function dubblettSvar(d: Dubblett): string {
  return dubblettAntal(d) === 2 ? 'Ja, båda behövs' : 'Ja, alla behövs'
}

function dubblettDelar(d: Dubblett): { sort: string; antal: number; fraga: string } {
  const antal = dubblettAntal(d)
  return {
    sort: d.etikett.charAt(0).toUpperCase() + d.etikett.slice(1),
    antal,
    fraga: antal === 2 ? 'Behövs båda?' : `Behövs alla ${ANTALORD[antal] ?? antal}?`,
  }
}

/** Frågan i en rad: "Kök: 2 i listan. Behövs båda?" Vem som tar med vad står i dubblettText. */
function dubblettKort(d: Dubblett): string {
  const { sort, antal, fraga } = dubblettDelar(d)
  return `${sort}: ${antal} i listan. ${fraga}`
}

/**
 * Frågan om en dubblett, till exempel "Kök: Anna och Oscar tar med ett var. Behövs båda?". Rader som ingen tar med
 * ännu sägs för sig.
 */
export function dubblettText(d: Dubblett, namn: ReadonlyMap<string, string>): string {
  const { sort, antal, fraga } = dubblettDelar(d)
  const barare = [...new Set(d.rader.flatMap((r) => (r.bars_av ? [namn.get(r.bars_av) ?? 'Någon'] : [])))]
  const utan = d.rader.filter((r) => !r.bars_av).reduce((n, r) => n + Math.max(1, r.antal), 0)
  const resten = utan === 0 ? '' : `, och ${utan === 1 ? 'en till' : `${ANTALORD[utan] ?? utan} till`} har ingen tagit på sig`

  if (barare.length === 0) return `${sort}: ${antal} i listan, som ingen tar med ännu. ${fraga}`
  if (barare.length === 1) {
    if (utan === 0) return `${sort}: ${antal} i listan, och ${barare[0]} tar med dem. ${fraga}`
    return `${sort}: ${barare[0]} tar med en${resten}. ${fraga}`
  }
  const lista = uppraknade(barare)
  return `${sort}: ${lista} tar med en var${resten}. ${fraga}`
}
