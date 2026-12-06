import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { medDagnyckel } from '@/moduler/mat'
import { dagvarning, hamnarUtanfor, type Dagar } from '@/moduler/turer/logik/dagandring'
import type { Tur } from '@/lib/typer'

/** Dagarna som turens måltider och etapper ligger på, för varningen när dagarna ändras. Hämtas när formuläret öppnas. */
export function useDagarIPlanen(turId: string, aktiv: boolean) {
  const [dagar, setDagar] = useState<{ maltider: { dag: number }[]; etapper: { dag: number }[] } | null>(null)
  useEffect(() => {
    if (!aktiv || !supabase) return
    let aktuell = true
    Promise.all([
      supabase.from('maltider').select('dag, reservdag').eq('tur_id', turId),
      supabase.from('etapper').select('dag').eq('tur_id', turId),
    ]).then(([maltider, etapper]) => {
      // Går det inte att hämta visas ingen varning. Inget försvinner ändå ur databasen när turen sparas.
      if (!aktuell || maltider.error || etapper.error) return
      setDagar({
        maltider: (maltider.data as { dag: number; reservdag: boolean }[]).map(medDagnyckel),
        etapper: etapper.data as { dag: number }[],
      })
    })
    return () => {
      aktuell = false
    }
  }, [turId, aktiv])
  return aktiv ? dagar : null
}

/** Varningen när måltider eller etapper hamnar på dagar som inte längre finns. Hämtar planen bara när aktiv. */
export function useDagvarning(tur: Tur, aktiv: boolean, efter: Dagar) {
  const plan = useDagarIPlanen(tur.id, aktiv)
  return plan ? dagvarning(hamnarUtanfor(tur, efter, plan.maltider, plan.etapper)) : null
}
