import { useCallback, useEffect, useState } from 'react'
import type { Kok } from '@/moduler/utrustning/logik/egnaKok'
import { supabase } from '@/lib/supabase'

/** null medan köken hämtas, 'fel' när de inte gick att hämta. */
export type Koklage = Kok[] | null | 'fel'

async function hamta(): Promise<Kok[] | null> {
  if (!supabase) return []
  const [kok, delar] = await Promise.all([supabase.from('kok').select('id, namn').order('namn'), supabase.from('kokdelar').select('kok_id, sak_id')])
  // PGRST205: tabellen finns inte än (migreringen är inte körd). Då finns inga kök.
  if (kok.error?.code === 'PGRST205' || delar.error?.code === 'PGRST205') return []
  if (kok.error || delar.error) return null
  const rader = (delar.data ?? []) as { kok_id: string; sak_id: string }[]
  return ((kok.data ?? []) as { id: string; namn: string }[]).map((k) => ({
    id: k.id,
    namn: k.namn,
    delar: rader.filter((d) => d.kok_id === k.id).map((d) => d.sak_id),
  }))
}

/** Ens egna kök med delarna. Hämtas igen när omgang ändras. */
export function useEgnaKok(omgang = 0): { kok: Koklage; laddaOm: () => Promise<void> } {
  const [kok, setKok] = useState<Koklage>(null)

  const laddaOm = useCallback(async () => {
    setKok((await hamta()) ?? 'fel')
  }, [])

  useEffect(() => {
    let aktuell = true
    hamta().then((k) => {
      if (aktuell) setKok(k ?? 'fel')
    })
    return () => {
      aktuell = false
    }
  }, [omgang])

  return { kok, laddaOm }
}

/** Sparar ett kök med namn och delar. Utan id skapas ett nytt. Ger kökets id, eller felet från databasen. */
export async function sparaKok(id: string | null, namn: string, delar: string[]): Promise<{ id: string | null; fel: string | null }> {
  if (!supabase) return { id: null, fel: null }
  const { data, error } = await supabase.rpc('spara_kok', { kok: id, namn: namn.trim(), delar })
  return { id: error ? null : (data as string), fel: error ? error.message : null }
}

/** Lägger en sak i ett kök. Ger felet från databasen, eller null. */
export async function laggIKok(kokId: string, sakId: string): Promise<string | null> {
  if (!supabase) return null
  const { error } = await supabase.from('kokdelar').insert({ kok_id: kokId, sak_id: sakId })
  return error ? error.message : null
}

/** Tar en sak ur ett kök. Saken finns kvar i förrådet. */
export async function taUrKok(kokId: string, sakId: string): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.from('kokdelar').delete().eq('kok_id', kokId).eq('sak_id', sakId)
  return !error
}

/** Tar bort ett kök. Sakerna finns kvar i förrådet. */
export async function taBortKok(id: string): Promise<boolean> {
  if (!supabase) return false
  const { error, count } = await supabase.from('kok').delete({ count: 'exact' }).eq('id', id)
  return !error && count === 1
}
