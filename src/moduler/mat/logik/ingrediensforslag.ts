// Förslagen i ingrediensfältet: flera källor i en gemensam sökordning. Rena funktioner utan databas.

/** Ett förslag med sin nivå enligt sokniva och sin källa, där en lägre källa går först på samma nivå. */
export interface Rangordnat<T> {
  sak: T
  niva: number
  kalla: number
}

/** Högst så många förslag visas under ett ingrediensfält. */
export const MAX_INGREDIENSFORSLAG = 8

/**
 * Förslagen i en lista: bättre nivå först, och på samma nivå den lägre källan först (vanliga ingredienser, turens
 * varor, livsmedel, butiksvaror). Nivå 0 (hela namnet) och 1 (första ordet) räknas som samma nivå, som i
 * rangordnaLivsmedel. Inom samma nivå och källa står förslagen kvar i den ordning de kom.
 */
export function blandaForslag<T>(forslag: readonly Rangordnat<T>[], max = MAX_INGREDIENSFORSLAG): T[] {
  return forslag
    .map((f, i) => ({ ...f, i }))
    .sort((a, b) => Math.max(1, a.niva) - Math.max(1, b.niva) || a.kalla - b.kalla || a.i - b.i)
    .slice(0, max)
    .map((f) => f.sak)
}
