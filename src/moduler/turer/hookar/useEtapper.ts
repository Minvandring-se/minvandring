import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useHamtad } from '@/hooks/useHamtad'
import { lyssnaPaTuren } from '@/lib/turkanal'
import type { Etappvarden } from '@/moduler/turer/logik/etapper'
import type { Bytesrad } from '@/moduler/turer/logik/bytstuga'
import { supabase } from '@/lib/supabase'
import type { Etapp, Tur } from '@/lib/typer'

export type Etapplage = { lage: 'laddar' } | { lage: 'fel' } | { lage: 'klar'; etapper: Etapp[] }

const KOLUMNER = 'id, tur_id, dag, fran, till, km, natt, boende, bokad, notering, linje, led'

/** Turens etapper som de är just nu. null när det inte gick. */
export async function hamtaEtapper(turId: string): Promise<Etapp[] | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('etapper').select(KOLUMNER).eq('tur_id', turId).order('dag')
  return error ? null : (data as Etapp[])
}

/**
 * Turens etapper. Hämtas igen när någon i turen ändrar eller tömmer en dag och när man kommer tillbaka till appen.
 * laddaOm hämtar igen efter en egen ändring.
 */
export function useEtapper(turId: string): { lage: Etapplage; laddaOm: () => Promise<void> } {
  const { lage, laddaOm, iBakgrunden } = useHamtad(useCallback(() => hamtaEtapper(turId), [turId]))
  const visade = useRef<readonly Etapp[]>([])
  useEffect(() => {
    visade.current = lage.lage === 'klar' ? lage.data : []
  }, [lage])
  useEffect(() => lyssnaPaTuren('etapper', turId, [{ tabell: 'etapper', visas: (n) => visade.current.some((e) => e.id === n.id) }], iBakgrunden), [turId, iBakgrunden])

  return { lage: useMemo(() => (lage.lage === 'klar' ? { lage: 'klar', etapper: lage.data } : lage), [lage]), laddaOm }
}

/**
 * Sparar dagens etapp, ny eller ändrad. Bara fälten i varden sparas (etappandring), så att det någon annan har ändrat på
 * samma dag står kvar. Ger true när det gick.
 */
export async function sparaEtapp(turId: string, dag: number, varden: Partial<Etappvarden>): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.from('etapper').upsert({ tur_id: turId, dag, ...varden }, { onConflict: 'tur_id,dag' })
  return !error
}

/**
 * Sparar dagens linje på kartan, eller tar bort den med null. Med km sätts också etappens kilometer. Rör inga andra
 * fält, så en ny dag får bara linjen.
 */
export async function sparaLinje(turId: string, dag: number, linje: [number, number][] | null, km?: number): Promise<boolean> {
  if (!supabase) return false
  const rad: { tur_id: string; dag: number; linje: [number, number][] | null; km?: number } = { tur_id: turId, dag, linje }
  if (km !== undefined) rad.km = km
  const { error } = await supabase.from('etapper').upsert(rad, { onConflict: 'tur_id,dag' })
  return !error
}

/** Sparar flera dagar på en gång: ett förslag efter en led, ett byte av stuga eller när turen vänds. Alla sparas eller ingen. */
export async function sparaEtapper(turId: string, rader: readonly Bytesrad[]): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.from('etapper').upsert(
    rader.map((r) => ({ tur_id: turId, ...r })),
    { onConflict: 'tur_id,dag' },
  )
  return !error
}

/** Ändrar turens antal dagar, och hemkomsten när den följer med. Ger turen när det gick. */
export async function sparaTurdagar(turId: string, andringar: { dagar: number; hemkomst?: string }): Promise<Tur | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('turer').update(andringar).eq('id', turId).select().single()
  return error ? null : (data as Tur)
}

/** Ändrar turens startpunkt och destination, när turen vänds. Ger turen när det gick. */
export async function sparaTurplatser(turId: string, andringar: Partial<Pick<Tur, 'startpunkt' | 'destination'>>): Promise<Tur | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('turer').update(andringar).eq('id', turId).select().single()
  return error ? null : (data as Tur)
}

/** Tar bort en dags etapp. Ger true när det gick. */
export async function taBortEtapp(id: string): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.from('etapper').delete().eq('id', id)
  return !error
}
