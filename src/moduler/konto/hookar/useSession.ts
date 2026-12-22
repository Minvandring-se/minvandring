import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { lasSession } from '@/lib/session'
import { sessionsplats, supabase } from '@/lib/supabase'

/** Så länge väntar appen på att inloggningen förnyas innan den visar sidorna med den sparade. */
const VANTA_MS = 1500

const sparad = () => lasSession(() => window.localStorage, sessionsplats)

/**
 * Den inloggade sessionen. undefined medan den laddas, null när ingen är inloggad.
 *
 * Inloggningen gäller en timme i taget. Utan nät går den inte att förnya, och Supabase svarar då null fast man inte
 * har loggat ut. Så länge inloggningen ligger sparad räknas man därför som inloggad. Den tas bort när man loggar ut
 * och när Supabase säger att den inte gäller längre.
 */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session ?? sparad()))
    const { data } = supabase.auth.onAuthStateChange((handelse, s) => setSession(handelse === 'SIGNED_OUT' ? null : (s ?? sparad())))
    // Utan nät försöker Supabase förnya en gammal inloggning i upp till en halv minut.
    const vantat = window.setTimeout(() => setSession((s) => (s === undefined ? (sparad() ?? undefined) : s)), navigator.onLine ? VANTA_MS : 0)
    return () => {
      window.clearTimeout(vantat)
      data.subscription.unsubscribe()
    }
  }, [])

  return session
}
