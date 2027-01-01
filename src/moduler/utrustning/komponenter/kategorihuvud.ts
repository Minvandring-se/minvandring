/** Id på rubriken för en del av förrådets lista, som ringarna hoppar till. */
export function kategorihuvud(nyckel: string): string {
  return `forrad-${nyckel}`
}

/** Underrubrikerna i ett kategorikort: mörkblå text med en tunn grå linje under. */
export const underrubrik =
  'relative pt-3.5 pb-1.5 text-base leading-snug font-semibold tracking-normal text-primary after:absolute after:inset-x-3.5 after:bottom-0 after:h-px after:bg-border'

/** Id på den tomma ytan efter listan, som växer när en av de sista kategorierna ska nå upp. */
export const LISTANS_SLUT = 'forrad-slut'
