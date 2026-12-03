// Färgen för varje deltagare i matplanen. Färgerna står i src/index.css (--color-person-a till -h).

// Utskrivna, eftersom Tailwind bara tar med de färgvariabler i ljust läge som står ordagrant i koden.
const FARGER = [
  'var(--color-person-a)',
  'var(--color-person-b)',
  'var(--color-person-c)',
  'var(--color-person-d)',
  'var(--color-person-e)',
  'var(--color-person-f)',
  'var(--color-person-g)',
  'var(--color-person-h)',
] as const

/**
 * En färg per deltagare i den ordning deltagarna står i turen. Efter åtta börjar färgerna om. Färgen är en
 * CSS-variabel, så att den följer ljust och mörkt läge.
 */
export function personfarger(deltagare: readonly string[]): Map<string, string> {
  return new Map(deltagare.map((id, i) => [id, FARGER[i % FARGER.length]]))
}
