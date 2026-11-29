import { KORTBILDER } from './kortbilder'

/**
 * Astras bild för en underkategori i utrustningen (npm run katalogbilder -- --kort), utan storlek och filändelse, till
 * exempel kort/utrustning-talt. Kortet har en kvadrat (-160) och detaljvyn 5:2 (-480 och -960). null när bilden saknas.
 */
export function utrustningsbild(underkategori: string | null | undefined): string | null {
  if (!underkategori) return null
  const namn = `utrustning-${underkategori}`
  return KORTBILDER.has(namn) ? `kort/${namn}` : null
}

/**
 * Astras kategoribilder (kort/) är mörka linjer med ljus fyllning. I mörkt läge vänds de, så att linjerna blir ljusa
 * och fyllningen mörk på den mörka plattan, i samma gröna ton.
 */
export const kategoribildKlass = (namn: string) => (namn.startsWith('kort/') ? 'mork:invert mork:hue-rotate-180' : '')

const platshallare = (namn: string) => (KORTBILDER.has(namn) ? `kort/${namn}` : null)

/** Bilden för en påse i Matkatalogen, eftersom påsarna inte har egna bilder. */
export const PASBILD = platshallare('mat-frystorkat')

/** Bilden för ett av MinVandrings recept som saknar illustration. */
export const RECEPTBILD = platshallare('mat-recept')
