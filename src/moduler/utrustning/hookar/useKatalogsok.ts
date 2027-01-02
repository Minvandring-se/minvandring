import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Produkt } from '@/lib/typer'
import { gArAttSoka, sokfilter } from '@/moduler/utrustning/logik/katalogsokning'
import { hamtaNarmaste, PRODUKTKOLUMNER } from '@/moduler/utrustning/hookar/hamtaNarmaste'
import { grupperaModeller, sorteraTraffar, type Modell } from '@/moduler/utrustning/logik/produktsok'

/** Flest produkter som hämtas, så många som databasen lämnar åt gången. Då finns alla märken med bland träffarna. */
const MAX_PRODUKTER = 1000
/** Väntan efter senaste tangenttryckningen innan sökningen skickas. */
const FORDROJNING_MS = 250

/** Modellerna som matchar, eller att de inte gick att hämta. narmast: inget matchade, och det här ligger närmast. */
export type Katalogsvar = { modeller: Modell[]; avkortad: boolean; narmast: boolean } | { fel: true }

/**
 * Söker i produktkatalogen på text, kategori, underkategori och märke. Det går att söka (sokbar) när en kategori är vald
 * eller när texten är lång nog (harText). svar är null medan produkterna hämtas, och gäller alltid det som är valt nu.
 */
export function useKatalogsok({ text, kategori, underkategori = '', marke = '' }: { text: string; kategori: string; underkategori?: string; marke?: string }): {
  sokbar: boolean
  harText: boolean
  svar: Katalogsvar | null
  forsokIgen: () => void
} {
  const [omgang, setOmgang] = useState(0)
  const [senaste, setSenaste] = useState<{ nyckel: string; svar: Katalogsvar } | null>(null)
  const harText = gArAttSoka(text)
  const sokbar = harText || kategori !== ''
  const nyckel = `${kategori}|${underkategori}|${marke}|${text}|${omgang}`

  useEffect(() => {
    if (!supabase || !sokbar) return
    const klient = supabase
    let avbruten = false
    const timer = window.setTimeout(async () => {
      let fraga = klient.from('produkter').select(PRODUKTKOLUMNER).limit(MAX_PRODUKTER)
      if (kategori) fraga = fraga.eq('kategori', kategori)
      if (kategori && underkategori) fraga = fraga.eq('underkategori', underkategori)
      if (marke) fraga = fraga.eq('marke', marke)
      if (harText) for (const filter of sokfilter(text)) fraga = fraga.or(filter)
      const { data, error } = await fraga.order('marke').order('modell')
      if (avbruten) return
      const produkter = (data as Produkt[] | null) ?? []
      const nara = !error && harText && produkter.length === 0 ? await hamtaNarmaste(text, kategori, underkategori) : []
      if (avbruten) return
      setSenaste({
        nyckel,
        svar: error ? { fel: true } : { modeller: grupperaModeller(nara.length > 0 ? nara : sorteraTraffar(produkter, harText ? text : '')), avkortad: produkter.length === MAX_PRODUKTER, narmast: nara.length > 0 },
      })
    }, FORDROJNING_MS)
    return () => {
      avbruten = true
      window.clearTimeout(timer)
    }
  }, [text, kategori, underkategori, marke, harText, sokbar, nyckel])

  return { sokbar, harText, svar: sokbar && senaste?.nyckel === nyckel ? senaste.svar : null, forsokIgen: () => setOmgang((n) => n + 1) }
}
