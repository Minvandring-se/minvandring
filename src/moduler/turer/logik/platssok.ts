// Platssök för kartan via Photon (Komoot), som bygger på OpenStreetMap: från en ort eller plats till en punkt, så att
// kartan kan zooma dit. Rena funktioner.
//
// Webbläsaren frågar Photon direkt och skickar bara appens adress (Referer, inte sidan eller turen). Photon är gjort
// för förslag medan man skriver och är fritt att använda med ett rimligt antal frågor
// (https://github.com/komoot/photon). Appen väntar därför tills man slutat skriva en stund, frågar inte på kortare än
// tre tecken och sparar svaren i webbläsaren (hookar/sokPlats.ts). Källan OpenStreetMap visas.

/** Bara Norden, där vandringarna finns: lådan runt länderna och sedan landskoden, eftersom lådan når lite utanför. */
const NORDEN = '4,54.5,31.7,71.3'
const LANDER = new Set(['SE', 'NO', 'FI', 'DK'])

/** Det kortaste som söks medan man skriver. */
export const MINSTA_FORSLAG = 3

/** Ortens namn som det skickas: utan extra mellanslag, 2–100 tecken. null om det inte går att söka på. */
export function tolkaFraga(fraga: unknown): string | null {
  if (typeof fraga !== 'string') return null
  const t = fraga.replace(/\s+/g, ' ').trim()
  return t.length >= 2 && t.length <= 100 ? t : null
}

/** Frågan till Photon. Utan språk ges namnen på ortens eget språk, Photon har inte svenska. */
export function photonAdress(fraga: string, antal = 1): string {
  const p = new URLSearchParams({ q: fraga, limit: String(antal), bbox: NORDEN })
  return `https://photon.komoot.io/api/?${p}`
}

export interface Platstraff {
  lat: number
  lon: number
  namn: string
  /** Länet (fylket i Norge), eller landet när länet saknas. Tom om inget av dem finns. */
  lan: string
}

interface PhotonTraff {
  geometry?: { coordinates?: unknown }
  properties?: { name?: unknown; city?: unknown; street?: unknown; state?: unknown; county?: unknown; country?: unknown; countrycode?: unknown }
}

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

/**
 * Träffarna i Photons svar, i ordning. Träffar utan giltig plats eller utanför Norden hoppas över, och samma namn i
 * samma län visas en gång.
 */
export function traffar(svar: unknown): Platstraff[] {
  const lista = (svar as { features?: unknown } | null)?.features
  if (!Array.isArray(lista)) return []
  const ut: Platstraff[] = []
  for (const t of lista as PhotonTraff[]) {
    const k = t?.geometry?.coordinates
    if (!Array.isArray(k)) continue
    const lon = Number(k[0])
    const lat = Number(k[1])
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) continue
    const e = t.properties ?? {}
    const land = text(e.countrycode).toUpperCase()
    if (land && !LANDER.has(land)) continue
    const namn = text(e.name) || text(e.city) || text(e.street)
    if (!namn) continue
    const lan = text(e.state) || text(e.county) || text(e.country)
    if (ut.some((x) => x.namn === namn && x.lan === lan)) continue
    ut.push({ lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5, namn, lan })
  }
  return ut
}

/** Första träffen i Photons svar, eller null. */
export function forstaTraff(svar: unknown): Platstraff | null {
  return traffar(svar)[0] ?? null
}
