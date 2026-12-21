// Kopiera en tur: namnet och datumet i formuläret. Själva kopieringen sker i databasen (public.kopiera_tur).
import { MAX_TURNAMN } from '@/moduler/turer/logik/nytur'

const KOPIA = ' (kopia)'

/** Förslaget på namn: "Kungsleden (kopia)", förkortat så att det får plats. */
export function kopiansNamn(namn: string): string {
  const grund = namn.trim().replace(/ \(kopia\)$/, '')
  return grund.slice(0, MAX_TURNAMN - KOPIA.length).trimEnd() + KOPIA
}

/** Namn och avresa att skicka, med samma gränser som databasen. Ett tomt datum betyder att datum inte är bestämt. */
export function tolkaKopia(namn: string, avresa: string): { ok: true; namn: string; avresa: string | null } | { ok: false; fel: string } {
  const t = namn.trim()
  if (t === '') return { ok: false, fel: 'Ge turen ett namn.' }
  if (t.length > MAX_TURNAMN) return { ok: false, fel: `Namnet får vara högst ${MAX_TURNAMN} tecken.` }
  const datum = avresa.trim()
  if (datum !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(datum)) return { ok: false, fel: 'Avresan är inget giltigt datum.' }
  return { ok: true, namn: t, avresa: datum === '' ? null : datum }
}
