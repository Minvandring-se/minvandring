import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { AlltidMedSak } from '@/moduler/packning/logik/alltidMed'

type Lage<T> = { lage: 'laddar' } | { lage: 'fel' } | { lage: 'klar'; data: T }

async function hamtaSaker(): Promise<Lage<AlltidMedSak[]>> {
  if (!supabase) return { lage: 'fel' }
  const { data, error } = await supabase.from('alltid_med').select('id, namn, typ, vikt_g').order('skapad')
  return error ? { lage: 'fel' } : { lage: 'klar', data: data as AlltidMedSak[] }
}

/** Ens egna saker i Alltid med. Bara ägaren når dem (RLS). */
export function useAlltidMed(): { lage: Lage<AlltidMedSak[]>; laddaOm: () => Promise<void> } {
  const [lage, setLage] = useState<Lage<AlltidMedSak[]>>({ lage: 'laddar' })
  const laddaOm = useCallback(async () => setLage(await hamtaSaker()), [])
  useEffect(() => {
    let aktuell = true
    hamtaSaker().then((nytt) => {
      if (aktuell) setLage(nytt)
    })
    return () => {
      aktuell = false
    }
  }, [])
  return { lage, laddaOm }
}

/** Sparar en ny sak eller ändrar en befintlig. */
export async function sparaAlltidMed(sak: Omit<AlltidMedSak, 'id'> & { id?: string }): Promise<boolean> {
  if (!supabase) return false
  const { id, ...varden } = sak
  const { error } = id ? await supabase.from('alltid_med').update(varden).eq('id', id) : await supabase.from('alltid_med').insert(varden)
  return !error
}

export async function taBortAlltidMed(id: string): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.from('alltid_med').delete().eq('id', id)
  return !error
}

export interface AlltidMedITur {
  /** Summan av andras (och ens egen) privata vikt per deltagare, i gram. */
  summor: Map<string, number>
  /** Ens egna saker som är packade i turen. */
  packade: Set<string>
  /** När hämtningen började (performance.now()), så att en nyare bock inte skrivs över av den. */
  hamtad: number
}

async function hamtaITur(turId: string, mittId: string | null): Promise<Lage<AlltidMedITur>> {
  if (!supabase) return { lage: 'fel' }
  const hamtad = performance.now()
  const [summor, bockar] = await Promise.all([
    supabase.rpc('privat_vikt_i_tur', { tur: turId }),
    mittId ? supabase.from('alltid_med_packad').select('sak_id').eq('deltagare_id', mittId) : Promise.resolve({ data: [], error: null }),
  ])
  if (summor.error || bockar.error) return { lage: 'fel' }
  return {
    lage: 'klar',
    data: {
      summor: new Map((summor.data as { deltagare_id: string; vikt_g: number | string }[]).map((r) => [r.deltagare_id, Number(r.vikt_g)])),
      packade: new Set((bockar.data as { sak_id: string }[]).map((r) => r.sak_id)),
      hamtad,
    },
  }
}

/** Den privata vikten per deltagare i turen och ens egna bockar för Alltid med. */
export function useAlltidMedITur(turId: string, mittId: string | null): { lage: Lage<AlltidMedITur>; laddaOm: () => Promise<void> } {
  const [lage, setLage] = useState<Lage<AlltidMedITur>>({ lage: 'laddar' })
  const laddaOm = useCallback(async () => setLage(await hamtaITur(turId, mittId)), [turId, mittId])
  useEffect(() => {
    let aktuell = true
    hamtaITur(turId, mittId).then((nytt) => {
      if (aktuell) setLage(nytt)
    })
    return () => {
      aktuell = false
    }
  }, [turId, mittId])
  return { lage, laddaOm }
}

/** Bockar av eller tar bort bocken för en egen sak i turen. */
export async function packaAlltidMed(sakId: string, deltagareId: string, packad: boolean): Promise<boolean> {
  if (!supabase) return false
  const { error } = packad
    ? await supabase.from('alltid_med_packad').upsert({ sak_id: sakId, deltagare_id: deltagareId }, { ignoreDuplicates: true })
    : await supabase.from('alltid_med_packad').delete().eq('sak_id', sakId).eq('deltagare_id', deltagareId)
  return !error
}
