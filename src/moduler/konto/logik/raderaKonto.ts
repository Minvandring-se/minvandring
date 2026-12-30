/** En tur med deltagarna, så mycket som behövs för att veta vad som händer med den när kontot raderas. */
export interface TurMedDeltagare {
  id: string
  namn: string
  deltagare: { user_id: string | null; roll: string }[]
}

/** Det man skriver för att bekräfta. */
export const BEKRAFTELSE = 'radera'

export const arBekraftad = (text: string) => text.trim().toLowerCase() === BEKRAFTELSE

/**
 * Vad som händer med ens turer när kontot raderas, samma regler som public.konto_raderas i databasen: en tur där man är
 * ägare raderas när ingen annan i den har ett konto, och får en ny ägare när ingen annan ägare har ett konto.
 */
export function turerVidRadering<T extends TurMedDeltagare>(turer: readonly T[], anvandarId: string): { raderas: T[]; nyAgare: T[] } {
  const raderas: T[] = []
  const nyAgare: T[] = []
  for (const tur of turer) {
    if (!tur.deltagare.some((d) => d.user_id === anvandarId && d.roll === 'owner')) continue
    const andra = tur.deltagare.filter((d) => d.user_id !== null && d.user_id !== anvandarId)
    if (andra.length === 0) raderas.push(tur)
    else if (!andra.some((d) => d.roll === 'owner')) nyAgare.push(tur)
  }
  return { raderas, nyAgare }
}
