// Text som är påbörjad men inte sparad. Anteckningar och lärdomar ligger på telefonen, så att de finns kvar när appen har
// stängts. Formulären i paneler ligger bara i minnet, för bakåtknappen, som stänger utan att appen hinner fråga.
// Allt raderas vid utloggning (glomAllt i utanNat.ts).

export const UTKAST_PREFIX = 'minvandring-utkast:'

type Lagring = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** Nyckeln för ett utkast, till exempel plats "anteckning:ny:<tur>". null utan inloggad, och då sparas inget. */
export function utkastnyckel(anvandarId: string | null, plats: string): string | null {
  return anvandarId ? `${UTKAST_PREFIX}${anvandarId}:${plats}` : null
}

export function lasUtkast<T>(l: Lagring | null, nyckel: string | null, giltigt: (x: unknown) => x is T): T | null {
  if (!l || !nyckel) return null
  try {
    const x: unknown = JSON.parse(l.getItem(nyckel) ?? 'null')
    return giltigt(x) ? x : null
  } catch {
    return null
  }
}

/** Sparar utkastet och säger om det gick, så att appen aldrig påstår att något är sparat som inte är det. */
export function skrivUtkast(l: Lagring | null, nyckel: string | null, varde: unknown): boolean {
  if (!l || !nyckel) return false
  try {
    l.setItem(nyckel, JSON.stringify(varde))
    return true
  } catch {
    return false
  }
}

export function taBortUtkast(l: Lagring | null, nyckel: string | null) {
  try {
    if (nyckel) l?.removeItem(nyckel)
  } catch {
    // Avstängd lagring har inget att ta bort.
  }
}

const minne = new Map<string, string>()

export function lasMinne<T>(nyckel: string | null): T | null {
  const sparat = nyckel === null ? undefined : minne.get(nyckel)
  return sparat === undefined ? null : (JSON.parse(sparat) as T)
}

/** Sparar ett formulär i minnet, eller glömmer det när varde är null. */
export function skrivMinne(nyckel: string | null, varde: string | null) {
  if (nyckel === null) return
  if (varde === null) minne.delete(nyckel)
  else minne.set(nyckel, varde)
}

export function glomMinnet() {
  minne.clear()
}
