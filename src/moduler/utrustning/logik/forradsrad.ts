// Raden under namnet i förrådets lista: bara det som tillför något. Allt finns kvar i den utfällda delen.
// Rena funktioner utan databas.
import { formateraVikt, kategoriFor, underkategoriFor } from './forrad'
import { konEtikett, utanKon } from './kladstorlek'
import { arKlader } from './produktegenskaper'
import type { ForradsProdukt, Forradssak } from '@/lib/typer'

/** Versioner som inte säger något i listan. */
const TOMMA_VERSIONER = /^(one size|onesize|en storlek|os)$/i

/** Det som behövs för att skilja två storlekar av samma modell åt. */
export interface MedVersion {
  namn: string
  storlek?: string | null
  produkter?: Pick<ForradsProdukt, 'version' | 'underkategori' | 'egenskaper'> | null
}

/** Versionen (inte One Size, samma som kön eller det namnet redan slutar med), och kön och ens storlek för kläder ur katalogen. */
function versionsdelar({ namn, storlek, produkter: p }: MedVersion): string[] {
  // En egen produkt har bara storleken, om den inte redan står sist i namnet.
  if (!p) return storlek && !namn.trim().toLowerCase().endsWith(` ${storlek.toLowerCase()}`) ? [storlek] : []
  const klader = arKlader(p.underkategori)
  const kon = klader ? konEtikett(p.egenskaper) : null
  const iNamnet = !!p.version && namn.trim().toLowerCase().endsWith(` ${p.version.trim().toLowerCase()}`)
  const version = p.version && !TOMMA_VERSIONER.test(p.version.trim()) && p.version !== kon && !iNamnet ? p.version : null
  return [version, kon, klader ? storlek : null].filter((d): d is string => !!d)
}

/** Versionen och storleken i en rad, till exempel "Long" eller "Herr · L", eller null när inget skiljer. */
export function versionstext(sak: MedVersion): string | null {
  return versionsdelar(sak).join(' · ') || null
}

/**
 * Gasen i en patron, så att det framgår vad som är innehåll och vad som är vikt att bära: "230 g gas, hela patronen 390 g".
 * null när katalogen inte säger hur mycket gas det är. Väger saken inte mer än gasen går hela patronen inte att säga.
 */
export function patrontext({ vikt_g, produkter, egenskaper }: Pick<Forradssak, 'vikt_g' | 'produkter' | 'egenskaper'>): string | null {
  const { typ, bransle_g: gas } = (produkter?.egenskaper ?? egenskaper ?? {}) as { typ?: unknown; bransle_g?: unknown }
  if (typ !== 'skruvpatron' || typeof gas !== 'number') return null
  return vikt_g !== null && vikt_g > gas ? `${formateraVikt(gas)} gas, hela patronen ${formateraVikt(vikt_g)}` : `${formateraVikt(gas)} gas i patronen`
}

/** Versionen under namnet när gasen också står där. En patrons version är ofta bara gasens vikt, "230 g", och sägs inte två gånger. */
export function versionUtanGas(sak: Forradssak): string | null {
  const version = versionstext(sak)
  return version && patrontext(sak)?.startsWith(`${version} gas`) ? null : version
}

/** Namnet i en lista: för kläder ur katalogen utan M eller W sist, eftersom det läses som storleken. */
export function listnamn({ namn, produkter }: MedVersion): string {
  return produkter && arKlader(produkter.underkategori) ? utanKon(namn) : namn
}

/**
 * Delarna i raden under namnet, i ordning: underkategorin (inte när gruppens rubrik redan säger den), versionen (inte
 * One Size eller samma som kön), kön och storlek för kläder ur katalogen, köket, och märket (inte när namnet redan
 * börjar med det). Till exempel ["Regnkläder", "Herr", "L"] under Jackor, eller ["HA", "Ingår i ditt kök"].
 */
export function raddelar(sak: Forradssak, kok: string | null, gruppRubrik: string | null): string[] {
  const under = underkategoriFor(sak.kategori, sak.underkategori)?.etikett ?? kategoriFor(sak.kategori).etikett
  const p = sak.produkter
  const marke = p?.marke && !sak.namn.toLowerCase().startsWith(p.marke.toLowerCase()) ? p.marke : null
  return [under === gruppRubrik ? null : under, ...versionsdelar(sak), kok, marke].filter((d): d is string => !!d)
}

/** Storleken eller versionen i förrådets lista: "M/L", och för kläder bara storleken. Kön och allt annat står i sakens vy. */
export function radvariant(sak: MedVersion): string | null {
  return versionsdelar(sak).at(-1) ?? null
}

/**
 * Namnet delat så att slutet kan hållas ihop med storleken eller antalet efter det, och de aldrig står ensamma på en rad.
 * Är sista ordet kort följer ordet före med, så att det blir "Skort II" och inte bara "II".
 */
export function namnMedSlut(namn: string): { borjan: string; slut: string } {
  let i = namn.lastIndexOf(' ')
  if (i > 0 && namn.length - i - 1 <= 3) {
    const forra = namn.lastIndexOf(' ', i - 1)
    if (forra > 0 && namn.length - forra - 1 <= 14) i = forra
  }
  return i < 0 ? { borjan: '', slut: namn } : { borjan: namn.slice(0, i + 1), slut: namn.slice(i + 1) }
}
