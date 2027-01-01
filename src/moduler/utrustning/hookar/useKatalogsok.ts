import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Produkt } from '@/lib/typer'
import { gArAttSoka, sokfilter } from '@/moduler/utrustning/logik/katalogsokning'
import { grupperaModeller, sorteraTraffar, type Modell } from '@/moduler/utrustning/logik/produktsok'

/** Flest produkter som hämtas åt gången. Listan scrollar, så alla i en kategori ska få plats. */
const MAX_PRODUKTER = 500
/** Väntan efter senaste tangenttryckningen innan sökningen skickas. */
const FORDROJNING_MS = 250

/** Modellerna som matchar, eller att de inte gick att hämta. */
export type Katalogsvar = { modeller: Modell[]; avkortad: boolean } | { fel: true }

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
      let fraga = klient.from('produkter').select('id, marke, modell, version, kategori, underkategori, packvikt_g, kontrollerad, granskad, kalla_typ, egenskaper').limit(MAX_PRODUKTER)
      if (kategori) fraga = fraga.eq('kategori', kategori)
      if (kategori && underkategori) fraga = fraga.eq('underkategori', underkategori)
      if (marke) fraga = fraga.eq('marke', marke)
      if (harText) for (const filter of sokfilter(text)) fraga = fraga.or(filter)
      const { data, error } = await fraga.order('marke').order('modell')
      if (avbruten) return
      const produkter = (data as Produkt[] | null) ?? []
      setSenaste({
        nyckel,
        svar: error ? { fel: true } : { modeller: grupperaModeller(sorteraTraffar(produkter, harText ? text : '')), avkortad: produkter.length === MAX_PRODUKTER },
      })
    }, FORDROJNING_MS)
    return () => {
      avbruten = true
      window.clearTimeout(timer)
    }
  }, [text, kategori, underkategori, marke, harText, sokbar, nyckel])

  return { sokbar, harText, svar: sokbar && senaste?.nyckel === nyckel ? senaste.svar : null, forsokIgen: () => setOmgang((n) => n + 1) }
}
