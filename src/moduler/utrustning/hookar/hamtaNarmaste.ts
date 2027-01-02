import { allaSidor } from '@/lib/allaSidor'
import { supabase } from '@/lib/supabase'
import type { Produkt } from '@/lib/typer'
import { narmaste } from '@/moduler/utrustning/logik/narmast'
import { sorteraTraffar } from '@/moduler/utrustning/logik/produktsok'

export const PRODUKTKOLUMNER = 'id, marke, modell, version, kategori, underkategori, packvikt_g, kontrollerad, granskad, kalla_typ, egenskaper'
/** Katalogen har drygt 6 000 produkter. */
const MAX_KATALOG = 20_000

let katalogen: Promise<Produkt[] | 'fel'> | null = null

/** Hela katalogen, hämtad en gång tills appen laddas om. Ett fel sparas inte, så att nästa sökning försöker igen. */
function hamtaKatalogen(klient: NonNullable<typeof supabase>): Promise<Produkt[] | 'fel'> {
  katalogen ??= allaSidor<Produkt>((fran, till) => klient.from('produkter').select(PRODUKTKOLUMNER).order('id').range(fran, till), MAX_KATALOG).then((rader) => {
    if (rader === 'fel') katalogen = null
    return rader === 'fel' ? rader : sorteraTraffar(rader, '')
  })
  return katalogen
}

/** Det som ligger närmast en sökning utan träffar. Tomt när inget gör det, eller när katalogen inte gick att hämta. */
export async function hamtaNarmaste(text: string, kategori: string, underkategori: string): Promise<Produkt[]> {
  if (!supabase) return []
  const alla = await hamtaKatalogen(supabase)
  if (alla === 'fel') return []
  return narmaste(alla, text, (p) => (!kategori || p.kategori === kategori) && (!underkategori || p.underkategori === underkategori))
}
