// Sparade listor: egna mallar som sparas på kontot och läggs i en tur. Rena funktioner utan databas.
import { KATEGORIER, granskning, konEtikett, utanKon, arKlader } from '@/moduler/utrustning'
import { behovsnamn, type NyaRader } from '@/moduler/packning/logik/behov'
import type { Kopierad } from '@/moduler/packning/logik/sakensTurer'
import type { ForradsProdukt } from '@/lib/typer'
import type { Typ } from './vikt'

export interface Packmallrad {
  id: string
  namn: string
  kategori: string
  underkategori: string | null
  antal: number
  vikt_g: number | null
  typ: Typ
  /** Varje person har en egen, till exempel sovsäck. */
  alla: boolean
  /** Något gruppen behöver, som en person bär åt alla. */
  gemensam: boolean
  /** Min egen modell på en rad som alla ska ha, till exempel min sovsäck. */
  egen_namn: string | null
  egen_vikt_g: number | null
  sortering: number
  /** Produkten i katalogen raden kom från, och ens storlek på ett klädesplagg, båda kopierade från förrådet. */
  produkt_id?: string | null
  storlek?: string | null
  /** Det som följer med när mallen blir gruppens lista: produkten på min egen modell och min sak i förrådet. */
  egen_produkt_id?: string | null
  sak_id?: string | null
  /** Det saken i förrådet har vägts till. */
  sak?: { vagd_g: number | null } | null
  /** Vikten och storleken raden fick från saken, så att en ändrad vikt räknas som ens egen. */
  kopierad?: Kopierad | null
  produkter?: Pick<ForradsProdukt, 'packvikt_g' | 'granskad' | 'kontrollerad' | 'kalla_typ' | 'underkategori' | 'egenskaper'> | null
}

/**
 * Är radens vikt uppskattad? Det är den när den är katalogens vikt och katalogen inte har granskat den mot
 * tillverkaren, som i förrådet. En egen modell, en vikt man har ändrat själv
 * och en sak man har vägt räknas som känd.
 */
export function uppskattadVikt(r: Packmallrad): boolean {
  const p = r.produkter
  if (!p || r.egen_namn || r.vikt_g === null || r.vikt_g !== p.packvikt_g || r.vikt_g === r.sak?.vagd_g) return false
  return granskning(p).niva === 'ingen'
}

/** Namnet i listan: för kläder ur katalogen utan M eller W sist, eftersom det läses som storleken. */
export function radnamn(r: Packmallrad): string {
  const namn = visatNamn(r)
  return !r.egen_namn && r.produkter && arKlader(r.produkter.underkategori) ? utanKon(namn) : namn
}

/** Kön och ens storlek för kläder ur katalogen, till exempel ["Herr", "L"]. */
export function kladinfo(r: Packmallrad): string[] {
  if (r.egen_namn || !r.produkter || !arKlader(r.produkter.underkategori)) return []
  return [konEtikett(r.produkter.egenskaper), r.storlek].filter((d): d is string => !!d)
}

/** Det som visas för raden: min egen modell när jag har valt en. */
export function visatNamn(r: Packmallrad): string {
  return r.egen_namn ?? r.namn
}

/** Vikten för en sak: min egen modells vikt när jag har valt en. */
export function visadVikt(r: Packmallrad): number | null {
  return r.egen_namn !== null ? r.egen_vikt_g : r.vikt_g
}

export interface Packmall {
  id: string
  namn: string
  /** Turen mallen sparades från. Står kvar när turen tas bort. */
  fran_tur_namn: string | null
  skapad: string
  packmallrader: Packmallrad[]
}

export const MALLNAMN_MAX = 80

/** Namnet på en mall, utan mellanslag i början och slutet, eller felet att visa. */
export function tolkaMallnamn(text: string): { namn: string } | { fel: string } {
  const namn = text.trim()
  if (!namn) return { fel: 'Skriv ett namn på listan.' }
  if (namn.length > MALLNAMN_MAX) return { fel: `Namnet får vara högst ${MALLNAMN_MAX} tecken.` }
  return { namn }
}

/** Ett namn som inte redan finns bland ens mallar, oavsett stora och små bokstäver. */
export function ledigtMallnamn(onskat: string, finns: readonly string[]): string {
  const upptagna = new Set(finns.map((n) => n.toLowerCase()))
  if (!upptagna.has(onskat.toLowerCase())) return onskat
  for (let i = 2; ; i++) {
    const forslag = `${onskat.slice(0, MALLNAMN_MAX - 4)} (${i})`
    if (!upptagna.has(forslag.toLowerCase())) return forslag
  }
}

export interface Mallsammanfattning {
  /** Antalet saker, där en rad med antal 2 räknas som två. */
  saker: number
  /** Det man bär själv i ryggsäcken: ens egna saker och det alla ska ha. Gemensamma saker räknas inte. */
  basvikt_g: number
  /** Det gemensamma i ryggsäckarna, som delas på gruppen. */
  gemensamt_g: number
  /** Rader utan vikt. */
  utanVikt: number
}

