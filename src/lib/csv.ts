// Läser CSV-filerna i supabase/katalog/. Används av importen av produktkatalogen och av matens importer.

/**
 * Delar upp en rad på avgränsaren, semikolon om inget annat anges. Ett fält inom citattecken får innehålla
 * avgränsaren, och "" är ett citattecken.
 */
function delaRad(rad: string, avgransare: ';' | ',' = ';'): string[] {
  const falt: string[] = []
  let nu = ''
  let iCitat = false
  for (let i = 0; i < rad.length; i++) {
    const c = rad[i]
    if (iCitat) {
      if (c === '"' && rad[i + 1] === '"') {
        nu += '"'
        i++
      } else if (c === '"') iCitat = false
      else nu += c
    } else if (c === '"' && nu === '') iCitat = true
    else if (c === avgransare) {
      falt.push(nu)
      nu = ''
    } else nu += c
  }
  falt.push(nu)
  return falt.map((f) => f.trim())
}

/** Avgränsaren som rubrikraden använder: semikolon om det finns ett, annars komma om det finns ett. */
export function avgransareFor(rubrikrad: string): ';' | ',' {
  if (rubrikrad.includes(';')) return ';'
  return rubrikrad.includes(',') ? ',' : ';'
}

/**
 * Läser en CSV. Avgränsaren, semikolon eller komma, känns igen på rubrikraden. Kolumnerna hittas efter namn,
 * så ordningen spelar ingen roll.
 */
export function lasCsv(text: string): { kolumner: string[]; rader: { rad: number; falt: Record<string, string>; antalFalt: number }[] } {
  const linjer = text.replace(/^﻿/, '').split(/\r?\n/)
  const avgransare = avgransareFor(linjer[0] ?? '')
  const kolumner = delaRad(linjer[0] ?? '', avgransare).map((k) => k.toLowerCase())
  const rader = []
  for (let i = 1; i < linjer.length; i++) {
    if (!linjer[i].trim()) continue
    const delar = delaRad(linjer[i], avgransare)
    const falt: Record<string, string> = {}
    kolumner.forEach((k, n) => (falt[k] = delar[n] ?? ''))
    rader.push({ rad: i + 1, falt, antalFalt: delar.length })
  }
  return { kolumner, rader }
}
