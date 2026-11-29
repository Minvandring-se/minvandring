/**
 * Källorna som matdelen bygger på, samlade för sidan Källor (/kallor). Matdelen visar inga källor eller länkar bort i
 * vyerna, så här står de i stället: Livsmedelsverket (licensen kräver det) och sajterna som gett inspiration till
 * MinVandrings recept och Torka själv. Rena funktioner utan databas.
 */
import { lasCsv } from './katalogimport'
import { KOM_IGANG, textdelar, TORKGUIDER, TORKRECEPT } from './torkasjalv'

export interface Kallsajt {
  /** Sajtens namn som det står i källan, till exempel "Fresh Off The Grid". */
  namn: string
  url: string
  /** Webbplatsen utan www, för att visa en sajt en gång. */
  webbplats: string
}

const webbplats = (url: string) => {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.hostname.replace(/^www\./, '') : null
  } catch {
    return null
  }
}

/**
 * Sajterna, en gång var och sorterade på namn. Samma webbplats under olika namn räknas som en, med det första namnet.
 * Bara http- och https-adresser tas med.
 */
export function sajter(kallor: readonly { namn: string; url: string }[]): Kallsajt[] {
  const per = new Map<string, Kallsajt>()
  for (const k of kallor) {
    const w = webbplats(k.url)
    const namn = k.namn.trim()
    if (!w || !namn || per.has(w)) continue
    per.set(w, { namn, url: k.url, webbplats: w })
  }
  return [...per.values()].sort((a, b) => a.namn.localeCompare(b.namn, 'sv'))
}

/** Källorna till MinVandrings recept, ur recept.csv (kolumnerna inspirerat_av och inspirerat_av_url). */
export function receptkallor(receptCsv: string): { namn: string; url: string }[] {
  return lasCsv(receptCsv).rader.map((r) => ({ namn: r.falt.inspirerat_av ?? '', url: r.falt.inspirerat_av_url ?? '' }))
}

/** Länkarna i en text i Torka själv, som källor. */
const lankarI = (text: string | null | undefined) => (text ? textdelar(text).flatMap((d) => (d.typ === 'lank' ? [{ namn: d.text, url: d.url }] : [])) : [])

/** Källorna till Torka själv: receptens och råvarornas källor och länkarna i texterna, också i Kom igång. */
export function torkkallor(): { namn: string; url: string }[] {
  return [
    ...TORKRECEPT.flatMap((r) => [...r.kallor, ...r.avsnitt.flatMap((a) => lankarI(a.text))]),
    ...TORKGUIDER.flatMap((g) => [...g.kallor, ...[g.forbered, g.torrhet, g.paTur, g.notis].flatMap(lankarI)]),
    ...KOM_IGANG.flatMap((a) => [...(a.stycken ?? []), ...(a.punkter ?? [])].flatMap(lankarI)),
  ]
}