export function sammanfatta(rader: readonly Packmallrad[]): Mallsammanfattning {
  let saker = 0
  let basvikt_g = 0
  let gemensamt_g = 0
  let utanVikt = 0
  for (const r of rader) {
    saker += r.antal
    const vikt = visadVikt(r)
    if (vikt === null) utanVikt++
    if (r.typ !== 'ryggsack' || vikt === null) continue
    if (r.gemensam) gemensamt_g += vikt * r.antal
    else basvikt_g += vikt * r.antal
  }
  return { saker, basvikt_g, gemensamt_g, utanVikt }
}

export interface Mallkategori {
  nyckel: string
  etikett: string
  rader: Packmallrad[]
}

/** Raderna per kategori, i förrådets ordning och i mallens ordning. Tomma kategorier tas inte med. */
export function mallPerKategori(rader: readonly Packmallrad[]): Mallkategori[] {
  return KATEGORIER.flatMap((k) => {
    const i = rader.filter((r) => r.kategori === k.nyckel).sort((a, b) => a.sortering - b.sortering)
    return i.length ? [{ nyckel: k.nyckel, etikett: k.etikett, rader: i }] : []
  })
}

/** "2 saker", "1 sak". */
export function sakerText(n: number): string {
  return n === 1 ? '1 sak' : `${n} saker`
}

/**
 * En egen mall som gruppens lista i en tur: det man bar själv blir något alla har var sin av ("Sovsäck"), med ens egen
 * sak redan vald. Det gemensamma bär ingen än, som när mallen läggs in på vanligt sätt.
 */
export function mallSomGruppensLista(
  mallrader: readonly Packmallrad[],
  turId: string,
  mittId: string,
  nyttId: () => string = () => crypto.randomUUID(),
): Omit<NyaRader, 'rader'> & { rader: (NyaRader['rader'][number] & { sortering: number })[] } {
  const iOrdning = [...mallrader].sort((a, b) => a.sortering - b.sortering)
  const egna = iOrdning.filter((r) => mallvem(r) === 'jag')
  const behov = new Map(behovsnamn(egna).map((namn, i) => [egna[i].id, namn]))
  const ut = { rader: [], modeller: [], kopplingar: [] } as ReturnType<typeof mallSomGruppensLista>
  iOrdning.forEach((r, i) => {
    const id = nyttId()
    const min = behov.has(r.id)
      ? { namn: r.namn, vikt_g: r.vikt_g, produkt_id: r.produkt_id ?? null }
      : r.alla && r.egen_namn
        ? { namn: r.egen_namn, vikt_g: r.egen_vikt_g, produkt_id: r.egen_produkt_id ?? null }
        : null
    const delad = behov.has(r.id)
    ut.rader.push({
      id,
      tur_id: turId,
      namn: behov.get(r.id) ?? r.namn,
      kategori: r.kategori,
      underkategori: r.underkategori,
      produkt_id: delad ? null : (r.produkt_id ?? null),
      antal: r.antal,
      vikt_g: delad ? null : r.vikt_g,
      typ: r.typ,
      bars_av: null,
      alla: delad || r.alla,
      gemensam: r.gemensam,
      notering: null,
      storlek: delad ? null : (r.storlek ?? null),
      sortering: i + 1,
    })
    if (min) ut.modeller.push({ packrad_id: id, deltagare_id: mittId, tur_id: turId, packad: false, ...min })
    if (r.sak_id) ut.kopplingar.push({ packrad_id: id, tur_id: turId, sak_id: r.sak_id, ...(r.kopierad && { kopierad: r.kopierad }) })
  })
  return ut
}

// ─── Mallens egen sida ────────────────────────────────────────────────────────

/** Vem som tar med raden i mallen. "jag" är den som äger mallen. */
export type Mallvem = 'jag' | 'gemensam' | 'alla'

export function mallvem(r: Pick<Packmallrad, 'alla' | 'gemensam'>): Mallvem {
  return r.alla ? 'alla' : r.gemensam ? 'gemensam' : 'jag'
}

export const MALLVEM_TEXT: Record<Mallvem, string> = { jag: 'Du', gemensam: 'Gemensam, en person bär den', alla: 'Alla har var sin' }

/** Kolumnerna för vem: en rad som slutar vara "alla" tappar också den egna modellen, som bara finns på sådana rader. */
export function vemKolumner(vem: Mallvem): Pick<Packmallrad, 'alla' | 'gemensam'> & Partial<Pick<Packmallrad, 'egen_namn' | 'egen_vikt_g'>> & { egen_produkt_id?: null } {
  if (vem === 'alla') return { alla: true, gemensam: false }
  return { alla: false, gemensam: vem === 'gemensam', egen_namn: null, egen_vikt_g: null, egen_produkt_id: null }
}

export interface Mallvikter {
  /** Det ägaren bär i ryggsäcken: egna saker och det alla ska ha. */
  bas_g: number
  /** Det gemensamma i ryggsäckarna, som delas på gruppen. */
  gemensamt_g: number
  forbrukas_g: number
  kropp_g: number
  /** Basvikten per kategori, tyngst först, utan kategorier som väger 0 g. */
  perKategori: { kategori: string; vikt: number }[]
  /** Basvikten respektive det gemensamma innehåller en uppskattad vikt, så summan visas med ≈. */
  bas_ungefar: boolean
  gemensamt_ungefar: boolean
}

