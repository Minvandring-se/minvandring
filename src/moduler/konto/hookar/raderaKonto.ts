import { supabase } from '@/lib/supabase'
import { glomAllt, telefonen } from '@/lib/utanNat'
import type { TurMedDeltagare } from '@/moduler/konto/logik/raderaKonto'

/** Ens turer med deltagarnas konton och roller, eller null när de inte gick att hämta. */
export async function hamtaTurerMedDeltagare(): Promise<TurMedDeltagare[] | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('turer').select('id, namn, deltagare(user_id, roll)').order('namn')
  return error ? null : data
}

/**
 * Raderar det egna kontot via Edge Function radera-konto. Svarar med om det gick. Det som är sparat på enheten raderas
 * först när kontot är borta, och sedan återstår att logga ut (loggaUt).
 */
export async function raderaKontot(): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.functions.invoke<{ raderat?: boolean }>('radera-konto', { method: 'POST' })
  if (error || data?.raderat !== true) return false
  glomAllt(telefonen())
  return true
}
