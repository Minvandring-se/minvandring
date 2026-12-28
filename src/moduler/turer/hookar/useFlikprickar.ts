import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { matdagar, matstatus, paDagar } from '@/moduler/mat'
import { utanBarare } from '@/moduler/packning'
import { etappdagar, etappsumma } from '@/moduler/turer/logik/etapper'
import { flikarAttGora } from '@/moduler/turer/logik/nastaSteg'
import { kanAndra, type Roll } from '@/moduler/turer/logik/roller'
import type { Turdel } from '@/moduler/turer/logik/turdelar'
import { lage as turlage, lokaltDatum } from '@/moduler/turer/logik/turlista'
import { minaKvar } from '@/moduler/turer/logik/uppgifter'
import type { DeltagareRad, Etapp, Tur } from '@/lib/typer'

/** Det som stegen räknas på, hämtat utan realtid och bara med de kolumner som behövs. null när något inte gick att hämta. */
async function hamta(turId: string) {
  if (!supabase) return null
  const [etapper, packrader, maltider, uppgifter] = await Promise.all([
    supabase.from('etapper').select('id, tur_id, dag, fran, till, km, natt, boende, bokad, notering').eq('tur_id', turId),
    supabase.from('packrader').select('namn, gemensam, med, bars_av').eq('tur_id', turId),
    supabase.from('maltider').select('dag, reservdag, maltid').eq('tur_id', turId),
    supabase.from('uppgifter').select('ansvarig, klar').eq('tur_id', turId),
  ])
  if (etapper.error || packrader.error || maltider.error || uppgifter.error) return null
  return {
    etapper: (etapper.data as Omit<Etapp, 'linje' | 'led'>[]).map((e): Etapp => ({ ...e, linje: null, led: null })),
    packrader: packrader.data as { namn: string; gemensam: boolean; med: boolean; bars_av: string | null }[],
    maltider: paDagar(maltider.data as { dag: number | null; reservdag: boolean; maltid: string }[]),
    uppgifter: uppgifter.data as { ansvarig: string | null; klar: boolean }[],
  }
}

/**
 * Flikarna i turen där något behöver göras, för pricken i flikraden. Samma steg som Nästa steg på översikten.
 * Hämtas när turen öppnas och igen när man byter flik (nyckel), så att pricken följer med det man just har gjort.
 * Tom medan det hämtas och om det inte gick.
 */
export function useFlikprickar(tur: Tur, deltagare: readonly DeltagareRad[], minRoll: Roll | null, mittUserId: string, nyckel: string): ReadonlySet<Turdel> {
  const [data, setData] = useState<Awaited<ReturnType<typeof hamta>>>(null)
  useEffect(() => {
    let aktuell = true
    hamta(tur.id).then((d) => {
      if (aktuell) setData(d)
    })
    return () => {
      aktuell = false
    }
  }, [tur.id, nyckel])
  if (!data) return new Set()
  const personer = deltagare.filter((d) => d.typ === 'person')
  const mittId = deltagare.find((d) => d.user_id === mittUserId)?.id ?? null
  const dagar = matdagar(tur.dagar, tur.reservdagar)
  const etapper = etappsumma(etappdagar(tur.dagar, data.etapper))
  return flikarAttGora({
    turId: tur.id,
    avslutad: turlage(tur, lokaltDatum()) === 'tidigare',
    harDatum: !!tur.avresa,
    kanAndra: kanAndra(minRoll),
    personerMedKonto: personer.filter((d) => d.user_id).length,
    personerUtanKonto: personer.filter((d) => !d.user_id).length,
    etapper: { antal: etapper.planerade, obokadeNatter: etapper.obokade.length },
    packrader: data.packrader.length,
    utanBarare: utanBarare(data.packrader).map((r) => r.namn),
    mat: dagar.length > 0 ? matstatus(dagar, data.maltider) : null,
    minaUppgifter: minaKvar(data.uppgifter, mittId),
  })
}
