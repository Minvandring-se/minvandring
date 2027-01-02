import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useHamtad } from '@/hooks/useHamtad'
import { lyssnaPaTuren } from '@/lib/turkanal'
import type { Anteckning } from '@/moduler/turer/logik/anteckningar'
import { supabase } from '@/lib/supabase'

export type Anteckningslage = { lage: 'laddar' } | { lage: 'fel' } | { lage: 'klar'; anteckningar: Anteckning[] }

const KOLUMNER = 'id, tur_id, user_id, text, privat, skapad, andrad'

async function hamta(turId: string): Promise<Anteckning[] | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('anteckningar').select(KOLUMNER).eq('tur_id', turId)
  return error ? null : (data as Anteckning[])
}

/**
 * Turens anteckningar som den inloggade får se. Hämtas igen när någon i turen ändrar en anteckning och när man kommer
 * tillbaka till appen.
 */
export function useAnteckningar(turId: string): { lage: Anteckningslage; laddaOm: () => Promise<void> } {
  const { lage, laddaOm, iBakgrunden } = useHamtad(useCallback(() => hamta(turId), [turId]), `anteckningar:${turId}`)
  const visade = useRef<readonly Anteckning[]>([])
  useEffect(() => {
    visade.current = lage.lage === 'klar' ? lage.data : []
  }, [lage])
  useEffect(() => lyssnaPaTuren('anteckningar', turId, [{ tabell: 'anteckningar', visas: (n) => visade.current.some((a) => a.id === n.id) }], iBakgrunden), [turId, iBakgrunden])

  return { lage: useMemo(() => (lage.lage === 'klar' ? { lage: 'klar', anteckningar: lage.data } : lage), [lage]), laddaOm }
}

/** Sparar en ny anteckning. Ger true när det gick. */
export async function laggTillAnteckning(turId: string, text: string, privat: boolean): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.from('anteckningar').insert({ tur_id: turId, text, privat })
  return !error
}

/** Ändrar en egen anteckning. Ger true när det gick. */
export async function andraAnteckning(id: string, text: string, privat: boolean): Promise<boolean> {
  if (!supabase) return false
  const { error, count } = await supabase.from('anteckningar').update({ text, privat }, { count: 'exact' }).eq('id', id)
  return !error && count === 1
}

/** Tar bort en anteckning. Ger true när det gick. */
export async function taBortAnteckning(id: string): Promise<boolean> {
  if (!supabase) return false
  const { error, count } = await supabase.from('anteckningar').delete({ count: 'exact' }).eq('id', id)
  return !error && count === 1
}
