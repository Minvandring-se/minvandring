// Platssök för kartan via OpenStreetMaps Nominatim: från ortens namn till en punkt, så att kartan kan zooma dit när
// man börjar rita. Rena funktioner.
//
// Webbläsaren frågar Nominatim direkt, eftersom Nominatim spärrar Supabases servrar. Appen identifieras med sin
// adress (Referer). Nominatims villkor (https://operations.osmfoundation.org/policies/nominatim/): högst en fråga per
// sekund för hela appen, källan OpenStreetMap ska visas, svaren ska sparas och ingen sökning medan man skriver. Appen
// frågar bara när man börjar rita en dag utan linjer, och sparar svaret (hookar/sokPlats.ts).

/** Bara Norden, där vandringarna finns. */
const LANDER = 'se,no,fi,dk'

/** Ortens namn som det skickas: utan extra mellanslag, 2–100 tecken. null om det inte går att söka på. */
export function tolkaFraga(fraga: unknown): string | null {
  if (typeof fraga !== 'string') return null
  const t = fraga.replace(/\s+/g, ' ').trim()
  return t.length >= 2 && t.length <= 100 ? t : null
}

export function nominatimAdress(fraga: string): string {
  const p = new URLSearchParams({ q: fraga, format: 'jsonv2', limit: '1', countrycodes: LANDER, 'accept-language': 'sv' })
  return `https://nominatim.openstreetmap.org/search?${p}`
}

export interface Platstraff {
  lat: number
  lon: number
  namn: string
}

/** Första träffen i Nominatims svar, eller null. */
export function forstaTraff(svar: unknown): Platstraff | null {
  if (!Array.isArray(svar) || svar.length === 0) return null
  const t = svar[0] as { lat?: unknown; lon?: unknown; name?: unknown; display_name?: unknown }
  const lat = Number(t.lat)
  const lon = Number(t.lon)
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) return null
  const namn = typeof t.name === 'string' && t.name ? t.name : typeof t.display_name === 'string' ? t.display_name.split(',')[0] : ''
  return { lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5, namn }
}
