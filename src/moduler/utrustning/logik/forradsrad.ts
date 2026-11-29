// Raden under namnet i förrådets lista: bara det som tillför något. Allt finns kvar i den utfällda delen.
// Rena funktioner utan databas.
import { kategoriFor, underkategoriFor } from './forrad'
import { konEtikett } from './kladstorlek'
import { arKlader } from './produktegenskaper'
import type { Forradssak } from '@/lib/typer'

/** Versioner som inte säger något i listan. */
const TOMMA_VERSIONER = /^(one size|onesize|en storlek|os)$/i

/**
 * Delarna i raden under namnet, i ordning: underkategorin (inte när gruppens rubrik redan säger den), versionen (inte
 * One Size eller samma som kön), kön och storlek för kläder ur katalogen, köket, och märket (inte när namnet redan
 * börjar med det). Till exempel ["Regnkläder", "Herr", "L"] under Jackor, eller ["HA", "Ingår i ditt kök"].
 */
export function raddelar(sak: Forradssak, kok: string | null, gruppRubrik: string | null): string[] {
  const under = underkategoriFor(sak.kategori, sak.underkategori)?.etikett ?? kategoriFor(sak.kategori).etikett
  const p = sak.produkter
  const klader = !!p && arKlader(p.underkategori)
  const kon = klader ? konEtikett(p.egenskaper) : null
  const storlek = klader ? (sak.storlek ?? null) : null
  const version = p?.version && !TOMMA_VERSIONER.test(p.version.trim()) && p.version !== kon ? p.version : null
  const marke = p?.marke && !sak.namn.toLowerCase().startsWith(p.marke.toLowerCase()) ? p.marke : null
  return [under === gruppRubrik ? null : under, version, kon, storlek, kok, marke].filter((d): d is string => !!d)
}
