// Hur matens vikt delas mellan deltagarna. Rena funktioner utan databas.
import type { Deltagare } from '@/lib/typer'

/**
 * Hur stor andel av människornas mat varje deltagare bär.
 * Personer med en egen andel får den. Resten delas lika mellan personerna utan egen andel. Hundar får 0.
 */
export function matandelar(deltagare: Deltagare[]): Map<string, number> {
  const personer = deltagare.filter((d) => d.typ === 'person')
  const satta = personer.filter((d) => d.matandel != null)
  const summaSatta = satta.reduce((s, d) => s + (d.matandel ?? 0), 0)
  const utan = personer.length - satta.length
  const rest = Math.max(0, 1 - summaSatta)
  const ut = new Map<string, number>()
  for (const d of deltagare) {
    if (d.typ === 'hund') ut.set(d.id, 0)
    else if (d.matandel != null) ut.set(d.id, d.matandel)
    else ut.set(d.id, utan > 0 ? rest / utan : 0)
  }
  return ut
}

/**
 * Matvikt i gram per deltagare vid start.
 * @param manniskomatG all mat till personerna (recept + extra), utan hundmat
 * @param dagarInklReserv vandringsdagar + reservdagar, för hundmaten
 */
export function matvikter(manniskomatG: number, deltagare: Deltagare[], dagarInklReserv: number): Map<string, number> {
  const andelar = matandelar(deltagare)
  const ut = new Map<string, number>()
  for (const d of deltagare) {
    const egen = d.typ === 'hund' ? (d.hundmatPerDagG ?? 0) * dagarInklReserv : 0
    ut.set(d.id, manniskomatG * (andelar.get(d.id) ?? 0) + egen)
  }
  return ut
}
