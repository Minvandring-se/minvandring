/** Så länge väntar appen på nätet innan den visar det som är sparat på telefonen. */
export const RESERV_MS = 2500

/**
 * Hämtar från nätet, med det sparade på telefonen i reserv. Utan nät visas det sparade direkt, och på ett långsamt nät
 * efter en stund, så att man inte står och väntar vid leden. Kommer svaret sedan ersätter det alltid det sparade.
 * Finns inget sparat och hämtningen misslyckas anropas onFel. Svaret avbryter allt som inte har hänt än.
 */
export function hamtaMedReserv<T, S>({
  hamta,
  sparat,
  onNytt,
  onSparat,
  onFel,
  uppkopplad = navigator.onLine,
}: {
  hamta: () => Promise<T | null>
  sparat: () => S | null
  onNytt: (nytt: T) => void
  onSparat: (sparat: S) => void
  onFel: () => void
  uppkopplad?: boolean
}): () => void {
  let avbruten = false
  let visat = false

  function reserv(): boolean {
    if (avbruten || visat) return visat
    const s = sparat()
    if (s === null) return false
    visat = true
    onSparat(s)
    return true
  }

  const timer = setTimeout(reserv, uppkopplad ? RESERV_MS : 0)
  hamta()
    .catch(() => null)
    .then((nytt) => {
      clearTimeout(timer)
      if (avbruten) return
      if (nytt !== null) onNytt(nytt)
      else if (!reserv()) onFel()
    })
  return () => {
    avbruten = true
    clearTimeout(timer)
  }
}
