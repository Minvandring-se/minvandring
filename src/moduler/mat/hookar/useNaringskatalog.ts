import { useEffect, useState } from 'react'
import { grupperAttHamta, huvudgruppFor } from '@/moduler/mat/logik/livsmedelsgrupper'
import { monsterForDatabasen, rangordnaLivsmedel } from '@/moduler/mat/logik/livsmedel'
import { kortForLivsmedel, kortForVara, rakna, type Livsmedelskort, type Naringskort, type Varukort } from '@/moduler/mat/logik/matkatalog'
import { arUuid } from '@/lib/id'
import { supabase } from '@/lib/supabase'
import type { Livsmedel, Varukatalogvara } from '@/lib/typer'
import { rangordnaVaror, varumonster } from '@/moduler/mat/logik/varukatalog'

const VARUKOLUMNER = 'id, marke, namn, kategori, kcal_per_100g, protein_per_100g, vegetarisk, vegansk, glutenfri, laktosfri, allergener, spar'
const LIVSMEDELSKOLUMNER = 'nummer, namn, grupp, tillstand, kcal_per_100g, protein_per_100g, vatten_per_100g, allergener'
/** Fler än så hämtas inte för en sökning eller grupp. Den största gruppen har knappt 700 livsmedel. */
const MAX = 1000

export type Hamtat<T> = T | null | 'fel'

/** Högst så många rader hämtas, i sidor om MAX. Hela livsmedelsdatabasen har drygt 2 600. */
const MAX_TOTALT = 5000

