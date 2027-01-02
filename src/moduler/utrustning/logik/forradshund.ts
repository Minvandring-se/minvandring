// Hunden i bilden av förrådet. Den syns när man har valt det, eller när det finns hundsaker i förrådet. Valet sparas på
// enheten och ändrar inga saker. Rena funktioner utan databas.

/** Det hunden kan ha på sig i bilden. Varje val har en egen bild, public/illustrationer/forrad-hund-<nyckel>.webp. */
export const HUNDVAL = [
  { nyckel: 'klovjevaska', namn: 'Klövjeväska' },
  { nyckel: 'sele', namn: 'Sele' },
  { nyckel: 'tacke', namn: 'Täcke' },
  { nyckel: 'ingen', namn: 'Inget' },
] as const

export type Hundval = (typeof HUNDVAL)[number]['nyckel']

/** Det som är sparat: vad hunden har på sig, utan när man har tagit bort den och null när man inte har valt. */
export type SparadHund = Hundval | 'utan' | null

const HUND = 'minvandring-forrad-hund'

export function lasHund(lagring: () => Pick<Storage, 'getItem'>): SparadHund {
  try {
    const sparat = lagring().getItem(HUND)
    return sparat === 'utan' ? sparat : (HUNDVAL.find((h) => h.nyckel === sparat)?.nyckel ?? null)
  } catch {
    return null
  }
}

/** Sparar valet. Går det inte, till exempel i privat läge, gäller det tills man laddar om. */
export function sparaHund(lagring: () => Pick<Storage, 'setItem'>, hund: Hundval | 'utan'): void {
  try {
    lagring().setItem(HUND, hund)
  } catch {
    // Valet gäller ändå på sidan.
  }
}

/** Hunden som visas, eller null. Den som har hundsaker får hunden utan att välja, med klövjeväska. */
export function hundIBilden(sparad: SparadHund, harHundsaker: boolean): Hundval | null {
  if (sparad === 'utan') return null
  return sparad ?? (harHundsaker ? 'klovjevaska' : null)
}
