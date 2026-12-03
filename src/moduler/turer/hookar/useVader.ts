import { useEffect, useState } from 'react'
import type { Punkt } from '@/moduler/turer/logik/karta'
import type { Prognospunkt } from '@/moduler/turer/logik/vader'
import { supabase } from '@/lib/supabase'

/** En plats som saknas i kartan hämtas fortfarande. */
export type Prognoslage = { lage: 'fel' } | { lage: 'klar'; punkter: Prognospunkt[] }

/** Nyckeln för en plats, avrundad som i Edge Function vader, så att samma plats bara hämtas en gång. */
export function platsnyckel(p: Punkt): string {
  return `${Math.round(p[1] * 100) / 100},${Math.round(p[0] * 100) / 100}`
}

/**
 * Prognosen för varje plats som har hämtats (en plats som saknas hämtas fortfarande), hämtad via Edge Function vader (MET Norway). Varje plats hämtas en gång per sidvisning,
 * och webbläsaren sparar svaret så länge MET säger.
 */
export function useVader(platser: readonly Punkt[]): Map<string, Prognoslage> {
  const nycklar = [...new Set(platser.map(platsnyckel))].sort().join(';')
  const [lagen, setLagen] = useState<Map<string, Prognoslage>>(new Map())

  useEffect(() => {
    const lista = nycklar ? nycklar.split(';') : []
    if (lista.length === 0) return
    let aktuell = true
    for (const nyckel of lista) {
      const [lat, lon] = nyckel.split(',').map(Number)
      const hamtning = supabase
        ? supabase.functions.invoke<{ punkter?: Prognospunkt[] }>('vader', { body: { lat, lon } })
        : Promise.resolve({ data: null, error: new Error('Ingen databas') })
      hamtning.then(({ data, error }) => {
        if (!aktuell) return
        const lage: Prognoslage = error || !Array.isArray(data?.punkter) ? { lage: 'fel' } : { lage: 'klar', punkter: data.punkter }
        setLagen((m) => new Map(m).set(nyckel, lage))
      })
    }
    return () => {
      aktuell = false
    }
  }, [nycklar])

  return lagen
}