/** Mallens vikter, med ens egen modell där den finns. Rader utan vikt räknas som 0 g. */
export function mallvikter(rader: readonly Packmallrad[]): Mallvikter {
  let bas_g = 0
  let gemensamt_g = 0
  let forbrukas_g = 0
  let kropp_g = 0
  let bas_ungefar = false
  let gemensamt_ungefar = false
  const kategori = new Map<string, number>()
  for (const r of rader) {
    const g = (visadVikt(r) ?? 0) * r.antal
    if (r.typ === 'forbrukas') forbrukas_g += g
    else if (r.typ === 'kropp') kropp_g += g
    else if (r.gemensam) {
      gemensamt_g += g
      gemensamt_ungefar ||= uppskattadVikt(r)
    } else {
      bas_g += g
      bas_ungefar ||= uppskattadVikt(r)
      kategori.set(r.kategori, (kategori.get(r.kategori) ?? 0) + g)
    }
  }
  const perKategori = [...kategori]
    .filter(([, v]) => v > 0)
    .map(([k, vikt]) => ({ kategori: k, vikt }))
    .sort((a, b) => b.vikt - a.vikt || a.kategori.localeCompare(b.kategori, 'sv'))
  return { bas_g, gemensamt_g, forbrukas_g, kropp_g, perKategori, bas_ungefar, gemensamt_ungefar }
}

/** En ny rad i en mall, som den skickas till packmallrader. */
export interface NyMallrad {
  /** Sätts bara när raden ska gå att hitta igen direkt efter att den sparats. */
  id?: string
  mall_id: string
  namn: string
  kategori: string
  underkategori: string | null
  produkt_id: string | null
  antal: number
  vikt_g: number | null
  typ: Typ
  alla: boolean
  gemensam: boolean
  sortering: number
  storlek?: string | null
  egen_namn?: string
  egen_vikt_g?: number | null
  egen_produkt_id?: string | null
  /** Min sak i förrådet som raden kommer från. */
  sak_id?: string | null
}

/** En sak att lägga i en mall, ur förrådet, från formuläret eller ur en startmall. */
export function nyMallrad(
  mallId: string,
  sak: { namn: string; kategori: string; underkategori: string | null; produkt_id?: string | null; antal: number; vikt_g: number | null; typ: Typ; storlek?: string | null },
  vem: Mallvem,
  sortering: number,
): NyMallrad {
  return {
    mall_id: mallId,
    namn: sak.namn.slice(0, 120),
    kategori: sak.kategori,
    underkategori: sak.underkategori,
    produkt_id: sak.produkt_id ?? null,
    antal: Math.min(Math.max(sak.antal, 1), 999),
    vikt_g: sak.vikt_g,
    typ: sak.typ,
    alla: vem === 'alla',
    gemensam: vem === 'gemensam',
    sortering: Math.min(sortering, 10000),
    // En rad som alla ska ha delas av alla och har ingen storlek.
    storlek: vem === 'alla' ? null : sak.storlek?.trim() || null,
  }
}

/** Den sortering nästa rad får, sist i mallen. */
export function nastaSortering(rader: readonly Pick<Packmallrad, 'sortering'>[]): number {
  return Math.min(10000, Math.max(0, ...rader.map((r) => r.sortering)) + 1)
}

/** Saker ur förrådet som rader sist i en mall, i den ordning de valdes, med samma val av vem som tar med dem. */
export function mallraderFranForrad(
  mallId: string,
  saker: readonly { id?: string; namn: string; kategori: string; underkategori: string | null; produkt_id?: string | null; antal: number; vikt_g: number | null; typ: Typ; storlek?: string | null }[],
  rader: readonly Pick<Packmallrad, 'sortering'>[],
  vem: Mallvem = 'jag',
): NyMallrad[] {
  const start = nastaSortering(rader)
  const namn = vem === 'alla' ? behovsnamn(saker) : []
  return saker.map((sak, i) => {
    const rad: NyMallrad = { ...nyMallrad(mallId, sak, vem, start + i), sak_id: sak.id ?? null }
    return vem === 'alla' ? medMinModell(rad, namn[i]) : rad
  })
}

/** En sak man skriver in själv. Namnet är också behovet, men med Alla har var sin är vikten bara min. */
export function mallradFranVarden(mallId: string, sak: Parameters<typeof nyMallrad>[1], rader: readonly Pick<Packmallrad, 'sortering'>[], vem: Mallvem): NyMallrad {
  const rad = nyMallrad(mallId, sak, vem, nastaSortering(rader))
  return vem === 'alla' ? medMinModell(rad, rad.namn) : rad
}

/** Alla har var sin: raden är behovet, och min sak och min vikt gäller bara mig, som i turens packlista. */
function medMinModell(rad: NyMallrad, behov: string): NyMallrad {
  return { ...rad, namn: behov, produkt_id: null, vikt_g: null, egen_namn: rad.namn, egen_vikt_g: rad.vikt_g, egen_produkt_id: rad.produkt_id }
}
