/**
 * Hur appen söker i text: utan hänsyn till stora och små bokstäver, och varje ord i söktexten måste finnas.
 */

/** Orden i en text, med små bokstäver. Allt som inte är bokstäver eller siffror delar upp den: "X-Mid 1" ger x, mid och 1. */
export function ord(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
}

/** Orden i det man har skrivit i ett sökfält, delade vid mellanslag. "x-mid 1" ger x-mid och 1. */
export function sokorden(sok: string): string[] {
  return sok.toLowerCase().split(/\s+/).filter(Boolean)
}

/** Om varje ord i söktexten finns någonstans i texten. En tom söktext passar allt. */
export function allaOrdFinns(text: string, sok: string): boolean {
  const i = text.toLowerCase()
  return sokorden(sok).every((o) => i.includes(o))
}
