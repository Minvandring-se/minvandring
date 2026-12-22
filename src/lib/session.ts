import type { Session } from '@supabase/supabase-js'

/**
 * Nyckeln där Supabase sparar inloggningen i webbläsaren. Samma som bibliotekets standard, så att ingen loggas ut, men
 * satt av oss, eftersom appen läser den själv när nätet saknas.
 */
export function sessionsnyckel(adress: string): string {
  return `sb-${new URL(adress).hostname.split('.')[0]}-auth-token`
}

/**
 * Inloggningen som ligger sparad, eller null när man är utloggad. Den kan ha gått ut: den gäller en timme i taget och
 * förnyas över nätet. Används bara för att visa rätt sidor utan nät. Vad man får läsa och ändra avgör alltid databasen.
 */
export function lasSession(lagring: () => Pick<Storage, 'getItem'>, nyckel: string | null): Session | null {
  if (!nyckel) return null
  try {
    const s = JSON.parse(lagring().getItem(nyckel) ?? 'null') as Session | null
    return s && typeof s.refresh_token === 'string' && typeof s.user?.id === 'string' ? s : null
  } catch {
    return null
  }
}
