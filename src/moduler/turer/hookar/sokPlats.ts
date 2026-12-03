import type { Punkt } from '@/moduler/turer/logik/karta'
import { forstaTraff, nominatimAdress, tolkaFraga } from '@/moduler/turer/logik/platssok'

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
 * Ortens plats från OpenStreetMaps Nominatim, eller null om den inte hittas eller sökningen misslyckas. Ett
 * misslyckande sparas inte, så att samma ort kan sökas igen senare.
 */
export async function sokPlats(text: string): Promise<Plats | null> {
  const fraga = tolkaFraga(text)
  if (!fraga) return null
  const nyckel = fraga.toLowerCase()
  if (minne.has(nyckel)) return minne.get(nyckel) ?? null
  const lagrat = lasLagrat()
  if (nyckel in lagrat) {
    minne.set(nyckel, lagrat[nyckel])
    return lagrat[nyckel]
  }
  let svar: unknown
  try {
    const r = await fetch(nominatimAdress(fraga), { headers: { Accept: 'application/json' }, referrerPolicy: 'origin' })
    if (!r.ok) return null
    svar = await r.json()
  } catch {
    return null
  }
  const traff = forstaTraff(svar)
  const plats = traff ? { punkt: [traff.lon, traff.lat] as Punkt, namn: traff.namn } : null
  spara(nyckel, plats)
  return plats
}
