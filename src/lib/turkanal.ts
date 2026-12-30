import { supabase } from '@/lib/supabase'

export interface Turtabell {
  tabell: string
  /** Visas raden som togs bort? En borttagning skickar bara nyckeln, till alla och utan att kunna filtreras på turen. */
  visas: (nyckel: Record<string, unknown>) => boolean
}

/** Gör varje kanals namn unikt. Med samma namn ger Supabase tillbaka den kanal som redan lyssnar, och den går inte att ändra. */
let nummer = 0

/**
 * Lyssnar på när någon ändrar turen: nya och ändrade rader i turen, och borttagna rader som visas. Kopplas kanalen upp
 * igen efter ett avbrott meddelas det också, eftersom ändringar under avbrottet aldrig skickas. Ger funktionen som
 * slutar lyssna. Flera delar av en sida kan lyssna på samma tur samtidigt.
 */
export function lyssnaPaTuren(namn: string, turId: string, tabeller: readonly Turtabell[], vidAndring: () => void): () => void {
  if (!supabase) return () => {}
  const klient = supabase
  let kanal = klient.channel(`${namn}-${turId}-${++nummer}`)
  for (const { tabell, visas } of tabeller) {
    const filter = `tur_id=eq.${turId}`
    kanal = kanal
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: tabell, filter }, vidAndring)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: tabell, filter }, vidAndring)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: tabell }, ({ old }) => {
        if (visas(old)) vidAndring()
      })
  }
  let varUppkopplad = false
  kanal.subscribe((status) => {
    if (status !== 'SUBSCRIBED') return
    if (varUppkopplad) vidAndring()
    varUppkopplad = true
  })
  return () => void klient.removeChannel(kanal)
}
