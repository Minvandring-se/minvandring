import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Forradssak } from '@/lib/typer'
import { andradForTurer, tolkaKopplingar, turerAttUppdatera, type HamtadKoppling, type Koppling, type SakITur, type TurAttUppdatera, type Turuppgift, type Uppdaterad } from '@/moduler/packning/logik/sakensTurer'

const SAK_I_TUR = 'sak_id, kopierad, deltagare(id, roll), packrader(namn, vikt_g, storlek, antal, typ, kategori, underkategori, alla, turer(id, namn, avresa, hemkomst, dagar), packstatus(deltagare_id, namn, vikt_g))'

/**
 * Sparar vilka saker nya rader kommer från. Går det inte ligger raderna ändå i turen, precis som för rader utan koppling,
 * så felet stoppar inget, men svaret säger om det gick. Rader ur en sparad lista (med kopierad) följer förrådet, men aldrig en vikt eller storlek man
 * har ändrat själv, som när databasen kopierar listan.
 */
export async function sparaKopplingar(kopplingar: readonly Koppling[]): Promise<boolean> {
  if (!supabase || kopplingar.length === 0) return true
  const { error } = await supabase.from('packrad_sak').upsert([...kopplingar], { onConflict: 'packrad_id,user_id' })
  const urLista = kopplingar.filter((k) => k.kopierad).map((k) => k.packrad_id)
  if (!error && urLista.length > 0) await supabase.rpc('folj_forradet', { rader: urLista })
  return !error
}

/** Mina saker som fick förrådets uppgifter när raderna kopierades, tills man stänger raden om det. Hämtas om med omgang. */
export function useUppdaterade(turId: string, omgang: number): Uppdaterad[] {
  const [uppdaterade, setUppdaterade] = useState<Uppdaterad[]>([])
  useEffect(() => {
    let aktuell = true
    void supabase
      ?.from('packrad_sak')
      .select('packrad_id, uppdaterad')
      .eq('tur_id', turId)
      .not('uppdaterad', 'is', null)
      .then(({ data }) => {
        if (!aktuell || !data) return
        const rader = data as { packrad_id: string; uppdaterad: Omit<Uppdaterad, 'id'> }[]
        setUppdaterade(rader.map((r) => ({ id: r.packrad_id, ...r.uppdaterad })).sort((a, b) => a.efter.namn.localeCompare(b.efter.namn, 'sv')))
      })
    return () => {
      aktuell = false
    }
  }, [turId, omgang])
  return uppdaterade
}

/** Stänger raden om det som uppdaterades, på alla ens enheter. Går det inte visas den igen nästa gång. */
export async function glomUppdaterade(packrader: readonly string[]): Promise<void> {
  await supabase?.from('packrad_sak').update({ uppdaterad: null }).in('packrad_id', [...packrader])
}

/** Sätter eller tar bort min koppling på en rad, efter att raden har bytt sak. */
export async function sattKoppling(rad: { id: string; tur_id: string }, sakId: string | null): Promise<void> {
  if (sakId) await sparaKopplingar([{ packrad_id: rad.id, tur_id: rad.tur_id, sak_id: sakId }])
  else await supabase?.from('packrad_sak').delete().eq('packrad_id', rad.id)
}

/** Min sak på raden nu, så att ett byte går att ångra. */
export async function hamtaKoppling(radId: string): Promise<string | null> {
  const svar = await supabase?.from('packrad_sak').select('sak_id').eq('packrad_id', radId).maybeSingle()
  return (svar?.data as { sak_id: string } | null | undefined)?.sak_id ?? null
}

/** Min sak på raden som är öppen, eller null medan den hämtas och när raden inte kommer från mitt förråd. */
export function useKoppling(radId: string | null): string | null {
  const [koppling, setKoppling] = useState<{ radId: string; sakId: string | null } | null>(null)
  useEffect(() => {
    if (!radId) return
    let aktuell = true
    void hamtaKoppling(radId).then((sakId) => aktuell && setKoppling({ radId, sakId }))
    return () => {
      aktuell = false
    }
  }, [radId])
  return koppling && koppling.radId === radId ? koppling.sakId : null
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
export async function hamtaTurfraga(fore: Turuppgift): Promise<Turfraga | null> {
  const svar = await supabase?.from('forradssaker').select('id, namn, vikt_g, storlek, antal, typ, kategori, underkategori').eq('id', fore.id).maybeSingle()
  const sak = svar?.data as Turuppgift | null | undefined
  if (!sak || !andradForTurer(fore, sak)) return null
  const turer = turerAttUppdatera(sak, await hamtaTurerFor(sak.id))
  return turer.length > 0 ? { sak, turer } : null
}

/** Ger raderna i turerna sakens uppgifter, men inte ett antal eller en sort man har valt själv i turen. Databasen ändrar aldrig en tur som är slut. */
export async function uppdateraTurer(sakId: string, turer: readonly string[]): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.rpc('uppdatera_turer_fran_sak', { sak: sakId, i_turer: [...turer] })
  return !error && (data as number) > 0
}
