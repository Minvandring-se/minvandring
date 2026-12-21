import type { Punkt } from '@/moduler/turer/logik/karta'
import { photonAdress, tolkaFraga, traffar } from '@/moduler/turer/logik/platssok'

export interface Plats {
  punkt: Punkt
  namn: string
  lan: string
}

// Svaren sparas i minnet och i webbläsaren, så att samma sökning bara görs en gång och Photon får så få frågor som möjligt.
const minne = new Map<string, Plats[]>()
const LAGRING = 'minvandring.platssok'

function lasLagrat(): Record<string, Plats[]> {
  try {
    return JSON.parse(localStorage.getItem(LAGRING) ?? '{}') as Record<string, Plats[]>
  } catch {
    return {}
  }
}

function spara(nyckel: string, platser: Plats[]) {
  minne.set(nyckel, platser)
  try {
    const alla = lasLagrat()
    alla[nyckel] = platser
    // Bara de senaste 50 sökningarna sparas.
    const nycklar = Object.keys(alla)
    for (const k of nycklar.slice(0, Math.max(0, nycklar.length - 50))) delete alla[k]
    localStorage.setItem(LAGRING, JSON.stringify(alla))
  } catch {
    // Utan lagring sparas svaret bara i minnet.
  }
}

/**
 * Orter och platser som matchar texten, från Photon (OpenStreetMap), högst fem och i Photons ordning. null om sökningen
 * misslyckas eller avbryts, som inte sparas, så att samma sökning kan göras igen senare.
 */
export async function sokPlatser(text: string, signal?: AbortSignal): Promise<Plats[] | null> {
  const fraga = tolkaFraga(text)
  if (!fraga) return []
  const nyckel = fraga.toLowerCase()
  const iMinnet = minne.get(nyckel)
  if (iMinnet) return iMinnet
  const lagrat = lasLagrat()[nyckel]
  if (lagrat) {
    minne.set(nyckel, lagrat)
    return lagrat
  }
  let svar: unknown
  try {
    const r = await fetch(photonAdress(fraga, 5), { headers: { Accept: 'application/json' }, referrerPolicy: 'origin', signal })
    if (!r.ok) return null
    svar = await r.json()
  } catch {
    return null
  }
  const platser = traffar(svar).map((t) => ({ punkt: [t.lon, t.lat] as Punkt, namn: t.namn, lan: t.lan }))
  spara(nyckel, platser)
  return platser
}

/** Den första orten som matchar texten, eller null. Samma sökning och sparade svar som sokPlatser. */
export async function sokPlats(text: string): Promise<Plats | null> {
  return (await sokPlatser(text))?.[0] ?? null
}
