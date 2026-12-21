// Sökningen i produktkatalogen: vilka ord som söks, filtret till databasen, ordningen på träffarna
// och hur en träff blir en sak i förrådet. Rena funktioner utan databas.
import { KATEGORIER, MAX_NAMN, arKategori, forvaldTyp, kategoriForUnder, type Forval, type SakVarden, type UnderkategoriNyckel } from './forrad'
import { arKlader } from './produktegenskaper'
import { konEtikett, utanKon } from './kladstorlek'
import type { Modellval, Produkt } from '@/lib/typer'
import { uppraknade } from '@/lib/texter'
import { ord } from '@/lib/sok'

/** Kortaste söktexten som ger en sökning. */
export const MIN_SOKLANGD = 2
const MAX_ORD = 5

/**
 * Orden i söktexten, med små bokstäver. Allt som inte är bokstäver eller siffror delar upp texten,
 * så "X-Mid 1" blir x, mid och 1. Då kan inget i texten ändra filtret till databasen.
 */
export function sokord(text: string): string[] {
  return ord(text).slice(0, MAX_ORD)
}

/** Räcker texten för att söka? */
export function gArAttSoka(text: string): boolean {
  return sokord(text).join('').length >= MIN_SOKLANGD
}

/** Underkategorier vars namn, eller huvudkategorins namn, innehåller ordet. "tält" ger tält, och "sova" ger sovsäck och liggunderlag. */
function underkategorierFor(ord: string): string[] {
  if (ord.length < 3) return []
  return KATEGORIER.flatMap((k) =>
    k.etikett.toLowerCase().includes(ord) ? k.under.map((u) => u.nyckel) : k.under.filter((u) => u.etikett.toLowerCase().includes(ord)).map((u) => u.nyckel),
  )
}

/**
 * Filtret för ett sökord, i PostgREST:s or-format: ordet ska finnas i märket, modellen eller versionen,
 * eller vara namnet på produktens kategori. Varje ord i söktexten ger ett eget filter, och alla ska stämma.
 */
export function sokfilter(ord: string): string {
  const delar = [`marke.ilike.%${ord}%`, `modell.ilike.%${ord}%`, `version.ilike.%${ord}%`]
  const under = underkategorierFor(ord)
  if (under.length) delar.push(`underkategori.in.(${under.join(',')})`)
  return delar.join(',')
}

/** "Hilleberg Akto". Versionen visas för sig i träfflistan. */
export function produktnamn(p: Pick<Produkt, 'marke' | 'modell'>): string {
  return `${p.marke} ${p.modell}`
}

/** 0 = namnet börjar med söktexten, 1 = alla ord börjar ett ord i namnet, 2 = övriga träffar. */
function rang(p: Produkt, text: string, ord: string[]): number {
  const namn = produktnamn(p).toLowerCase()
  const sokt = text.trim().toLowerCase()
  if (sokt && (namn.startsWith(sokt) || p.modell.toLowerCase().startsWith(sokt))) return 0
  const namnord = sokord(namn)
  return ord.length > 0 && ord.every((o) => namnord.some((n) => n.startsWith(o))) ? 1 : 2
}

/** Träffarna i den ordning de visas: bäst träff först, sedan i bokstavsordning på namn och version. */
export function sorteraTraffar<P extends Produkt>(produkter: P[], text: string): P[] {
  const ord = sokord(text)
  return [...produkter].sort(
    (a, b) =>
      rang(a, text, ord) - rang(b, text, ord) ||
      produktnamn(a).localeCompare(produktnamn(b), 'sv', { numeric: true }) ||
      (a.version ?? '').localeCompare(b.version ?? '', 'sv', { numeric: true }),
  )
}

/** Saken som läggs i förrådet när man väljer en produkt. Uppgifterna kopieras, så att man kan ändra sin egen sak. */
export function sakFranProdukt(p: Produkt): SakVarden & { produkt_id: string } {
  return {
    produkt_id: p.id,
    namn: produktnamn(p).slice(0, MAX_NAMN),
    kategori: p.kategori,
    underkategori: p.underkategori,
    typ: forvaldTyp(p.kategori, p.underkategori),
    antal: 1,
    vikt_g: p.packvikt_g,
    notering: null,
  }
}

/**
 * Förvalen i formuläret när en produkt läggs i förrådet från katalogen. Samma uppgifter som när man väljer
 * produkten i Lägg till utrustning, men antal och anteckning går att ändra innan man sparar.
 */
export function forvalFranProdukt(p: Produkt): Forval {
  const sak = sakFranProdukt(p)
  return {
    namn: sak.namn,
    kategori: arKategori(sak.kategori) ? sak.kategori : undefined,
    underkategori: kategoriForUnder(p.underkategori) ? (p.underkategori as UnderkategoriNyckel) : undefined,
    vikt_g: sak.vikt_g,
    produkt_id: sak.produkt_id,
  }
}

/** En modell i träfflistan: alla produkter med samma märke och modell, till exempel en sovsäck i tre längder. */
export interface Modell<P extends Produkt = Produkt> {
  /** Märke och modell med små bokstäver. Unik i listan. */
  nyckel: string
  marke: string
  modell: string
  /** Varianterna (storlekarna), lättast först. Alltid minst en. */
  varianter: P[]
}

/**
 * Slår ihop produkter med samma märke och modell till en rad. Modellerna står i den ordning de först
 * förekommer, så sorteringen av träffarna behålls. Varianterna sorteras på vikt och sedan på version.
 */
