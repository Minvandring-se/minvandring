import { supabase } from '@/lib/supabase'
import { glomAllt, telefonen } from '@/lib/utanNat'

/**
 * Loggar ut, också utan nät. Det sparade på telefonen raderas först, så att det försvinner även om något går fel sedan.
 * Når appen inte Supabase loggas bara den här telefonen ut.
 */
export async function loggaUt(): Promise<void> {
  glomAllt(telefonen())
  const svar = await supabase?.auth.signOut()
  if (svar?.error) await supabase?.auth.signOut({ scope: 'local' })
}
