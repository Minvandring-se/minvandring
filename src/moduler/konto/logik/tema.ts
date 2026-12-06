// Ljust och mörkt läge. Valet sparas på kontot (profiler.tema) och i localStorage på enheten. Före inloggning och tills
// profilen har hämtats gäller enhetens val, sedan kontots om det finns ett (temaEfterInloggning).
// Samma nyckel och samma logik finns i ett litet skript i index.html, som sätter läget innan React startar så att sidan inte blinkar.

export type Temaval = 'ljus' | 'mork' | 'system'
export type Lage = 'ljus' | 'mork'

export const TEMA_NYCKEL = 'minvandring-tema'
export const TEMAVAL: readonly Temaval[] = ['ljus', 'mork', 'system']

/** Webbläsarens färg runt sidan (theme-color), samma som bakgrunden i varje läge. */
export const TEMAFARG: Record<Lage, string> = { ljus: '#f7f8f5', mork: '#0e1512' }

/** Ett sparat värde som ett giltigt val. Saknat, okänt eller trasigt värde blir "system". */
export function tolkaTemaval(varde: unknown): Temaval {
  return TEMAVAL.includes(varde as Temaval) ? (varde as Temaval) : 'system'
}

/** Händelsen på window när kontots val har tillämpats, så att Utseende visar det. */
export const TEMA_HANDELSE = 'minvandring-tema'

/**
 * Valet som ska gälla när profilen har hämtats: kontots, eller null när kontot inte har något giltigt val och enhetens
 * val får stå kvar.
 */
export function temaEfterInloggning(konto: unknown): Temaval | null {
  return TEMAVAL.includes(konto as Temaval) ? (konto as Temaval) : null
}

/** Läser valet. Går lagringen inte att nå (privat läge, blockerad) gäller "system". */
export function lasTemaval(lagring: Pick<Storage, 'getItem'> | null | undefined): Temaval {
  try {
    return tolkaTemaval(lagring?.getItem(TEMA_NYCKEL))
  } catch {
    return 'system'
  }
}

/** Sparar valet. "system" sparas som att inget val finns. Returnerar false om det inte gick att spara. */
export function sparaTemaval(lagring: Pick<Storage, 'setItem' | 'removeItem'> | null | undefined, val: Temaval): boolean {
  if (!lagring) return false
  try {
    if (val === 'system') lagring.removeItem(TEMA_NYCKEL)
    else lagring.setItem(TEMA_NYCKEL, val)
    return true
  } catch {
    return false
  }
}

/** Läget som gäller: det valda, eller enhetens när valet är "system". */
export function aktivtLage(val: Temaval, enhetenArMork: boolean): Lage {
  if (val === 'system') return enhetenArMork ? 'mork' : 'ljus'
  return val
}

/** Värdet för data-tema på html. null betyder att attributet tas bort och CSS följer enheten. */
export function temaAttribut(val: Temaval): Lage | null {
  return val === 'system' ? null : val
}
