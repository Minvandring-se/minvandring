import { allaSidor } from '@/lib/allaSidor'
import { supabase } from '@/lib/supabase'
import type { Produkt } from '@/lib/typer'
import { katalogforslag, markeINamn, type Katalogforslag } from '../logik/produktmatch'
import { grupperaModeller } from '../logik/produktsok'

/** Fler produkter än katalogen har på länge. */
const MAX_KATALOG = 20_000

let marken: Promise<Set<string>> | null = null

/** Alla märken i katalogen. Hämtas en gång, och igen om det inte gick. */
function hamtaMarken(): Promise<Set<string>> {
  const klient = supabase
  if (!klient) return Promise.resolve(new Set())
  marken ??= allaSidor<{ marke: string }>((fran, till) => klient.from('produkter').select('marke').order('id').range(fran, till), MAX_KATALOG).then((rader) => {
    if (rader === 'fel') marken = null
    return new Set(rader === 'fel' ? [] : rader.map((r) => r.marke))
  })
  return marken
}

/**
 * Märket och modellen i katalogen för varje namn där de går att känna igen. Bara märkena skickas till databasen, aldrig
 * namnen i listan. Går det inte att hämta blir det inga förslag.
 */
export async function hamtaKatalogforslag(namn: readonly string[]): Promise<{ forslag: Map<string, Katalogforslag>; produkter: Produkt[] }> {
  const klient = supabase
  const alla = await hamtaMarken()
  const hittade = [...new Set(namn.flatMap((n) => markeINamn(n, alla) ?? []))]
  if (!klient || hittade.length === 0) return { forslag: new Map(), produkter: [] }
  const rader = await allaSidor<Produkt>((fran, till) =>
    klient.from('produkter').select('id, marke, modell, version, kategori, underkategori, packvikt_g, kontrollerad, granskad, kalla_typ').in('marke', hittade).order('id').range(fran, till),
  )
  const produkter = rader === 'fel' ? [] : rader
  const modeller = grupperaModeller(produkter)
  return { forslag: new Map(namn.flatMap((n) => { const f = katalogforslag(n, hittade, modeller); return f ? [[n, f] as const] : [] })), produkter }
}
