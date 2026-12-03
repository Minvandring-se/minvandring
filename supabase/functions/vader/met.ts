// Prognosen från MET Norway (Locationforecast 2.0 compact), förenklad till det appen visar. Rena funktioner, så att
// de går att testa utan Deno.

/** MET vill att appen säger vem den är, med namn, adress och kontakt. */
export const USER_AGENT = 'MinVandring/1.0 https://www.minvandring.se minvandring.se@gmail.com'

/** Två decimaler (ungefär en kilometer) räcker för en prognos och gör att samma plats ger samma svar. MET tillåter högst fyra. */
export function avrunda(n: number): number {
  return Math.round(n * 100) / 100
}

export function tolkaPlats(lat: unknown, lon: unknown): { lat: number; lon: number } | null {
  const a = typeof lat === 'string' ? Number(lat) : lat
  const o = typeof lon === 'string' ? Number(lon) : lon
  if (typeof a !== 'number' || typeof o !== 'number' || !Number.isFinite(a) || !Number.isFinite(o)) return null
  if (a < -90 || a > 90 || o < -180 || o > 180) return null
  return { lat: avrunda(a), lon: avrunda(o) }
}

export function metAdress(plats: { lat: number; lon: number }): string {
  return `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${plats.lat}&lon=${plats.lon}`
}

/** En tidpunkt i prognosen. n1 och s1 gäller timmen efter, n6 och s6 de sex timmarna efter. */
export interface Prognospunkt {
  t: string
  temp: number | null
  vind: number | null
  n1: number | null
  s1: string | null
  n6: number | null
  s6: string | null
}

type Tal = number | undefined
interface MetPunkt {
  time?: string
  data?: {
    instant?: { details?: { air_temperature?: Tal; wind_speed?: Tal } }
    next_1_hours?: { summary?: { symbol_code?: string }; details?: { precipitation_amount?: Tal } }
    next_6_hours?: { summary?: { symbol_code?: string }; details?: { precipitation_amount?: Tal } }
  }
}

const tal = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const text = (v: unknown) => (typeof v === 'string' && v !== '' ? v : null)

/** METs svar som en lista med tidpunkter. Det som inte har rätt form hoppas över. */
export function forenklaMet(svar: unknown): Prognospunkt[] {
  const serie = (svar as { properties?: { timeseries?: unknown } })?.properties?.timeseries
  if (!Array.isArray(serie)) return []
  return (serie as MetPunkt[]).flatMap((p) => {
    if (typeof p?.time !== 'string') return []
    const d = p.data
    return [
      {
        t: p.time,
        temp: tal(d?.instant?.details?.air_temperature),
        vind: tal(d?.instant?.details?.wind_speed),
        n1: tal(d?.next_1_hours?.details?.precipitation_amount),
        s1: text(d?.next_1_hours?.summary?.symbol_code),
        n6: tal(d?.next_6_hours?.details?.precipitation_amount),
        s6: text(d?.next_6_hours?.summary?.symbol_code),
      },
    ]
  })
}

/** Hur länge svaret får sparas i webbläsaren: till METs Expires, högst en timme och minst en minut. */
export function sparasSekunder(expires: string | null, nu: number): number {
  const slut = expires ? Date.parse(expires) : NaN
  if (Number.isNaN(slut)) return 600
  return Math.max(60, Math.min(3600, Math.round((slut - nu) / 1000)))
}
