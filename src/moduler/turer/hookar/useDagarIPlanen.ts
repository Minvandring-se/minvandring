import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { paDagar } from '@/moduler/mat'
import { dagvarning, hamnarUtanfor, type Dagar } from '@/moduler/turer/logik/dagandring'
import type { Tur } from '@/lib/typer'

/** Dagarna som turens måltider och etapper ligger på, för varningen när dagarna ändras. Hämtas när formuläret öppnas. */
export function useDagarIPlanen(turId: string, aktiv: boolean) {
  const [dagar, setDagar] = useState<{ maltider: { dag: number }[]; etapper: { dag: number }[] } | null>(null)
  useEffect(() => {
    if (!aktiv || !supabase) return
    let aktuell = true
    Promise.all([
      supabase.from('maltider').select('dag, reservdag, maltid').eq('tur_id', turId),
      supabase.from('etapper').select('dag').eq('tur_id', turId),
    ]).then(([maltider, etapper]) => {
      // Går det inte att hämta visas ingen varning. Inget försvinner ändå ur databasen när turen sparas.
      if (!aktuell || maltider.error || etapper.error) return
      setDagar({
        // Hela turen hör inte till någon dag och kan inte hamna utanför turen.
        maltider: paDagar(maltider.data as { dag: number | null; reservdag: boolean; maltid: string }[]),
        etapper: etapper.data as { dag: number }[],
      })
    })
    return () => {
      aktuell = false
    }
  }, [turId, aktiv])
  return aktiv ? dagar : null
}

/** Varningen när måltider eller etapper hamnar på dagar som inte längre finns. Hämtar planen bara när aktiv. etapperFlyttas: etapperna följer med till sina nya dagar. */
export function useDagvarning(tur: Tur, aktiv: boolean, efter: Dagar, etapperFlyttas = false) {
  const plan = useDagarIPlanen(tur.id, aktiv)
  return plan ? dagvarning(hamnarUtanfor(tur, efter, plan.maltider, etapperFlyttas ? [] : plan.etapper)) : null
}
