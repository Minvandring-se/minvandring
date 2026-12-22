// Det som sparas på telefonen så att packlistan går att öppna utan nät: turen, deltagarna, packlistan och vikterna för
// ens kommande turer. Bara den inloggades egna turer, och allt raderas vid utloggning, när ett annat konto loggar in,
// när man inte längre är med och när turen är slut. Alltid med sparas aldrig, bara summan av vikten.
import type { DeltagareRad, PackradRad, PackstatusRad, Tur } from '@/lib/typer'

const PREFIX = 'minvandring-utan-nat:'
/** Höjs när innehållet får en annan form. Det som sparats av en äldre version läses då inte. */
const VERSION = 1

type Lagring = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>

export interface SparadTur {
  version: number
  tur: Tur
  deltagare: DeltagareRad[]
  /** När turen senast hämtades från databasen (ISO). */
  hamtad: string
  lista?: { rader: PackradRad[]; status: PackstatusRad[]; hamtad: string }
  /** Vikterna som inte går att räkna ur packlistan, i gram per deltagare. */
  vikter?: { mat: [string, number][] | null; privat: [string, number][] }
}

const nyckel = (anvandarId: string, turId: string) => `${PREFIX}${anvandarId}:${turId}`

/** Webbläsarens lagring, eller null när den är avstängd. */
export function telefonen(): Lagring | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function nycklar(l: Lagring): string[] {
  const ut: string[] = []
  for (let i = 0; i < l.length; i++) {
    const k = l.key(i)
    if (k?.startsWith(PREFIX)) ut.push(k)
  }
  return ut
}

/** Är turen slut? Samma regel som i Mina turer: hemkomsten, annars avresan och vandringsdagarna. Utan datum är den inte det. */
function slut(tur: Tur, idag: string): boolean {
  if (!tur.avresa) return false
  if (tur.hemkomst) return tur.hemkomst < idag
  const sista = new Date(`${tur.avresa}T12:00:00Z`)
  sista.setUTCDate(sista.getUTCDate() + Math.max(1, tur.dagar ?? 1) - 1)
  return sista.toISOString().slice(0, 10) < idag
}

export function lasTur(l: Lagring | null, anvandarId: string, turId: string): SparadTur | null {
  if (!l || !anvandarId) return null
  try {
    const s = JSON.parse(l.getItem(nyckel(anvandarId, turId)) ?? 'null') as SparadTur | null
    return s?.version === VERSION && s.tur?.id === turId ? s : null
  } catch {
    return null
  }
}

function skriv(l: Lagring, anvandarId: string, s: SparadTur) {
  const k = nyckel(anvandarId, s.tur.id)
  try {
    l.setItem(k, JSON.stringify(s))
  } catch {
    // Fullt eller avstängt. En halv eller gammal kopia är sämre än ingen.
    try {
      l.removeItem(k)
    } catch {
      // Då finns inget att ta bort.
    }
  }
}

/** Sparar turen och deltagarna, och behåller packlistan som redan är sparad. En tur som är slut sparas inte. */
export function sparaTur(l: Lagring | null, anvandarId: string, tur: Tur, deltagare: DeltagareRad[], nu: Date, idag: string) {
  if (!l || !anvandarId) return
  if (slut(tur, idag)) return glomTur(l, anvandarId, tur.id)
  const forut = lasTur(l, anvandarId, tur.id)
  skriv(l, anvandarId, { ...forut, version: VERSION, tur, deltagare, hamtad: nu.toISOString() })
}

/** Sparar en del av en tur som redan är sparad, till exempel packlistan. Är turen inte sparad händer inget. */
export function sparaDel(l: Lagring | null, anvandarId: string, turId: string, del: Partial<Pick<SparadTur, 'lista' | 'vikter'>>) {
  const forut = lasTur(l, anvandarId, turId)
  if (l && forut) skriv(l, anvandarId, { ...forut, ...del })
}

export function glomTur(l: Lagring | null, anvandarId: string, turId: string) {
  try {
    l?.removeItem(nyckel(anvandarId, turId))
  } catch {
    // Avstängd lagring har inget att ta bort.
  }
}

/** Raderar allt sparat, för alla konton. Vid utloggning. */
export function glomAllt(l: Lagring | null) {
  glomDar(l, () => true)
}

/** Raderar det som andra konton har sparat på samma telefon. */
export function glomAndras(l: Lagring | null, anvandarId: string) {
  glomDar(l, (k) => !k.startsWith(`${PREFIX}${anvandarId}:`))
}

/** Raderar turerna man inte längre är med i och de som är slut. turer är alla ens turer i databasen. */
export function behallBara(l: Lagring | null, anvandarId: string, turer: readonly string[], idag: string) {
  for (const s of sparadeTurer(l, anvandarId)) if (!turer.includes(s.tur.id) || slut(s.tur, idag)) glomTur(l, anvandarId, s.tur.id)
}

function glomDar(l: Lagring | null, villkor: (k: string) => boolean) {
  if (!l) return
  try {
    for (const k of nycklar(l)) if (villkor(k)) l.removeItem(k)
  } catch {
    // Avstängd lagring har inget att ta bort.
  }
}

/** Turerna som är sparade på telefonen, närmast avresa först och de utan datum sist. */
export function sparadeTurer(l: Lagring | null, anvandarId: string): SparadTur[] {
  if (!l || !anvandarId) return []
  try {
    const mina = `${PREFIX}${anvandarId}:`
    return nycklar(l)
      .filter((k) => k.startsWith(mina))
      .flatMap((k) => lasTur(l, anvandarId, k.slice(mina.length)) ?? [])
      .sort((a, b) => (a.tur.avresa ?? '9999').localeCompare(b.tur.avresa ?? '9999') || a.tur.namn.localeCompare(b.tur.namn, 'sv'))
  } catch {
    return []
  }
}
