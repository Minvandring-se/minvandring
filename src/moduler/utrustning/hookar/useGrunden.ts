import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { grundlage } from '@/moduler/utrustning/logik/grunden'

/** Grunden i ens förråd. null medan den hämtas, 'fel' om det inte gick. RLS gör att bara ens egna saker räknas. */
export function useGrunden(anvandarId: string): ReturnType<typeof grundlage> | null | 'fel' {
  const [grunden, setGrunden] = useState<ReturnType<typeof grundlage> | null | 'fel'>(null)
  useEffect(() => {
    if (!supabase || !anvandarId) return
    let aktuell = true
    supabase
      .from('forradssaker')
      .select('underkategori')
      .then(({ data, error }) => {
        if (aktuell) setGrunden(error ? 'fel' : grundlage((data as { underkategori: string | null }[] | null) ?? []))
      })
    return () => {
      aktuell = false
    }
  }, [anvandarId])
  return grunden
}
