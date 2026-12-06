import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Allergen } from '@/moduler/mat/logik/kost'
import { tolkaVanligaIngredienser, type VanligIngrediens } from '@/moduler/mat/logik/vanligaIngredienser'

/** En vanlig ingrediens med näringen och allergenerna från sitt livsmedel. null när livsmedlet inte gick att hämta. */
export interface VanligMedNaring extends VanligIngrediens {
  kcal_per_100g: number | null
  protein_per_100g: number | null
  allergener: readonly Allergen[] | null
  grupp: string | null
}

let laddad: Promise<VanligIngrediens[]> | null = null

/** Listan, inläst första gången den behövs. Den ligger i en egen fil, så att den inte laddas med resten av appen. */
export function laddaVanligaIngredienser(): Promise<VanligIngrediens[]> {
  laddad ??= import('@/moduler/mat/data/vanliga-ingredienser.csv?raw').then((m) => tolkaVanligaIngredienser(m.default))
  return laddad
}

let medNaring: Promise<VanligMedNaring[]> | null = null

/**
 * Listan med näringen från livsmedlen, hämtad en gång. Går livsmedlen inte att hämta finns ingredienserna ändå, med
 * enhet och vikt men utan näring, och nästa gång försöker den igen.
 */
function laddaMedNaring(): Promise<VanligMedNaring[]> {
  medNaring ??= laddaVanligaIngredienser().then(async (lista) => {
    const nummer = [...new Set(lista.map((v) => v.livsmedel))]
    const svar = supabase ? await supabase.from('livsmedel').select('nummer, grupp, kcal_per_100g, protein_per_100g, allergener').in('nummer', nummer) : null
    if (!svar || svar.error) medNaring = null
    const perNummer = new Map(
      ((svar?.data ?? []) as { nummer: number; grupp: string | null; kcal_per_100g: number | null; protein_per_100g: number | null; allergener: Allergen[] | null }[]).map((l) => [l.nummer, l]),
    )
    return lista.map((v) => {
      const l = perNummer.get(v.livsmedel)
      return { ...v, kcal_per_100g: l?.kcal_per_100g ?? null, protein_per_100g: l?.protein_per_100g ?? null, allergener: l?.allergener ?? null, grupp: l?.grupp ?? null }
    })
  })
  return medNaring
}

/** De vanliga ingredienserna, hämtade första gången aktiv är sann. Tom lista tills de finns. */
export function useVanligaIngredienser(aktiv: boolean): readonly VanligMedNaring[] {
  const [lista, setLista] = useState<readonly VanligMedNaring[]>([])
  useEffect(() => {
    if (!aktiv || lista.length > 0) return
    let aktuell = true
    laddaMedNaring().then((l) => {
      if (aktuell) setLista(l)
    })
    return () => {
      aktuell = false
    }
  }, [aktiv, lista.length])
  return lista
}
