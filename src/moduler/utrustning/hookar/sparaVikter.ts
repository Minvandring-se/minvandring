import type { NyVikt } from '@/moduler/utrustning/logik/fyllIVikter'
import { supabase } from '@/lib/supabase'

/** Sparar vikterna som vägda, en sak i taget. Svarar med id:t på dem som gick, så att resten står kvar i fälten. */
export async function sparaVikter(vikter: readonly NyVikt[]): Promise<ReadonlySet<string>> {
  const klient = supabase
  if (!klient) return new Set()
  const svar = await Promise.all(vikter.map(({ sak, g }) => klient.from('forradssaker').update({ vikt_g: g, vagd_g: g }).eq('id', sak.id).select('id')))
  return new Set(svar.flatMap(({ data, error }) => (error ? [] : (data ?? []).map((r) => r.id as string))))
}
