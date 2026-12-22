import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Forradssak } from '@/lib/typer'
import { andradForTurer, tolkaKopplingar, turerAttUppdatera, type HamtadKoppling, type Koppling, type SakITur, type TurAttUppdatera } from '@/moduler/packning/logik/sakensTurer'

const SAK_I_TUR = 'sak_id, deltagare(id, roll), packrader(namn, vikt_g, storlek, alla, turer(id, namn, avresa, hemkomst, dagar), packstatus(deltagare_id, namn, vikt_g))'

/**
 * Sparar vilka saker nya rader kommer från. Går det inte ligger raderna ändå i turen, precis som för rader utan koppling,
 * så felet stoppar inget.
 */
export async function sparaKopplingar(kopplingar: readonly Koppling[]): Promise<void> {
  if (kopplingar.length > 0) await supabase?.from('packrad_sak').upsert([...kopplingar], { onConflict: 'packrad_id,user_id' })
}

/** Sätter eller tar bort min koppling på en rad, efter att raden har bytt sak. */
export async function sattKoppling(rad: { id: string; tur_id: string }, sakId: string | null): Promise<void> {
  if (sakId) return sparaKopplingar([{ packrad_id: rad.id, tur_id: rad.tur_id, sak_id: sakId }])
  await supabase?.from('packrad_sak').delete().eq('packrad_id', rad.id)
}

/** Min sak på raden nu, så att ett byte går att ångra. */
export async function hamtaKoppling(radId: string): Promise<string | null> {
  const svar = await supabase?.from('packrad_sak').select('sak_id').eq('packrad_id', radId).maybeSingle()
  return (svar?.data as { sak_id: string } | null | undefined)?.sak_id ?? null
}

async function hamtaTurerFor(sakId?: string): Promise<SakITur[]> {
  if (!supabase) return []
  const fraga = supabase.from('packrad_sak').select(SAK_I_TUR)
  const { data } = await (sakId ? fraga.eq('sak_id', sakId) : fraga)
  return tolkaKopplingar((data as unknown as HamtadKoppling[] | null) ?? [])
}

/** Turerna som sakerna i förrådet ligger i. Går de inte att hämta är listan tom, och då säger förrådet inget om turerna. */
export function useSakernasTurer(omgang: number): SakITur[] {
  const [turer, setTurer] = useState<SakITur[]>([])
  useEffect(() => {
    let aktuell = true
    void hamtaTurerFor().then((t) => aktuell && setTurer(t))
    return () => {
      aktuell = false
    }
  }, [omgang])
  return turer
}

export interface Turfraga {
  sak: Pick<Forradssak, 'id' | 'namn'>
  turer: TurAttUppdatera[]
}

/** Frågan om mina turer efter att en sak har ändrats. null när inget som turerna kopierar ändrades eller inget skiljer. */
export async function hamtaTurfraga(fore: Pick<Forradssak, 'id' | 'namn' | 'vikt_g' | 'storlek'>): Promise<Turfraga | null> {
  const svar = await supabase?.from('forradssaker').select('id, namn, vikt_g, storlek').eq('id', fore.id).maybeSingle()
  const sak = svar?.data as Pick<Forradssak, 'id' | 'namn' | 'vikt_g' | 'storlek'> | null | undefined
  if (!sak || !andradForTurer(fore, sak)) return null
  const turer = turerAttUppdatera(sak, await hamtaTurerFor(sak.id))
  return turer.length > 0 ? { sak, turer } : null
}

/** Ger raderna i turerna sakens namn, vikt och storlek. Databasen ändrar aldrig en tur som är slut. */
export async function uppdateraTurer(sakId: string, turer: readonly string[]): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.rpc('uppdatera_turer_fran_sak', { sak: sakId, i_turer: [...turer] })
  return !error && (data as number) > 0
}
