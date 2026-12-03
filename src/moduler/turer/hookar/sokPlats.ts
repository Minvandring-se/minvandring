import type { Punkt } from '@/moduler/turer/logik/karta'
import { supabase } from '@/lib/supabase'

export interface Plats {
  punkt: Punkt
  namn: string
}

// Svaren sparas, som Nominatims villkor kräver: i minnet och i webbläsaren, så att samma ort bara söks en gång.
const minne = new Map<string, Plats | null>()
const LAGRING = 'minvandring.platser'

function lasLagrat(): Record<string, Plats | null> {
  try {
    return JSON.parse(localStorage.getItem(LAGRING) ?? '{}') as Record<string, Plats | null>
  } catch {
    return {}
  }
}

function spara(nyckel: string, plats: Plats | null) {
  minne.set(nyckel, plats)
  try {
    const alla = lasLagrat()
    alla[nyckel] = plats
    // Bara de senaste 50 orterna sparas.
    const nycklar = Object.keys(alla)
    for (const k of nycklar.slice(0, Math.max(0, nycklar.length - 50))) delete alla[k]
    localStorage.setItem(LAGRING, JSON.stringify(alla))
  } catch {
    // Utan lagring sparas svaret bara i minnet.
  }
}

/**
 * Ortens plats via Edge Function plats (OpenStreetMaps Nominatim), eller null om den inte hittas eller sökningen
 * misslyckas. Ett misslyckande sparas inte, så att samma ort kan sökas igen senare.
 */
export async function sokPlats(fraga: string): Promise<Plats | null> {
  const nyckel = fraga.trim().toLowerCase()
  if (minne.has(nyckel)) return minne.get(nyckel) ?? null
  const lagrat = lasLagrat()
  if (nyckel in lagrat) {
    minne.set(nyckel, lagrat[nyckel])
    return lagrat[nyckel]
  }
  if (!supabase) return null
  const { data, error } = await supabase.functions.invoke<{ traff: { lat: number; lon: number; namn: string } | null }>('plats', { body: { fraga } })
  if (error || !data) return null
  const plats = data.traff ? { punkt: [data.traff.lon, data.traff.lat] as Punkt, namn: data.traff.namn } : null
  spara(nyckel, plats)
  return plats
}
