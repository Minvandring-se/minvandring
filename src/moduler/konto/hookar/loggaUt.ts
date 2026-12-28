import { supabase } from '@/lib/supabase'
import { glomAllt, telefonen } from '@/lib/utanNat'

/**
 * Loggar ut den här enheten, också utan nät. Andra enheter är kvar inloggade: annars skulle en utloggning på datorn
 * radera packlistan som ligger sparad på telefonen. Det sparade här raderas först, så att det försvinner även om något
 * går fel sedan.
 */
export async function loggaUt(): Promise<void> {
  glomAllt(telefonen())
  await supabase?.auth.signOut({ scope: 'local' })
}

/**
 * Loggar ut alla enheter, till exempel när en telefon är borttappad. Svarar med om det gick: utan nät är alla kvar
 * inloggade, och då ligger det sparade kvar här. De andra enheterna märker det när deras inloggning ska förnyas, inom
 * en timme, och raderar då sitt sparade.
 */
export async function loggaUtOverallt(): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.auth.signOut({ scope: 'global' })
  if (error) return false
  glomAllt(telefonen())
  return true
}
