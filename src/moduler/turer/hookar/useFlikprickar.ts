import { useEffect, useState } from 'react'
import { dagarFran } from '@/lib/datum'
import { supabase } from '@/lib/supabase'
import { matdagar, matstatus, paDagar } from '@/moduler/mat'
import { packat, statusKarta, utanBarare } from '@/moduler/packning'
import { etappdagar, etappsumma } from '@/moduler/turer/logik/etapper'
import { arPackvecka, flikarAttGora } from '@/moduler/turer/logik/nastaSteg'
import { kanAndra, type Roll } from '@/moduler/turer/logik/roller'
import type { Turdel } from '@/moduler/turer/logik/turdelar'
import { lage as turlage, lokaltDatum } from '@/moduler/turer/logik/turlista'
import { minaKvar } from '@/moduler/turer/logik/uppgifter'
import type { DeltagareRad, Etapp, Tur } from '@/lib/typer'

/** Det som stegen räknas på, hämtat utan realtid och bara med de kolumner som behövs. null när något inte gick att hämta. */
async function hamta(turId: string, mittId: string | null, packvecka: boolean) {
  if (!supabase) return null
  const [etapper, packrader, maltider, atare, uppgifter, packning] = await Promise.all([
    supabase.from('etapper').select('id, tur_id, dag, fran, till, km, natt, boende, bokad, notering').eq('tur_id', turId),
    supabase.from('packrader').select('id, namn, gemensam, med, alla, bars_av').eq('tur_id', turId),
    supabase.from('maltider').select('id, dag, reservdag, maltid').eq('tur_id', turId),
    supabase.from('maltid_atare').select('maltid_id, deltagare_id').eq('tur_id', turId),
    supabase.from('uppgifter').select('ansvarig, klar').eq('tur_id', turId),
    packvecka && mittId ? hamtaBockar(turId, mittId) : null,
  ])
  if (etapper.error || packrader.error || maltider.error || atare.error || uppgifter.error) return null
  return {
    etapper: (etapper.data as Omit<Etapp, 'linje' | 'led'>[]).map((e): Etapp => ({ ...e, linje: null, led: null })),
    packrader: packrader.data as { id: string; namn: string; gemensam: boolean; med: boolean; alla: boolean; bars_av: string | null }[],
    maltider: paDagar(maltider.data as { id: string; dag: number | null; reservdag: boolean; maltid: string }[]),
    atare: atare.data as { maltid_id: string; deltagare_id: string }[],
    uppgifter: uppgifter.data as { ansvarig: string | null; klar: boolean }[],
    packning,
  }
}

/** Ens egna bockar i packlistan och i Alltid med, bara i packveckan. Går de inte att hämta räknas inte packningen. */
async function hamtaBockar(turId: string, mittId: string) {
  const [status, saker, packade] = await Promise.all([
    supabase!.from('packstatus').select('packrad_id, deltagare_id, packad, behovs_inte').eq('tur_id', turId).eq('deltagare_id', mittId),
    supabase!.from('alltid_med').select('id'),
    supabase!.from('alltid_med_packad').select('sak_id').eq('deltagare_id', mittId),
  ])
  if (status.error || saker.error || packade.error) return null
  return {
    status: statusKarta(status.data as { packrad_id: string; deltagare_id: string; packad: boolean; behovs_inte: boolean }[]),
    egna: { packat: packade.data.length, totalt: saker.data.length },
  }
}

/**
 * Flikarna i turen där något behöver göras, för pricken i flikraden. Samma steg som Nästa steg på översikten.
 * Hämtas när turen öppnas och igen när man byter flik (nyckel), så att pricken följer med det man just har gjort.
 * Tom medan det hämtas och om det inte gick.
 */
export function useFlikprickar(tur: Tur, deltagare: readonly DeltagareRad[], minRoll: Roll | null, mittUserId: string, nyckel: string): ReadonlySet<Turdel> {
  const [data, setData] = useState<Awaited<ReturnType<typeof hamta>>>(null)
  const mittId = deltagare.find((d) => d.user_id === mittUserId)?.id ?? null
  const idag = lokaltDatum()
  const packvecka = arPackvecka(tur.avresa, idag)
  useEffect(() => {
    let aktuell = true
    hamta(tur.id, mittId, packvecka).then((d) => {
      if (aktuell) setData(d)
    })
    return () => {
      aktuell = false
    }
  }, [tur.id, nyckel, mittId, packvecka])
  if (!data) return new Set()
  const personer = deltagare.filter((d) => d.typ === 'person')
  const lista = data.packning && mittId ? packat(data.packrader, data.packning.status, { id: mittId, typ: 'person' }) : null
  const dagar = matdagar(tur.dagar, tur.reservdagar)
  const etapper = etappsumma(etappdagar(tur.dagar, data.etapper))
  return flikarAttGora({
    turId: tur.id,
    avslutad: turlage(tur, idag) === 'tidigare',
    harDatum: !!tur.avresa,
    kanAndra: kanAndra(minRoll),
    personerMedKonto: personer.filter((d) => d.user_id).length,
    personerUtanKonto: personer.filter((d) => !d.user_id).length,
    etapper: { antal: etapper.planerade, obokadeNatter: etapper.obokade.length },
    packrader: data.packrader.length,
    utanBarare: utanBarare(data.packrader).map((r) => r.namn),
    mat: dagar.length > 0 ? matstatus(dagar, data.maltider, { atare: data.atare, personer: personer.map((d) => d.id) }) : null,
    minaUppgifter: minaKvar(data.uppgifter, mittId),
    dagarKvar: tur.avresa ? dagarFran(idag, tur.avresa) : null,
    packning: lista && data.packning ? { packat: lista.packat + data.packning.egna.packat, totalt: lista.totalt + data.packning.egna.totalt } : null,
  })
}
