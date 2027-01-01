/** Id på rubriken för en del av förrådets lista, som ringarna hoppar till. */
export function kategorihuvud(nyckel: string): string {
  return `forrad-${nyckel}`
}

/** Id på den tomma ytan efter listan, som växer när en av de sista kategorierna ska nå upp. */
export const LISTANS_SLUT = 'forrad-slut'