export function grupperaModeller<P extends Produkt>(produkter: P[]): Modell<P>[] {
  const modeller = new Map<string, Modell<P>>()
  for (const p of produkter) {
    // Kläder heter ofta samma sak med M eller W sist. De blir en modell där man väljer herr eller dam.
    const modell = arKlader(p.underkategori) ? utanKon(p.modell) : p.modell.trim()
    const nyckel = `${p.marke.trim().toLowerCase()}|${modell.toLowerCase()}`
    const m = modeller.get(nyckel)
    if (m) m.varianter.push(p)
    else modeller.set(nyckel, { nyckel, marke: p.marke, modell, varianter: [p] })
  }
  for (const m of modeller.values()) {
    m.varianter.sort((a, b) => (a.packvikt_g ?? Infinity) - (b.packvikt_g ?? Infinity) || (a.version ?? '').localeCompare(b.version ?? '', 'sv', { numeric: true }))
  }
  return [...modeller.values()]
}

/** Om varianten passar ens val under Visa i första hand (herr eller dam). Aldrig för Båda, tomt eller unisex. */
function passarModellval(p: Produkt, val: Modellval | null): boolean {
  if (val !== 'herr' && val !== 'dam') return false
  return p.egenskaper?.kon === val
}

/**
 * Varianten som öppnas först för en modell: den lättaste som passar ens val (herr eller dam), annars den lättaste. En
 * modell utan herr och dam, och valet Båda, ger den lättaste som förut.
 */
export function forvaldVariant<P extends Produkt>(modell: Modell<P>, val: Modellval | null): P {
  return modell.varianter.find((v) => passarModellval(v, val)) ?? modell.varianter[0]
}

/** Varianterna med de som passar ens val först, annars i samma ordning (lättast först). */
export function varianterEfterModellval<P extends Produkt>(modell: Modell<P>, val: Modellval | null): P[] {
  return [...modell.varianter.filter((v) => passarModellval(v, val)), ...modell.varianter.filter((v) => !passarModellval(v, val))]
}

/** Modellen som produkten hör till, och produkten själv, eller null när den inte finns bland modellerna. */
export function modellMedProdukt<P extends Produkt>(modeller: readonly Modell<P>[], id: string): { modell: Modell<P>; produkt: P } | null {
  for (const modell of modeller) {
    const produkt = modell.varianter.find((v) => v.id === id)
    if (produkt) return { modell, produkt }
  }
  return null
}

export interface Marke {
  marke: string
  /** Antal modeller, alltså lika många rader som listan visar för märket. */
  antal: number
}

/** Märkena bland modellerna i bokstavsordning, med antal modeller. */
export function markenMedAntal(modeller: Modell[]): Marke[] {
  const antal = new Map<string, number>()
  for (const m of modeller) antal.set(m.marke, (antal.get(m.marke) ?? 0) + 1)
  return [...antal].map(([marke, n]) => ({ marke, antal: n })).sort((a, b) => a.marke.localeCompare(b.marke, 'sv'))
}

/**
 * Texten när katalogen inte har några träffar. Med söktext är det sökningen som inte matchar, annars är
 * kategorin eller underkategorin tom.
 */
export function ingaTraffarText(val: { harText: boolean; kategori: string; underkategori: string }): string {
  if (val.harText) return 'Inga produkter matchar din sökning.'
  if (val.underkategori) return 'Inga produkter i katalogen i den här underkategorin än.'
  if (val.kategori) return 'Inga produkter i katalogen i den här kategorin än.'
  return 'Inga produkter matchar din sökning.'
}

/** En version som inte är en storlek att välja mellan, till exempel "One Size". */
function utanStorlek(version: string | null): boolean {
  return !version?.trim() || /^one ?size$/i.test(version.trim())
}

/**
 * Texten i katalogkortet för en modell man har i förrådet. Med storlek: "Du har Regular i ditt förråd", eller
 * "Du har Regular och Long i ditt förråd" för flera. Utan storlek (eller One Size): "Finns i ditt förråd".
 * Storlekarna står i den ordning de kommer in, utan dubbletter.
 */
export function iForradetText(versioner: readonly (string | null)[]): string {
  const storlekar = [...new Set(versioner.filter((v): v is string => !utanStorlek(v)).map((v) => v.trim()))]
  if (storlekar.length === 0) return 'Finns i ditt förråd'
  const lista = uppraknade(storlekar)
  return `Du har ${lista} i ditt förråd`
}

/** "1 produkt" eller "42 produkter", för raden ovanför träfflistan. */
export function antalText(antal: number): string {
  return antal === 1 ? '1 produkt' : `${antal} produkter`
}

/** "Visar 100 av 214 produkter" när bara en del av träffarna visas, annars bara antalet. */
export function visasText(visas: number, totalt: number): string {
  return visas < totalt ? `Visar ${visas} av ${antalText(totalt)}` : antalText(totalt)
}

/** Det en variant heter i listan: versionen, för kläder utan version herr eller dam, annars "Utan storlek". */
export function variantnamn(p: Pick<Produkt, 'version' | 'underkategori' | 'egenskaper'>): string {
  return p.version?.trim() || (arKlader(p.underkategori) ? konEtikett(p.egenskaper) : null) || 'Utan storlek'
}

/** Raden under en modell med flera varianter: "Herr 533 g · Dam 429 g" för kläder, annars antalet storlekar. */
export function varianterText(m: Modell, vikt: (g: number | null) => string): string {
  if (m.varianter.every((v) => arKlader(v.underkategori)) && m.varianter.length <= 3) return m.varianter.map((v) => `${variantnamn(v)} ${vikt(v.packvikt_g)}`).join(' · ')
  return `${m.varianter.length} storlekar`
}
