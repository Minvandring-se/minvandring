import { useCallback, useEffect, useState } from 'react'
import { TEMAFARG, TEMA_HANDELSE, aktivtLage, lasTemaval, sparaTemaval, temaAttribut, temaEfterInloggning, type Lage, type Temaval } from '@/moduler/konto/logik/tema'

const MORK_ENHET = '(prefers-color-scheme: dark)'

function lagring(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/** Sätter data-tema på html och webbläsarens färg runt sidan. Samma sak som skriptet i index.html gör vid start. */
export function tillampaTema(val: Temaval) {
  const html = document.documentElement
  const attribut = temaAttribut(val)
  if (attribut) html.setAttribute('data-tema', attribut)
  else html.removeAttribute('data-tema')
  // Varje meta theme-color har en media för ljust eller mörkt. Ett val skriver över båda, "system" låter media bestämma.
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const egen: Lage = meta.media.includes('dark') ? 'mork' : 'ljus'
    meta.content = TEMAFARG[attribut ?? egen]
  }
}

/**
 * Kontots val när profilen har hämtats. Det tillämpas och sparas på enheten, så att nästa start blir rätt direkt.
 * Utan val på kontot står enhetens kvar.
 */
export function tillampaKontotsTema(konto: unknown) {
  const val = temaEfterInloggning(konto)
  if (!val) return
  sparaTemaval(lagring(), val)
  tillampaTema(val)
  window.dispatchEvent(new Event(TEMA_HANDELSE))
}

/**
 * Valet av ljust, mörkt eller som enheten, och läget som gäller just nu.
 * Valet sparas på enheten (och på kontot av Utseende). Med "system" följer läget enheten, även när den byter medan
 * sidan är öppen.
 */
export function useTema() {
  const [val, setVal] = useState<Temaval>(() => lasTemaval(lagring()))
  const [enhetenArMork, setEnhetenArMork] = useState(() => window.matchMedia?.(MORK_ENHET).matches ?? false)

  useEffect(() => {
    const media = window.matchMedia?.(MORK_ENHET)
    if (!media) return
    const andrad = (e: MediaQueryListEvent) => setEnhetenArMork(e.matches)
    media.addEventListener('change', andrad)
    return () => media.removeEventListener('change', andrad)
  }, [])

  // Kontots val kan komma efter att sidan har visats.
  useEffect(() => {
    const kontot = () => setVal(lasTemaval(lagring()))
    window.addEventListener(TEMA_HANDELSE, kontot)
    return () => window.removeEventListener(TEMA_HANDELSE, kontot)
  }, [])

  const valj = useCallback((nytt: Temaval) => {
    sparaTemaval(lagring(), nytt)
    tillampaTema(nytt)
    setVal(nytt)
  }, [])

  return { val, valj, lage: aktivtLage(val, enhetenArMork) }
}
