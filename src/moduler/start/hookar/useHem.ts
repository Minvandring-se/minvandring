import { useEffect, useState } from 'react'
import { type TurMedDeltagare, delaUppTurer, lokaltDatum } from '@/moduler/turer'
import { supabase } from '@/lib/supabase'

/** En tur på Hem: som i Mina turer. */
export type HemTur = TurMedDeltagare

export interface Hem {
  /** null medan turerna hämtas, 'fel' om det inte gick. */
  turer: HemTur[] | null | 'fel'
  /** Nästa (eller pågående) tur. null när ingen finns. */
  nasta: HemTur | null
  /** Turen som tog slut senast. null när ingen finns. */
  senast: HemTur | null
}

/** Turerna för sidan Hem, med den nästa och den senaste. */
export function useHem(anvandarId: string): Hem {
  const [turer, setTurer] = useState<HemTur[] | null | 'fel'>(null)

  useEffect(() => {
    if (!supabase || !anvandarId) return
    let aktuell = true
    supabase
      .from('turer')
      .select('id, namn, destination, startpunkt, avresa, hemkomst, dagar, reservdagar, skapad, deltagare(namn, typ, sortering, user_id)')
      .order('sortering', { referencedTable: 'deltagare' })
      .then(({ data, error }) => {
        if (aktuell) setTurer(error ? 'fel' : ((data as HemTur[] | null) ?? []))
      })
    return () => {
      aktuell = false
    }
  }, [anvandarId])

  const { nasta, tidigare } = delaUppTurer(Array.isArray(turer) ? turer : [], lokaltDatum())
  return { turer, nasta, senast: tidigare[0] ?? null }
}
