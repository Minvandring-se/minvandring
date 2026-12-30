// Varukatalogen i appen: förslag när man skriver ingredienser, namnet som varan får i turen och det som är känt om
// allergener och kost. Rena funktioner utan databas.
import type { Kostinfo } from './kost'
import { MAX_VARUNAMN } from './mat'
import type { Varukatalogvara, Varukategori } from '@/lib/typer'
import { ord, sokniva } from '@/lib/sok'

/** Kategorierna som de visas, till exempel som bricka på ett förslag. */
export const KATEGORIETIKETT: Record<Varukategori, string> = {
  brod: 'Bröd',
  frukost: 'Frukost',
  ost_mejeri: 'Ost och mejeri',
  korv_chark: 'Korv och chark',
  snabbmat: 'Snabbmat',
  tuber_smaksattning: 'Tuber och smaksättning',
  mellanmal: 'Mellanmål',
  drycker: 'Dryck',
}

export type Katalogforslag = Pick<
  Varukatalogvara,
  'id' | 'marke' | 'namn' | 'kategori' | 'forpackning_g' | 'portion_g' | 'kcal_per_100g' | 'protein_per_100g' | 'vegetarisk' | 'vegansk' | 'glutenfri' | 'laktosfri' | 'allergener' | 'spar' | 'fler_allergener' | 'sort'
>

/** Storleken sist i namnet, som "210 g", "8 x 60 g" eller "6 x 42,5 g". */
const STORLEK = /\s+((?:\d+\s*[x×]\s*)?\d+(?:[.,]\d+)?\s*(?:g|kg|ml|l))$/i

/**
 * Märke, namn och storlek som de visas i förslagen: "Estrella Ostbåge XL Cheddar, 210 g". Storleken i namnet används
 * när den finns ("Kexchoklad, 8 x 60 g"), annars förpackningens vikt.
 */
export function visningsnamn(v: Pick<Varukatalogvara, 'marke' | 'namn' | 'forpackning_g'>): string {
  const m = v.namn.match(STORLEK)
  const namn = m ? v.namn.slice(0, m.index).trim() : v.namn.trim()
  return `${v.marke} ${namn}, ${m ? m[1] : `${v.forpackning_g} g`}`
}

/** Namnet som varan får i turen eller receptet: märke och namn, högst 80 tecken som en vara. */
export function varunamnFor(v: Pick<Varukatalogvara, 'marke' | 'namn'>): string {
  return `${v.marke} ${v.namn}`.slice(0, MAX_VARUNAMN).trim()
}

/** Det som är känt om varans allergener och kostval, för varningarna. */
export function kostinfoForVara(v: Pick<Varukatalogvara, 'vegetarisk' | 'vegansk' | 'glutenfri' | 'laktosfri' | 'allergener' | 'spar' | 'fler_allergener'>): Kostinfo {
  return { vegetarisk: v.vegetarisk, vegansk: v.vegansk, glutenfri: v.glutenfri, laktosfri: v.laktosfri, allergener: v.allergener, spar: v.spar, fler_allergener: v.fler_allergener }
}


/**
 * De bästa förslagen för det man har skrivit, i sökordningen från sokniva. Märke och namn räknas som ett namn
 * ("Bullens Pilsnerkorv"), men namnet för sig gäller också, så att "pilsnerkorv" är en exakt träff. Vid lika det
 * kortaste namnet.
 */
export function rangordnaVaror<T extends Pick<Varukatalogvara, 'marke' | 'namn'>>(kandidater: readonly T[], sok: string, max = 3): T[] {
  return kandidater
    .flatMap((k) => {
      const t = varuniva(k, sok)
      return t === null ? [] : [{ k, t, langd: `${k.marke} ${k.namn}`.length }]
    })
    .sort((a, b) => a.t - b.t || a.langd - b.langd || a.k.namn.localeCompare(b.k.namn, 'sv'))
    .slice(0, max)
    .map((x) => x.k)
}

/** Nivån enligt sokniva för en vara: det bästa av märke och namn tillsammans och namnet för sig. */
export function varuniva(v: Pick<Varukatalogvara, 'marke' | 'namn'>, sok: string): number | null {
  const nivaer = [sokniva(`${v.marke} ${v.namn}`, sok), sokniva(v.namn, sok)].filter((n): n is NonNullable<typeof n> => n !== null)
  return nivaer.length === 0 ? null : Math.min(...nivaer)
}

/** Mönstret som databasen söker med (ilike): det längsta ordet. null när det man skrivit är för kort. */
export function varumonster(sok: string): string | null {
  const o = ord(sok)
  if (o.length === 0 || sok.trim().length < 2) return null
  return o.reduce((a, b) => (b.length > a.length ? b : a))
}
