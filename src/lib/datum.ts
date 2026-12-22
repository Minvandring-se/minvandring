/** Antal vandringsdagar från avresa till hemkomst, båda dagarna inräknade. null om något datum saknas eller är fel. */
export function dagarMellan(avresa: string | null | undefined, hemkomst: string | null | undefined): number | null {
  if (!avresa || !hemkomst) return null
  const fran = Date.parse(`${avresa}T00:00:00Z`)
  const till = Date.parse(`${hemkomst}T00:00:00Z`)
  if (Number.isNaN(fran) || Number.isNaN(till) || till < fran) return null
  return Math.round((till - fran) / 86_400_000) + 1
}

/** "2027-07-10" → "10 juli 2027" */
export function datumText(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(`${iso}T12:00:00Z`)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('sv-SE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

/**
 * Veckodagen och datumet för en dag i turen, räknat från avresan: dag 1 är avresedagen. "fredag 4 december".
 * null när avresan saknas eller är fel.
 */
export function dagensDatum(avresa: string | null | undefined, dag: number): string | null {
  if (!avresa || dag < 1) return null
  const d = new Date(`${avresa}T12:00:00Z`)
  if (Number.isNaN(d.getTime())) return null
  d.setUTCDate(d.getUTCDate() + dag - 1)
  return d.toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
}

/** Månaderna, som i "10 juli 2027". */
export const MANADER = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'] as const

/** Månaderna förkortade, där det är trångt: "1 aug", "Bäst före mars 2027". Mars, juni och juli skrivs ut, som Språkrådet rekommenderar. */
export const KORTA_MANADER = ['jan', 'feb', 'mars', 'apr', 'maj', 'juni', 'juli', 'aug', 'sep', 'okt', 'nov', 'dec'] as const

/** Antal kalenderdagar från ett datum (ÅÅÅÅ-MM-DD) till ett annat. 0 samma dag, negativt om det andra ligger före. */
export function dagarFran(fran: string, till: string): number {
  return Math.round((Date.parse(`${till}T12:00:00Z`) - Date.parse(`${fran}T12:00:00Z`)) / 86_400_000)
}

/** Datumet ett antal dagar efter (eller före, med ett negativt tal) ett datum. "2027-07-30" och 3 ger "2027-08-02". */
export function laggTillDagar(iso: string, dagar: number): string {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + dagar)
  return d.toISOString().slice(0, 10)
}

/**
 * Gränserna i alla datumfält (Datumfalt). Utan max tar Chrome upp till sex siffror i året och stannar där, så att
 * månaden aldrig nås när man skriver. Med min och max hoppar fältet till månaden efter fyra siffror.
 */
export const DATUM_MIN = '1900-01-01'
export const DATUM_MAX = '2099-12-31'

/** När något hände, för texten "sparat på telefonen, från …": "i dag kl. 09.54" eller "20 december kl. 18.02". */
export function klockslag(iso: string, nu: Date = new Date()): string {
  const d = new Date(iso)
  const tid = `kl. ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`
  if (d.toDateString() === nu.toDateString()) return `i dag ${tid}`
  return `${d.toLocaleDateString('sv-SE', { day: 'numeric', month: 'long' })} ${tid}`
}
