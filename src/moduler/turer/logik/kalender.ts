// Kalendern där man väljer avresa och hemkomst på en gång. Rena funktioner utan databas. Datum är ÅÅÅÅ-MM-DD och månader ÅÅÅÅ-MM.
import { KORTA_MANADER, MANADER } from '@/lib/datum'

export interface Datumval {
  avresa: string
  hemkomst: string
}

/** Vilket av datumen nästa tryck i kalendern väljer. */
export type Datumdel = 'avresa' | 'hemkomst'

/**
 * Ett tryck på en dag. Efter avresan väljer man hemkomsten, utan att kalendern stängs. En hemkomst som redan finns är
 * kvar om den inte hamnar före avresan. Trycker man på en dag före avresan när man väljer hemkomst blir den ny avresa.
 */
export function valjDag(val: Datumval, del: Datumdel, dag: string): { val: Datumval; nasta: Datumdel | 'klar' } {
  if (del === 'hemkomst' && val.avresa && dag >= val.avresa) return { val: { ...val, hemkomst: dag }, nasta: 'klar' }
  return { val: { avresa: dag, hemkomst: val.hemkomst >= dag ? val.hemkomst : '' }, nasta: 'hemkomst' }
}

/** Dagarna i en månad, med tomma platser först så att den första hamnar på rätt veckodag. Veckan börjar på måndag. */
export function manadsdagar(manad: string): (string | null)[] {
  const [ar, m] = manad.split('-').map(Number)
  const tomma = (new Date(Date.UTC(ar, m - 1, 1)).getUTCDay() + 6) % 7
  const antal = new Date(Date.UTC(ar, m, 0)).getUTCDate()
  return [...Array.from({ length: tomma }, () => null), ...Array.from({ length: antal }, (_, i) => `${manad}-${String(i + 1).padStart(2, '0')}`)]
}

/** Månaden ett antal månader efter eller före. "2026-12" och 1 ger "2027-01". */
export function flyttaManad(manad: string, steg: number): string {
  const [ar, m] = manad.split('-').map(Number)
  return new Date(Date.UTC(ar, m - 1 + steg, 1)).toISOString().slice(0, 7)
}

/** Samma dag i en annan månad, eller månadens sista dag när den är kortare. "2027-01-31" och 1 ger "2027-02-28". */
export function flyttaDagManad(dag: string, steg: number): string {
  const dagar = manadsdagar(flyttaManad(dag.slice(0, 7), steg)).filter((d) => d !== null)
  return dagar[Math.min(Number(dag.slice(8)), dagar.length) - 1]
}

/** "Juli 2027" */
export function manadstext(manad: string): string {
  const [ar, m] = manad.split('-').map(Number)
  const namn = MANADER[m - 1]
  return `${namn[0].toUpperCase()}${namn.slice(1)} ${ar}`
}

/** "lördag 10 juli 2027" */
export function dagtext(dag: string): string {
  return new Date(`${dag}T12:00:00Z`).toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

/** "lör 11 sep 2027", kort nog för två fält bredvid varandra i mobilen. */
export function kortDag(dag: string): string {
  const [ar, m, d] = dag.split('-').map(Number)
  const veckodag = new Date(`${dag}T12:00:00Z`).toLocaleDateString('sv-SE', { weekday: 'short', timeZone: 'UTC' })
  return `${veckodag} ${d} ${KORTA_MANADER[m - 1]} ${ar}`
}