/** Alla rader för frågan, en sida om 1 000 i taget eftersom databasen inte lämnar fler åt gången. */
async function allaSidor<T>(sida: (fran: number, till: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[] | 'fel'> {
  const ut: T[] = []
  for (let fran = 0; fran < MAX_TOTALT; fran += MAX) {
    const { data, error } = await sida(fran, fran + MAX - 1)
    if (error) return 'fel'
    const rader = (data as T[] | null) ?? []
    ut.push(...rader)
    if (rader.length < MAX) break
  }
  return ut
}

async function hamtaVaror(sok: string, kategorier: readonly string[]): Promise<Naringskort[] | 'fel'> {
  const monster = varumonster(sok)
  const rader = await allaSidor<Varukort>((fran, till) => {
    let fraga = supabase!.from('varukatalog').select(VARUKOLUMNER)
    // Mönstret består bara av bokstäver och siffror, så det går att sätta in i filtret som det är.
    if (monster) fraga = fraga.or(`namn.ilike.%${monster}%,marke.ilike.%${monster}%`)
    if (kategorier.length) fraga = fraga.in('kategori', [...kategorier])
    return fraga.order('marke').order('namn').order('id').range(fran, till)
  })
  if (rader === 'fel') return 'fel'
  // Databasen sorterar inte Å, Ä och Ö som på svenska, så utan sökning sorteras listan här.
  const sorterade = monster ? rangordnaVaror(rader, sok, MAX_TOTALT) : [...rader].sort((a, b) => a.marke.localeCompare(b.marke, 'sv') || a.namn.localeCompare(b.namn, 'sv'))
  return sorterade.map(kortForVara)
}

async function hamtaLivsmedel(sok: string, huvudgrupper: readonly string[]): Promise<Naringskort[] | 'fel'> {
  const monster = monsterForDatabasen(sok)
  const grupper = grupperAttHamta(huvudgrupper)
  const rader = await allaSidor<Livsmedelskort>((fran, till) => {
    let fraga = supabase!.from('livsmedel').select(LIVSMEDELSKOLUMNER)
    // Mönstren består bara av bokstäver, siffror och %, så de går att sätta in i filtret som de är.
    if (monster) fraga = fraga.or(monster.map((m) => `namn.ilike.%${m}%`).join(','))
    if (grupper.length) fraga = fraga.in('grupp', grupper)
    return fraga.order('namn').order('nummer').range(fran, till)
  })
  if (rader === 'fel') return 'fel'
  const sorterade = monster ? rangordnaLivsmedel(rader, sok, MAX_TOTALT) : [...rader].sort((a, b) => a.namn.localeCompare(b.namn, 'sv'))
  const kort = sorterade.map(kortForLivsmedel)
  return huvudgrupper.length ? kort.filter((k) => k.nyckel !== null && huvudgrupper.includes(k.nyckel)) : kort
}

/**
 * Butiksvaror eller livsmedel för det man har sökt och de grupper man har valt, som kort. Databasen söker och filtrerar
 * på grupperna efter en kort paus i skrivandet. Med alla hämtas hela delen, när bara andra filter är valda (till
 * exempel Mycket energi), som görs här i appen. null medan det hämtas, och utan sökning, grupp och filter blir listan
 * tom utan att något hämtas.
 */
export function useNaringskatalog(del: 'varor' | 'livsmedel', sok: string, grupper: readonly string[], alla = false): Hamtat<Naringskort[]> {
  const nyckel = `${del}|${sok}|${grupper.join(',')}|${alla}`
  const [svar, setSvar] = useState<{ nyckel: string; kort: Naringskort[] | 'fel' } | null>(null)
  const tom = sok.trim().length < 2 && grupper.length === 0 && !alla

  useEffect(() => {
    if (!supabase || tom) return
    let aktuell = true
    const valda = nyckel.split('|')[2].split(',').filter(Boolean)
    const timer = setTimeout(async () => {
      const kort = del === 'varor' ? await hamtaVaror(sok, valda) : await hamtaLivsmedel(sok, valda)
      if (aktuell) setSvar({ nyckel, kort })
    }, 250)
    return () => {
      aktuell = false
      clearTimeout(timer)
    }
  }, [del, sok, nyckel, tom])

  if (tom) return []
  if (!supabase) return 'fel'
  return svar?.nyckel === nyckel ? svar.kort : null
}

/** Rutan varje rad hör till: varans kategori, eller livsmedlets huvudgrupp efter grupp och namn. */
async function allaRutor(del: 'varor' | 'livsmedel'): Promise<(string | null)[] | 'fel'> {
  if (del === 'varor') {
    const rader = await allaSidor<Pick<Varukatalogvara, 'kategori'>>((fran, till) => supabase!.from('varukatalog').select('kategori').order('id').range(fran, till))
    return rader === 'fel' ? rader : rader.map((r) => r.kategori)
  }
  const rader = await allaSidor<Pick<Livsmedel, 'grupp' | 'namn'>>((fran, till) => supabase!.from('livsmedel').select('grupp, namn').order('nummer').range(fran, till))
  return rader === 'fel' ? rader : rader.map((r) => huvudgruppFor(r.grupp, r.namn))
}

/** Hur många butiksvaror det finns per kategori, eller livsmedel per huvudgrupp, för rutorna. Tomt om det inte gick att hämta. */
export function useGruppantal(del: 'varor' | 'livsmedel'): Record<string, number> {
  const [antal, setAntal] = useState<{ del: string; antal: Record<string, number> } | null>(null)

  useEffect(() => {
    if (!supabase) return
    let aktuell = true
    const hamta = async () => {
      const rutor = await allaRutor(del)
      if (!aktuell || rutor === 'fel') return
      setAntal({ del, antal: rakna(rutor) })
    }
    void hamta()
    return () => {
      aktuell = false
    }
  }, [del])

  return antal?.del === del ? antal.antal : {}
}

export interface Katalogantal {
  pasar: number
  varor: number
  livsmedel: number
}

/** Hur många påsar, butiksvaror och livsmedel det finns, räknat i databasen. null tills alla tre är räknade eller om det inte gick. */
export function useKatalogantal(): Katalogantal | null {
  const [antal, setAntal] = useState<Katalogantal | null>(null)

  useEffect(() => {
    if (!supabase) return
    let aktuell = true
    const rakna = async (tabell: 'matprodukter' | 'varukatalog' | 'livsmedel') => {
      const { count, error } = await supabase!.from(tabell).select('*', { count: 'exact', head: true })
      return error ? null : count
    }
    void Promise.all([rakna('matprodukter'), rakna('varukatalog'), rakna('livsmedel')]).then(([pasar, varor, livsmedel]) => {
      if (aktuell && pasar !== null && varor !== null && livsmedel !== null) setAntal({ pasar, varor, livsmedel })
    })
    return () => {
      aktuell = false
    }
  }, [])

  return antal
}

/** Hela raden för en butiksvara eller ett livsmedel, för detaljvyn och jämförelsen. */
export type Naringsrad = { del: 'varor'; rad: Varukatalogvara } | { del: 'livsmedel'; rad: Livsmedel }

/** Hämtar raderna med de här id:na (varans id eller livsmedelsnumret som text), i samma ordning. Det som saknas blir null. */
export async function hamtaNaringsrader(del: 'varor' | 'livsmedel', idn: readonly string[]): Promise<(Naringsrad | null)[] | 'fel'> {
  if (!supabase) return 'fel'
  if (idn.length === 0) return []
  if (del === 'varor') {
    // Ett id som inte är ett uuid (till exempel en gammal länk) finns inte, och skickas inte till databasen.
    const giltiga = idn.filter(arUuid)
    if (giltiga.length === 0) return idn.map(() => null)
    const { data, error } = await supabase.from('varukatalog').select('*').in('id', giltiga)
    if (error) return 'fel'
    const rader = (data as Varukatalogvara[] | null) ?? []
    return idn.map((id) => {
      const rad = rader.find((r) => r.id === id)
      return rad ? { del, rad } : null
    })
  }
  const nummer = idn.map(Number).filter((n) => Number.isInteger(n) && n > 0)
  if (nummer.length === 0) return idn.map(() => null)
  const { data, error } = await supabase.from('livsmedel').select('*').in('nummer', nummer)
  if (error) return 'fel'
  const rader = (data as Livsmedel[] | null) ?? []
  return idn.map((id) => {
    const rad = rader.find((r) => String(r.nummer) === id)
    return rad ? { del, rad } : null
  })
}

/** Raderna med de här id:na, hämtade när id:na ändras. null medan de hämtas. */
export function useNaringsrader(del: 'varor' | 'livsmedel', idn: readonly string[]): Hamtat<(Naringsrad | null)[]> {
  const nyckel = `${del}|${idn.join(',')}`
  const [svar, setSvar] = useState<{ nyckel: string; rader: (Naringsrad | null)[] | 'fel' } | null>(null)
  useEffect(() => {
    let aktuell = true
    void hamtaNaringsrader(del, nyckel.split('|')[1].split(',').filter(Boolean)).then((rader) => {
      if (aktuell) setSvar({ nyckel, rader })
    })
    return () => {
      aktuell = false
    }
  }, [del, nyckel])
  return svar?.nyckel === nyckel ? svar.rader : null
}

/** Favoriterna som kort, för filtret Favoriter. Sorterade som listan. */
export function useFavoritkort(del: 'varor' | 'livsmedel', idn: readonly string[], aktiv: boolean): Hamtat<Naringskort[]> {
  const rader = useNaringsrader(del, aktiv ? idn : [])
  if (!aktiv) return []
  if (rader === null || rader === 'fel') return rader
  const kort = rader.flatMap((r) => (r === null ? [] : [r.del === 'varor' ? kortForVara(r.rad) : kortForLivsmedel(r.rad)]))
  return kort.sort((a, b) => (a.marke ?? '').localeCompare(b.marke ?? '', 'sv') || a.namn.localeCompare(b.namn, 'sv'))
}