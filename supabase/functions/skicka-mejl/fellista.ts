// Mejlet till oss med felen från fellistan (public.appfel). Rena funktioner, testade i fellista.test.ts.
import { html } from './mejl.ts'

/** En rad från public.fellista(). */
export interface Felrad {
  id: number
  typ: string
  kod: string
  plats: string
  sida: string
  version: string
  antal: number
  nya: number
  senast: string
}

/** Så många rader skrivs ut. Resten räknas i en rad längst ner och finns i Supabase. */
export const MAX_RADER = 30

const SORTER: Record<string, string> = {
  sida: 'Sidan gick inte att visa',
  skript: 'Fel i appen',
  databas: 'Databasen svarade med ett fel',
  server: 'Serverfunktionen svarade med ett fel',
}

const tid = (iso: string) => new Date(iso).toLocaleString('sv-SE', { timeZone: 'Europe/Stockholm', dateStyle: 'short', timeStyle: 'short' })

/** En eller flera mottagare, med komma emellan. */
export const mottagare = (text: string) => text.split(',').map((a) => a.trim()).filter(Boolean)

export function fellistemejl(rader: readonly Felrad[], fran: string, till: string) {
  const summa = rader.reduce((s, r) => s + r.nya, 0)
  const text = [
    `Det här har gått fel i MinVandring sedan förra mejlet.`,
    ...rader.slice(0, MAX_RADER).map((r) => [`${r.nya} st: ${SORTER[r.typ] ?? r.typ}`, `Sida: ${r.sida}`, `Fel: ${r.kod}, ${r.plats}`, `Version ${r.version}, senast ${tid(r.senast)}`].join('\n')),
    ...(rader.length > MAX_RADER ? [`Och ${rader.length - MAX_RADER} till.`] : []),
    'Hela listan finns i Supabase, i tabellen appfel. Den säger inte vem felen gällde, och raderna tas bort efter 30 dagar.',
  ].join('\n\n')
  return {
    from: fran,
    to: mottagare(till),
    subject: summa === 1 ? '1 fel i MinVandring' : `${summa} fel i MinVandring`,
    text,
    html: `<!doctype html><html lang="sv"><body style="font-family:Arial,Helvetica,sans-serif;color:#1f2a24;white-space:pre-line">${html(text)}</body></html>`,
  }
}
