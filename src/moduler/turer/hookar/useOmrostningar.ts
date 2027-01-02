import { useCallback, useEffect, useRef } from 'react'
import { useHamtad } from '@/hooks/useHamtad'
import { supabase } from '@/lib/supabase'
import { lyssnaPaTuren } from '@/lib/turkanal'
import { sorteraOmrostningar, type NyOmrostning, type Omrostning, type Svar } from '@/moduler/turer/logik/omrostning'

// Två främmande nycklar går mellan tabellerna (valt är den andra), så kopplingen anges med namn.
const KOLUMNER =
  'id, typ, fraga, avslutad, valt, skapad, alternativ:omrostningsalternativ!omrostningsalternativ_samma_omrostning(id, namn, kommentar, avresa, hemkomst, dagar, sortering, svar:omrostningssvar(deltagare_id, svar))'

async function hamta(turId: string): Promise<Omrostning[] | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('omrostningar').select(KOLUMNER).eq('tur_id', turId)
  return error ? null : sorteraOmrostningar(data as unknown as Omrostning[])
}

/** Turens omröstningar med alternativ och svar. Hämtas igen när någon i turen skapar, svarar eller avslutar. */
export function useOmrostningar(turId: string) {
  const { lage, laddaOm, iBakgrunden } = useHamtad(useCallback(() => hamta(turId), [turId]), `omrostningar:${turId}`)
  const visade = useRef<readonly Omrostning[]>([])
  useEffect(() => {
    visade.current = lage.lage === 'klar' ? lage.data : []
  }, [lage])
  useEffect(
    () =>
      lyssnaPaTuren(
        'omrostningar',
        turId,
        [
          { tabell: 'omrostningar', visas: (n) => visade.current.some((o) => o.id === n.id) },
          { tabell: 'omrostningssvar', visas: (n) => visade.current.some((o) => o.alternativ.some((a) => a.id === n.alternativ_id)) },
        ],
        iBakgrunden,
      ),
    [turId, iBakgrunden],
  )
  return { lage, laddaOm }
}

/** Skapar omröstningen med alla alternativ. Bara ägare och redigerare. Ger true när det gick. */
export async function skapaOmrostning(turId: string, ny: NyOmrostning): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.rpc('skapa_omrostning', { t: turId, sort: ny.typ, fragan: ny.fraga, alternativ: ny.alternativ })
  return !error
}

/** Sparar sitt eget svar, även som läsare. Ger false också när omröstningen har avslutats. */
export async function rosta(alternativId: string, svar: Svar): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.rpc('rosta', { a: alternativId, nytt_svar: svar })
  return !error && data === true
}

/** Avslutar med det valda alternativet, eller utan val. Bara ägare och redigerare. Ger true när det gick. */
export async function avslutaOmrostning(id: string, valt: string | null): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.rpc('avsluta_omrostning', { o: id, val: valt })
  return !error && data === true
}

/** Öppnar en avslutad omröstning igen, med svaren kvar. Bara ägare och redigerare. Ger true när det gick. */
export async function oppnaOmrostning(id: string): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.rpc('oppna_omrostning', { o: id })
  return !error && data === true
}

/** Tar bort omröstningen och alla svar. Bara ägare och redigerare. Ger true när det gick. */
export async function taBortOmrostning(id: string): Promise<boolean> {
  if (!supabase) return false
  const { error, count } = await supabase.from('omrostningar').delete({ count: 'exact' }).eq('id', id)
  return !error && count === 1
}
