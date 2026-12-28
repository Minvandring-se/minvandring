import { supabase } from '@/lib/supabase'
import type { Mejlval } from '../logik/mejl'

/**
 * Sparar ett val för mejlen. Raden ändras om den finns och skapas annars. Inte upsert: den skriver också user_id, och
 * det får ingen ändra i databasen. Svarar med om det gick.
 */
export async function sparaMejlval(anvandarId: string, nyckel: Mejlval, pa: boolean): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.from('notisinstallningar').update({ [nyckel]: pa }).eq('user_id', anvandarId).select('user_id')
  if (error) return false
  if (data.length > 0) return true
  const ny = await supabase.from('notisinstallningar').insert({ user_id: anvandarId, [nyckel]: pa })
  return !ny.error
}
