import { useLocation, useNavigate, useSearchParams } from 'react-router'

/** Det som sparas i historiken när detaljvyn öppnas från sidan. */
export interface Detaljlage {
  panel: true
  /** Hur många steg vyn har öppnats i följd (till exempel via Passar med), så att Stäng går tillbaka förbi alla. */
  djup: number
  /** Namnet på det man kom ifrån, för en knapp tillbaka dit. */
  fran?: string
  /** Raden eller kortet som vyn öppnades från, när en annan vy har tagit dess plats (bytTill). Dit går fokus när den stängs. */
  rad?: string
}

/**
 * Den öppna saken i detaljvyn, som en sökparameter i adressen (till exempel ?produkt=<id>), så att bakåtknappen
 * stänger vyn och en länk kan öppna den direkt.
 * - oppna lägger ett nytt steg i historiken.
 * - byt byter det som visas utan ett nytt steg, för att bläddra till ett annat kort eller välja en annan storlek.
 *   Med null tas parametern bort, också utan ett nytt steg.
 * - bytTill stänger vyn och öppnar en annan i samma steg, till exempel Jämför från en sak.
 * - stang går tillbaka om vyn öppnades här, annars tas parametern bort ur adressen.
 */
export function useDetaljParam(namn: string) {
  const [parametrar, setParametrar] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const lage = location.state as Partial<Detaljlage> | null

  function med(varde: string | null) {
    const p = new URLSearchParams(parametrar)
    if (varde === null) p.delete(namn)
    else p.set(namn, varde)
    return p
  }

  return {
    id: parametrar.get(namn),
    fran: lage?.fran,
    oppna(varde: string, fran?: string) {
      const nytt: Detaljlage = { panel: true, djup: (lage?.panel ? (lage.djup ?? 1) : 0) + 1, fran }
      setParametrar(med(varde), { state: nytt })
    },
    /**
     * En länk som öppnar vyn där man står: samma sida med parametern, och resten av adressen kvar. Används med Link, så
     * att det går att öppna i en ny flik, till exempel <Link to={l.to} state={l.state}>.
     */
    lank(varde: string): { to: string; state: Detaljlage } {
      return { to: `${location.pathname}?${med(varde)}`, state: { panel: true, djup: (lage?.panel ? (lage.djup ?? 1) : 0) + 1 } }
    },
    byt(varde: string | null) {
      setParametrar(med(varde), { replace: true, state: location.state })
    },
    bytTill(annan: string, varde: string, rad = parametrar.get(namn) ?? undefined) {
      const p = med(null)
      p.set(annan, varde)
      setParametrar(p, { replace: true, state: { ...lage, rad } })
    },
    stang() {
      if (lage?.panel) {
        navigate(-(lage.djup ?? 1))
        return
      }
      setParametrar(med(null), { replace: true })
    },
    /** Stänger bara den här vyn och går ett steg bakåt, när den öppnades ovanpå en annan vy som ska vara kvar. */
    stangOversta() {
      if (lage?.panel) navigate(-1)
      else setParametrar(med(null), { replace: true })
    },
  }
}
