/** Receptets bild utan botten, som ligger direkt på sidan. Görs av scripts/receptbilder-fria.mjs. null utan bild. */
export const receptbildFri = (recept: { id: string; bild: boolean }): string | null => (recept.bild ? `/recept/${recept.id}-fri-720.webp` : null)
