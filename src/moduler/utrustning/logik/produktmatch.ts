// Från ett eget namn på en sak ("Tält Hilleberg Akto") till märket och modellen i katalogen, och en sak som får en
// produkt ur katalogen. Rena funktioner utan databas. Jämförelsen görs i webbläsaren, eftersom en packlista kan
// innehålla sådant som mediciner: bara märkena som hittas används för att hämta produkter, aldrig det man har skrivit.
import { utanPrickar } from './katalogsokning'
import { arKlader } from './produktegenskaper'
import { sakFranProdukt, type Modell } from './produktsok'
import { ord } from '@/lib/sok'
import type { Forradssak, Produkt } from '@/lib/typer'

/** Kategorierna som katalogen har produkter i. Ett test jämför dem med CSV-filerna. */
const MED_PRODUKTER: ReadonlySet<string> = new Set(['packning', 'talt', 'sova', 'kok', 'vatten', 'klader', 'skor', 'prylar', 'verktyg'])

/** Går det att välja märke och modell till saken? Inte för till exempel mediciner. En sak utan kategori kan vara vad som helst. */
export function kanVaraIKatalogen(kategori: string): boolean {
  return !kategori || MED_PRODUKTER.has(kategori)
}

const enkla = (text: string) => ord(utanPrickar(text))

/** Finns märket i namnet, som hela ord? "Thermarest" räknas som Therm-a-Rest. Märken på två bokstäver (On) är för osäkra. */
function harMarke(namnord: readonly string[], marke: string): boolean {
  const m = enkla(marke)
  const ihop = m.join('')
  if (ihop.length < 3) return false
  return namnord.includes(ihop) || namnord.some((_, i) => m.every((o, n) => namnord[i + n] === o))
}

/** Märket som ett namn innehåller, det längsta när flera passar. Bara märket ("Buff") räcker inte, det kan vara saken. */
export function markeINamn(namn: string, marken: Iterable<string>): string | null {
  const namnord = enkla(namn)
  if (namnord.length < 2) return null
  let bast: string | null = null
  for (const m of marken) if (harMarke(namnord, m) && (bast === null || m.length > bast.length)) bast = m
  return bast
}

/** Ordet att börja söka på när sorten inte är känd: en jacka kan vara av flera sorter, så då visas alla jackor. */
export function startsokning(namn: string, underkategori: string): string {
  return !underkategori && enkla(namn).some((o) => /jack(a|an|or|orna)$/.test(o)) ? 'jacka' : ''
}

export interface Katalogforslag {
  marke: string
  /** Modellen när hela dess namn står i sakens namn, annars null. */
  modell: Modell | null
}

/**
 * Märket och modellen som namnet pekar ut. Står flera modeller i namnet gäller den med flest ord ("Nallo 2 GT" före
 * "Nallo 2"), och är två lika bra föreslås ingen.
 */
export function katalogforslag(namn: string, marken: Iterable<string>, modeller: readonly Modell[]): Katalogforslag | null {
  const marke = markeINamn(namn, marken)
  if (!marke) return null
  const namnord = enkla(namn)
  const passar = modeller
    .filter((m) => m.marke === marke)
    .map((m) => ({ m, o: enkla(m.modell) }))
    .filter(({ o }) => o.length > 0 && o.every((x) => namnord.includes(x)))
    .sort((a, b) => b.o.length - a.o.length)
  const entydig = passar.length > 0 && passar[0].o.length !== passar[1]?.o.length
  return { marke, modell: entydig ? passar[0].m : null }
}

/** Produkten när modellen bara har en och ingen storlek behöver väljas, annars null. */
export function endaProdukten(modell: Modell): Produkt | null {
  return modell.varianter.length === 1 && !arKlader(modell.varianter[0].underkategori) ? modell.varianter[0] : null
}

/**
 * En egen sak i förrådet som får en produkt ur katalogen: märket, modellen, sorten och storleken byts. Vikten man själv
 * har skrivit gäller före katalogens, och antalet, anteckningen och var saken bärs är kvar. Egenskaperna finns i katalogen.
 */
export function sakMedProdukt(sak: Pick<Forradssak, 'vikt_g'>, p: Produkt, storlek: string | null) {
  const { produkt_id, namn, kategori, underkategori, vikt_g } = sakFranProdukt(p)
  return { produkt_id, namn, kategori, underkategori, vikt_g: sak.vikt_g ?? vikt_g, storlek, egenskaper: null }
}
