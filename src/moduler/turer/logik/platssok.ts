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

export function nominatimAdress(fraga: string, antal = 1): string {
  const p = new URLSearchParams({
    q: fraga,
    format: 'jsonv2',
    limit: String(antal),
    countrycodes: LANDER,
    'accept-language': 'sv',
    addressdetails: '1',
  })
  return `https://nominatim.openstreetmap.org/search?${p}`
}

export interface Platstraff {
  lat: number
  lon: number
  namn: string
  /** Länet (fylket i Norge), eller landet när länet saknas. Tom om inget av dem finns. */
  lan: string
}

interface NominatimTraff {
  lat?: unknown
  lon?: unknown
  name?: unknown
  display_name?: unknown
  address?: { state?: unknown; county?: unknown; country?: unknown }
}

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

/** Träffarna i Nominatims svar, i ordning. Träffar utan giltig plats hoppas över, och samma namn i samma län visas en gång. */
export function traffar(svar: unknown): Platstraff[] {
  if (!Array.isArray(svar)) return []
  const ut: Platstraff[] = []
  for (const t of svar as NominatimTraff[]) {
    const lat = Number(t?.lat)
    const lon = Number(t?.lon)
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) continue
    const namn = text(t.name) || text(t.display_name).split(',')[0].trim()
    const lan = text(t.address?.state) || text(t.address?.county) || text(t.address?.country)
    if (ut.some((x) => x.namn === namn && x.lan === lan)) continue
    ut.push({ lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5, namn, lan })
  }
  return ut
}

/** Första träffen i Nominatims svar, eller null. */
export function forstaTraff(svar: unknown): Platstraff | null {
  return traffar(svar)[0] ?? null
}
