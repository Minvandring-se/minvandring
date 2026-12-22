import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import { useProvaIgen } from '@/hooks/useUppkopplad'
import { supabase } from '@/lib/supabase'
import { laggTillVantande, lasTur, lasVantande, sparaDel, taBortVantande, telefonen } from '@/lib/utanNat'
import { antalAndringar, bocksvar, medBockar, skapaBockko, type Bock, type Bockar, type Bockminne, type Svar } from '@/moduler/packning/logik/bockar'

/** Så länge väntar en bock på svar innan den räknas som utan nät. */
const SVAR_MS = 15_000

/** Skickar en bock till databasen. */
async function spara({ typ, id, turId, deltagareId, varde }: Bock): Promise<Svar> {
  if (!supabase || !navigator.onLine) return 'natfel'
  const avbryt = new AbortController()
  const timer = window.setTimeout(() => avbryt.abort(), SVAR_MS)
  const fraga =
    typ === 'rad'
      ? // Skapar raden i packstatus om den inte finns.
        supabase.from('packstatus').upsert({ packrad_id: id, deltagare_id: deltagareId, tur_id: turId, packad: varde }, { onConflict: 'packrad_id,deltagare_id' })
      : varde
        ? supabase.from('alltid_med_packad').upsert({ sak_id: id, deltagare_id: deltagareId }, { ignoreDuplicates: true })
        : supabase.from('alltid_med_packad').delete().eq('sak_id', id).eq('deltagare_id', deltagareId)
  try {
    return bocksvar(await fraga.abortSignal(avbryt.signal))
  } finally {
    window.clearTimeout(timer)
  }
}

/** Bockarna som väntar ligger på telefonen tills databasen har svarat. */
function minneFor(anvandarId: string): Bockminne {
  return {
    las: () => lasVantande(telefonen(), anvandarId),
    laggTill: (bock) => laggTillVantande(telefonen(), anvandarId, bock),
    klar: (bock, sparad) => {
      const l = telefonen()
      taBortVantande(l, anvandarId, bock)
      const lista = sparad && bock.typ === 'rad' ? lasTur(l, anvandarId, bock.turId)?.lista : undefined
      if (!lista) return
      // Försvinner nätet innan listan har hämtats igen ska den sparade kopian ändå ha bocken.
      const bocken: Bockar = new Map([[bock.nyckel, { varde: bock.varde, sparad: null }]])
      sparaDel(l, anvandarId, bock.turId, { lista: { ...lista, status: medBockar(lista.status, bocken, 0, bock.turId, lista.rader, bock.deltagareId) } })
    },
  }
}

// En kö för hela appen, så att bockarna skickas även när man har lämnat turen.
let ko: { anvandarId: string; bockko: ReturnType<typeof skapaBockko> } | null = null
const lyssnare = new Set<() => void>()
const andrat = () => lyssnare.forEach((l) => l())

function lyssna(l: () => void) {
  lyssnare.add(l)
  return () => void lyssnare.delete(l)
}

function bockkoFor(anvandarId: string) {
  if (ko?.anvandarId !== anvandarId) {
    ko?.bockko.stoppa()
    ko = { anvandarId, bockko: skapaBockko(spara, minneFor(anvandarId), andrat) }
  }
  return ko.bockko
}

/** I appens ram: skickar bockarna som väntar när appen öppnas och när nätet är tillbaka, oavsett sida. */
export function useBockarIBakgrunden(anvandarId: string) {
  const vantar = useSyncExternalStore(lyssna, () => bockkoFor(anvandarId).lage().vantar.length > 0)
  useEffect(() => {
    void bockkoFor(anvandarId).provaIgen()
    return () => {
      // Man loggade ut, eller bytte konto.
      ko?.bockko.stoppa()
      ko = null
    }
  }, [anvandarId])
  useProvaIgen(vantar, () => void bockkoFor(anvandarId).provaIgen())
}

/** Hur många ändringar som väntar på nät, i alla turer. */
export function useVantandeBockar(anvandarId: string): number {
  return useSyncExternalStore(lyssna, () => antalAndringar(bockkoFor(anvandarId).lage().vantar))
}

/** Bockarna man nyss tryckt på i turen, de som väntar på nät och de som databasen sa nej till. */
export function useBockar(anvandarId: string, turId: string): { bockar: Bockar; bocka: (bock: Bock) => void; vantar: Bock[]; fel: Bock[]; stangFel: () => void } {
  const lage = useSyncExternalStore(lyssna, () => bockkoFor(anvandarId).lage())
  const bocka = useCallback((bock: Bock) => bockkoFor(anvandarId).bocka(bock), [anvandarId])
  const stangFel = useCallback(() => bockkoFor(anvandarId).stangFel(), [anvandarId])
  return useMemo(
    () => ({ bockar: lage.bockar, bocka, stangFel, vantar: lage.vantar.filter((b) => b.turId === turId), fel: lage.fel.filter((b) => b.turId === turId) }),
    [lage, bocka, stangFel, turId],
  )
}
