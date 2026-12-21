import { useSyncExternalStore } from 'react'

/**
 * Om fönstret är minst så brett, i rem (64 är lg), och följer med när det ändras. För det som måste byggas olika och inte
 * bara se olika ut. Annars räcker Tailwinds brytpunkter. Falskt när sidan ritas utan webbläsare.
 */
export function useMinBredd(rem: number): boolean {
  const fraga = `(min-width: ${rem}rem)`
  return useSyncExternalStore(
    (l) => {
      const m = window.matchMedia(fraga)
      m.addEventListener('change', l)
      return () => m.removeEventListener('change', l)
    },
    () => window.matchMedia(fraga).matches,
    () => false,
  )
}
