// En egen produkt i förrådet: vilka egenskaper man kan fylla i för sorten, och hur det man skriver tolkas.
// Rena funktioner utan databas.
import { arUnderkategori, medKategori, medUnderkategori, underkategoriFor, type SakFalt } from './forrad'
import { gissaKategori } from './forradTillagg'
import { egenskaperFor, tolkaEgenskap, valideraEgenskaper, type Egenskap, type Egenskapsvarde } from './produktegenskaper'

/**
 * Egenskaper som bara behövs i katalogen: vilken storlek tillverkarens vikt gäller och hur tillverkaren har mätt.
 * Den som väger sin egen sak behöver dem inte.
 */
const BARA_KATALOGEN: ReadonlySet<string> = new Set(['viktstorlek', 'temperaturstandard', 'r_varde_standard', 'bara_system'])

/** Det som står i egenskapsfälten, som text. Ja och nej skrivs "ja" och "nej". Ett tomt fält hoppas över. */
export type Egenskapstexter = Readonly<Record<string, string>>

export interface Egenskapsfalt {
  /** De viktigaste för sorten, som visas direkt. */
  viktiga: Egenskap[]
  /** Resten, som fälls ut. */
  ovriga: Egenskap[]
}

/** Alternativen som passar sorten. Bland trosor finns till exempel bara trosor, och då är frågan onödig. */
function utanFelaktigaVal(underkategori: string, e: Egenskap): Egenskap | null {
  if (e.sort !== 'val') return e
  // Regler om andra fält, som att ett komplett kök ska ha kokkärlets volym, gäller bara katalogen.
  const val = e.val.filter((v) => !valideraEgenskaper(underkategori, { [e.nyckel]: v }).fel.some((f) => f.startsWith(`${e.nyckel}:`)))
  return val.length > 1 ? { ...e, val } : null
}

/** Fälten för en underkategori, i samma ordning som i katalogen. Är de få visas alla direkt. */
export function egenskapsfalt(underkategori: string): Egenskapsfalt {
  const alla = egenskaperFor(underkategori).flatMap((e) => (BARA_KATALOGEN.has(e.nyckel) ? [] : (utanFelaktigaVal(underkategori, e) ?? [])))
  if (alla.length <= 6) return { viktiga: alla, ovriga: [] }
  return { viktiga: alla.filter((e) => e.viktig), ovriga: alla.filter((e) => !e.viktig) }
}

/** Sparade egenskaper som text i fälten, med decimalkomma. */
export function egenskapstexter(egenskaper: Record<string, unknown> | null | undefined): Record<string, string> {
  const ut: Record<string, string> = {}
  for (const [nyckel, varde] of Object.entries(egenskaper ?? {})) {
    if (typeof varde === 'boolean') ut[nyckel] = varde ? 'ja' : 'nej'
    else if (typeof varde === 'number') ut[nyckel] = String(varde).replace('.', ',')
    else if (typeof varde === 'string') ut[nyckel] = varde
  }
  return ut
}

const tal = (n: number) => n.toLocaleString('sv-SE')

/** Vad som är fel i ett ifyllt fält, i ord som hjälper den som skriver. */
function feltext(e: Egenskap): string {
  if (e.sort !== 'heltal' && e.sort !== 'decimal') return 'Välj ett av alternativen.'
  const enhet = e.enhet ? ` ${e.enhet}` : ''
  return `Skriv ett ${e.sort === 'heltal' ? 'heltal' : 'tal'} mellan ${tal(e.min)} och ${tal(e.max)}${enhet}.`
}

/**
 * Gör om fälten till det som sparas. Bara egenskaper som hör till sorten följer med, så det som skrevs innan man bytte
 * sort sparas aldrig. Inget ifyllt ger null.
 */
export function tolkaEgenskaper(
  underkategori: string,
  texter: Egenskapstexter,
): { ok: true; varden: Record<string, Egenskapsvarde> | null } | { ok: false; fel: Record<string, string> } {
  const { viktiga, ovriga } = egenskapsfalt(underkategori)
  const varden: Record<string, Egenskapsvarde> = {}
  const fel: Record<string, string> = {}
  for (const e of [...viktiga, ...ovriga]) {
    const skrivet = (texter[e.nyckel] ?? '').trim()
    if (!skrivet) continue
    // "10 000" är ett tal med mellanrum mellan tusentalen.
    const tolkad = tolkaEgenskap(e, e.sort === 'heltal' || e.sort === 'decimal' ? skrivet.replace(/\s/g, '') : skrivet)
    if ('fel' in tolkad || !giltigt(e, tolkad.varde)) fel[e.nyckel] = feltext(e)
    else varden[e.nyckel] = tolkad.varde
  }
  if (Object.keys(fel).length > 0) return { ok: false, fel }
  return { ok: true, varden: Object.keys(varden).length > 0 ? varden : null }
}

function giltigt(e: Egenskap, varde: Egenskapsvarde): boolean {
  if (e.sort === 'heltal' || e.sort === 'decimal') return typeof varde === 'number' && varde >= e.min && varde <= e.max
  if (e.sort === 'val') return e.val.includes(String(varde))
  return true
}

/**
 * Texterna efter att sorten har bytts: ett val som inte finns i den nya sorten töms, så att fältet inte ser ifyllt ut
 * med något annat. Resten står kvar, så att man kan byta tillbaka utan att skriva om.
 */
export function efterSortbyte(underkategori: string, texter: Egenskapstexter): Record<string, string> {
  const { viktiga, ovriga } = egenskapsfalt(underkategori)
  const ut = { ...texter }
  for (const e of [...viktiga, ...ovriga]) {
    const val = e.sort === 'val' ? e.val : e.sort === 'janej' ? ['ja', 'nej'] : null
    if (val && ut[e.nyckel] && !val.includes(ut[e.nyckel])) ut[e.nyckel] = ''
  }
  return ut
}

/**
 * Formuläret efter att namnet har ändrats: sorten följer namnet tills man har valt själv. Känns inget ord igen står det
 * senaste förslaget kvar, så att sorten inte försvinner medan man skriver vidare. Var en kategori vald i sökningen
 * (bunden) gäller den, och då föreslås bara en underkategori i den.
 */
export function medGissadSort(falt: SakFalt, bunden?: string): SakFalt {
  const gissad = gissaKategori(falt.namn)
  if (!gissad || (bunden && (gissad.kategori !== bunden || !gissad.underkategori))) return falt
  const under = gissad.underkategori ?? ''
  if (falt.kategori === gissad.kategori && falt.underkategori === under) return falt
  const med = medKategori(falt, gissad.kategori)
  return under && arUnderkategori(gissad.kategori, under) ? medUnderkategori(med, under) : med
}

/** Sorten i ord: underkategorin, eller null när ingen är vald. */
export function sortnamn(falt: Pick<SakFalt, 'kategori' | 'underkategori'>): string | null {
  return underkategoriFor(falt.kategori, falt.underkategori)?.etikett ?? null
}
