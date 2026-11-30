/**
 * Detaljvyn för en butiksvara eller ett livsmedel i Matkatalogen: näringen per 100 g som nyckeltal, förpackningen och
 * vilken bild kortet får. Rena funktioner utan databas.
 */
import { huvudgruppFor } from './livsmedelsgrupper'
import { katalogbild } from './matkatalog'
import type { Livsmedel, Varukatalogvara } from '@/lib/typer'
import { KORTBILDER } from '@/lib/kortbilder'

export type Naringsnyckel = 'kcal' | 'protein' | 'fett' | 'kolhydrater' | 'fiber' | 'socker' | 'salt' | 'vatten'

/** Näringen per 100 g. Saknas ett värde är det null. Vatten finns bara för livsmedel. */
export type Naring100 = Record<Naringsnyckel, number | null>

export const NARINGSETIKETT: Record<Naringsnyckel, string> = {
  kcal: 'Energi',
  protein: 'Protein',
  fett: 'Fett',
  kolhydrater: 'Kolhydrater',
  fiber: 'Fiber',
  socker: 'Socker',
  salt: 'Salt',
  vatten: 'Vatten',
}

export const NARINGSORDNING: readonly Naringsnyckel[] = ['kcal', 'protein', 'fett', 'kolhydrater', 'fiber', 'socker', 'salt', 'vatten']

/** Databasen kan lämna numeric som text. Tomt och det som inte är ett tal blir null. */
function tal(x: number | string | null | undefined): number | null {
  if (x === null || x === undefined || x === '') return null
  const n = Number(x)
  return Number.isFinite(n) ? n : null
}

export function naringForVara(v: Pick<Varukatalogvara, 'kcal_per_100g' | 'protein_per_100g' | 'fett_per_100g' | 'kolhydrater_per_100g' | 'fiber_per_100g' | 'socker_per_100g' | 'salt_per_100g'>): Naring100 {
  return {
    kcal: tal(v.kcal_per_100g),
    protein: tal(v.protein_per_100g),
    fett: tal(v.fett_per_100g),
    kolhydrater: tal(v.kolhydrater_per_100g),
    fiber: tal(v.fiber_per_100g),
    socker: tal(v.socker_per_100g),
    salt: tal(v.salt_per_100g),
    vatten: null,
  }
}

export function naringForLivsmedel(
  l: Pick<Livsmedel, 'kcal_per_100g' | 'protein_per_100g' | 'fett_per_100g' | 'kolhydrater_per_100g' | 'fiber_per_100g' | 'sockerarter_per_100g' | 'salt_per_100g' | 'vatten_per_100g'>,
): Naring100 {
  return {
    kcal: tal(l.kcal_per_100g),
    protein: tal(l.protein_per_100g),
    fett: tal(l.fett_per_100g),
    kolhydrater: tal(l.kolhydrater_per_100g),
    fiber: tal(l.fiber_per_100g),
    socker: tal(l.sockerarter_per_100g),
    salt: tal(l.salt_per_100g),
    vatten: tal(l.vatten_per_100g),
  }
}

/** Ett näringsvärde som det står: kcal i hela tal, övriga i gram med högst en decimal (salt två). */
export function formateraNaring(nyckel: Naringsnyckel, varde: number): string {
  if (nyckel === 'kcal') return `${Math.round(varde).toLocaleString('sv-SE')} kcal`
  return `${varde.toLocaleString('sv-SE', { maximumFractionDigits: nyckel === 'salt' ? 2 : 1 })} g`
}

/** Nyckeltalen: alla värden som finns, i ordningen energi, protein, fett, kolhydrater, fiber, socker, salt och vatten. */
export function naringsnyckeltal(n: Naring100): { etikett: string; varde: string }[] {
  return NARINGSORDNING.flatMap((k) => (n[k] === null ? [] : [{ etikett: NARINGSETIKETT[k], varde: formateraNaring(k, n[k]) }]))
}

/** Förpackningen och portionen, till exempel "500 g, portion 40 g". */
export function forpackningstext(v: Pick<Varukatalogvara, 'forpackning_g' | 'portion_g'>): string {
  const portion = tal(v.portion_g)
  return [`${v.forpackning_g.toLocaleString('sv-SE')} g`, portion ? `portion ${portion.toLocaleString('sv-SE', { maximumFractionDigits: 1 })} g` : null].filter(Boolean).join(', ')
}

/**
 * Bilden på kortet och överst i vyn, utan storlek och filändelse. Astras egna kortbilder (npm run katalogbilder --
 * --kort) tar över när de finns. Annars används rutans bild för kategorin eller huvudgruppen. null när livsmedlets grupp
 * inte hör till någon huvudgrupp.
 */
export function kortbild(del: 'varor' | 'livsmedel', nyckel: string | null): string | null {
  if (!nyckel) return null
  const namn = katalogbild(del, nyckel)
  return KORTBILDER.has(namn) ? `kort/${namn}` : namn
}

/** Bilden för ett livsmedel, efter dess huvudgrupp. */
export const livsmedelsbild = (grupp: string | null, namn: string) => kortbild('livsmedel', huvudgruppFor(grupp, namn))
