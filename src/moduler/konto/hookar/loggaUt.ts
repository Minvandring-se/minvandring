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
