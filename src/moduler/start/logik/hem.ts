// Sidan Hem: rutan med nästa tur, och veckans recept och led. Rena funktioner utan databas.
import type { TurIListan } from '@/moduler/turer'
import { dagarFran } from '@/lib/datum'

function delar(datum: string): { ar: number; manad: number; dag: number } {
  const [ar, manad, dag] = datum.split('-').map(Number)
  return { ar, manad, dag }
}

/** Förnamnet ur profilens namn: det första ordet. Tomt när namnet saknas. */
export function fornamn(namn: string): string {
  return namn.trim().split(/\s+/)[0] ?? ''
}

/**
 * Det som står i den rostfärgade rutan på Hem: raden ovanför, det stora och vart rutan leder. Nästa tur öppnas. Utan
 * kommande tur leder rutan till Ny tur.
 */
export function hemruta(nasta: Pick<TurIListan, 'namn' | 'avresa'> | null, senast: Pick<TurIListan, 'namn'> | null, idag: string): { rad: string; stort: string; till: 'turen' | 'ny' } {
  if (nasta) return { rad: nedrakning(nasta.avresa, idag), stort: nasta.namn, till: 'turen' }
  if (senast) return { rad: `${senast.namn} är avklarad`, stort: 'Vart går du nästa gång?', till: 'ny' }
  return { rad: 'Kul att du är här', stort: 'Planera din första vandring', till: 'ny' }
}

function nedrakning(avresa: string | null, idag: string): string {
  if (!avresa) return 'Inget datum än'
  if (avresa < idag) return 'Pågår nu'
  const kvar = dagarFran(idag, avresa)
  return kvar === 0 ? 'I dag börjar' : kvar === 1 ? '1 dag till' : `${kvar} dagar till`
}

/** Veckonumret enligt ISO 8601 (veckan börjar på måndag, vecka 1 innehåller årets första torsdag). */
export function veckonummer(datum: string): number {
  const { ar, manad, dag } = delar(datum)
  const d = new Date(Date.UTC(ar, manad - 1, dag))
  const veckodag = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - veckodag)
  const forsta = Date.UTC(d.getUTCFullYear(), 0, 1)
  return Math.ceil(((d.getTime() - forsta) / 86_400_000 + 1) / 7)
}

/** Veckans val ur en lista (recept och leder): samma hela veckan, och nästa vecka nästa i listan. null när den är tom. */
export function veckans<T>(lista: readonly T[], idag: string): T | null {
  if (lista.length === 0) return null
  const { ar } = delar(idag)
  return lista[(ar * 53 + veckonummer(idag)) % lista.length]
}
