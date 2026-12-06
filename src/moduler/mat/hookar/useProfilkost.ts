import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Kostbehov } from '@/lib/typer'

/** Kostbehoven på ens profil, som följer med in i varje tur. Bara man själv når raden. */
export type Profilkost = Pick<Kostbehov, 'vegetarisk' | 'vegansk' | 'utan' | 'samtycke_tid'>
export type Kostval = Pick<Kostbehov, 'vegetarisk' | 'vegansk' | 'utan'>

type Lage = { lage: 'laddar' } | { lage: 'fel' } | { lage: 'klar'; profil: Profilkost | null; dold: boolean }

async function hamtaProfilkost(anvandarId: string, deltagareId: string | null): Promise<Lage> {
  if (!supabase || !anvandarId) return { lage: 'fel' }
  const [profil, dold] = await Promise.all([
    supabase.from('profilkostbehov').select('vegetarisk, vegansk, utan, samtycke_tid').eq('user_id', anvandarId).maybeSingle(),
    deltagareId ? supabase.from('profilkost_dold').select('deltagare_id').eq('deltagare_id', deltagareId) : Promise.resolve({ data: [], error: null }),
  ])
  if (profil.error || dold.error) return { lage: 'fel' }
  return { lage: 'klar', profil: (profil.data as Profilkost | null) ?? null, dold: (dold.data ?? []).length > 0 }
}

/**
 * Ens kostbehov på profilen, och om de är dolda i turen när deltagareId är ens deltagare i en tur. Ingen rad betyder
 * att man inte har fyllt i något på profilen.
 */
export function useProfilkost(anvandarId: string, deltagareId: string | null = null): { lage: Lage; laddaOm: () => Promise<void> } {
  const [lage, setLage] = useState<Lage>({ lage: 'laddar' })

  const laddaOm = useCallback(async () => {
    setLage(await hamtaProfilkost(anvandarId, deltagareId))
  }, [anvandarId, deltagareId])

  useEffect(() => {
    if (!anvandarId) return
    let aktuell = true
    hamtaProfilkost(anvandarId, deltagareId).then((nytt) => {
      if (aktuell) setLage(nytt)
    })
    return () => {
      aktuell = false
    }
  }, [anvandarId, deltagareId])

  return { lage, laddaOm }
}

/** Sparar kostbehoven på profilen. Anropas bara när kryssrutan för samtycke är ikryssad. Databasen sätter tiden. */
export async function sparaProfilkost(anvandarId: string, val: Kostval): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.from('profilkostbehov').upsert({ user_id: anvandarId, ...val })
  return !error
}

/** Tar bort kostbehoven på profilen, och därmed samtycket. */
export async function taBortProfilkost(anvandarId: string): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.from('profilkostbehov').delete().eq('user_id', anvandarId)
  return !error
}

/** Döljer eller visar profilens kostbehov i en tur, för ens egen deltagare. */
export async function doljProfilkost(deltagareId: string, dolj: boolean): Promise<boolean> {
  if (!supabase) return false
  const { error } = dolj
    ? await supabase.from('profilkost_dold').upsert({ deltagare_id: deltagareId }, { ignoreDuplicates: true })
    : await supabase.from('profilkost_dold').delete().eq('deltagare_id', deltagareId)
  return !error
}
