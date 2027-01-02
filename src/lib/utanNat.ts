// Det som sparas på telefonen så att packlistan går att öppna utan nät: turen, deltagarna, packlistan och vikterna för
// ens kommande turer. Bara den inloggades egna turer, och allt raderas vid utloggning, när ett annat konto loggar in,
// när man inte längre är med och när turen är slut. Alltid med sparas aldrig, bara antalet och summan av vikten.
//
// Bockarna som väntar på nät ligger för sig (…:bockar), så att de inte försvinner när turen är slut innan de är sparade.
import { glomAlltSett } from '@/lib/senastSett'
import { glomMinnet, UTKAST_PREFIX } from '@/lib/utkast'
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
  /**
   * Vikterna som inte går att räkna ur packlistan, i gram per deltagare. Maten har också delen av det som ingen bär än
   * och antalet vikter som saknas, som fattas i kopior från äldre versioner av appen.
   */
  vikter?: { mat: [string, number, number?, number?][] | null; privat: [string, number][] }
  /** Hur många saker man har i Alltid med, så att appen bara säger att de saknas när det finns några. */
  alltidMed?: number
}

/** En bock som ännu inte är sparad i databasen. */
export interface VantandeBock {
  nyckel: string
  turId: string
  deltagareId: string
  typ: 'rad' | 'alltid-med'
  /** Packraden, eller saken i Alltid med. */
  id: string
  /** Sakens namn. Sparas aldrig för Alltid med, som kan vara mediciner. */
  namn: string | null
  varde: boolean
  /** Det som var sparat innan man tryckte. Samma som varde när man har bockat i och ur igen. */
  fore?: boolean
}

const nyckel = (anvandarId: string, turId: string) => `${PREFIX}${anvandarId}:${turId}`
const BOCKAR = ':bockar'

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
    if (k?.startsWith(PREFIX) || k?.startsWith(UTKAST_PREFIX)) ut.push(k)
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
  if (slut(tur, idag)) return taBort(l, nyckel(anvandarId, tur.id))
  const forut = lasTur(l, anvandarId, tur.id)
  skriv(l, anvandarId, { ...forut, version: VERSION, tur, deltagare, hamtad: nu.toISOString() })
}

/** Sparar en del av en tur som redan är sparad, till exempel packlistan. Är turen inte sparad händer inget. */
export function sparaDel(l: Lagring | null, anvandarId: string, turId: string, del: Partial<Pick<SparadTur, 'lista' | 'vikter' | 'alltidMed'>>) {
  const forut = lasTur(l, anvandarId, turId)
  if (l && forut) skriv(l, anvandarId, { ...forut, ...del })
}

/** Raderar turen och bockarna som väntar, när man inte längre är med eller turen är borta. */
export function glomTur(l: Lagring | null, anvandarId: string, turId: string) {
  taBort(l, nyckel(anvandarId, turId))
  taBort(l, nyckel(anvandarId, turId) + BOCKAR)
}

function taBort(l: Lagring | null, k: string) {
  try {
    l?.removeItem(k)
  } catch {
    // Avstängd lagring har inget att ta bort.
  }
}

/** Raderar allt sparat, alla utkast (utkast.ts) och det man nyss såg (senastSett.ts), för alla konton. Vid utloggning. */
export function glomAllt(l: Lagring | null) {
  glomMinnet()
  glomAlltSett()
  glomDar(l, () => true)
}

/** Raderar det som andra konton har sparat på samma telefon. */
export function glomAndras(l: Lagring | null, anvandarId: string) {
  glomDar(l, (k) => !k.startsWith(`${PREFIX}${anvandarId}:`) && !k.startsWith(`${UTKAST_PREFIX}${anvandarId}:`))
}

/**
 * Raderar turerna man inte längre är med i och de som är slut. turer är alla ens turer i databasen. Bockar som väntar i
 * en tur som är slut ligger kvar tills de är sparade.
 */
export function behallBara(l: Lagring | null, anvandarId: string, turer: readonly string[], idag: string) {
  for (const s of sparadeTurer(l, anvandarId)) if (slut(s.tur, idag)) taBort(l, nyckel(anvandarId, s.tur.id))
  const mina = nyckel(anvandarId, '')
  glomDar(l, (k) => k.startsWith(mina) && !turer.includes(k.slice(mina.length).replace(BOCKAR, '')))
}

function lasBockar(l: Lagring, k: string): VantandeBock[] {
  try {
    const b: unknown = JSON.parse(l.getItem(k) ?? '[]')
    return Array.isArray(b) ? (b as VantandeBock[]).filter((x) => typeof x?.nyckel === 'string' && typeof x.varde === 'boolean') : []
  } catch {
    return []
  }
}

function skrivBockar(l: Lagring, k: string, bockar: readonly VantandeBock[]) {
  if (bockar.length === 0) return taBort(l, k)
  try {
    l.setItem(k, JSON.stringify(bockar))
  } catch {
    // Fullt eller avstängt. Då väntar bocken bara så länge appen är öppen.
  }
}

/** Bockarna som väntar på nät, i alla ens turer. */
export function lasVantande(l: Lagring | null, anvandarId: string): VantandeBock[] {
  if (!l || !anvandarId) return []
  try {
    const mina = nyckel(anvandarId, '')
    return nycklar(l).filter((k) => k.startsWith(mina) && k.endsWith(BOCKAR)).flatMap((k) => lasBockar(l, k))
  } catch {
    return []
  }
}

/** Lägger en bock i väntan på att den sparas. Den ersätter ett äldre tryck på samma ruta. */
export function laggTillVantande(l: Lagring | null, anvandarId: string, bock: VantandeBock) {
  if (!l || !anvandarId) return
  const k = nyckel(anvandarId, bock.turId) + BOCKAR
  const { nyckel: n, turId, deltagareId, typ, id, varde, fore } = bock
  const sparas: VantandeBock = { nyckel: n, turId, deltagareId, typ, id, namn: typ === 'rad' ? bock.namn : null, varde, fore }
  skrivBockar(l, k, [...lasBockar(l, k).filter((b) => b.nyckel !== n), sparas])
}

/** Tar bort en bock som inte väntar längre. Har man tryckt igen, till exempel i en annan flik, ligger det nya trycket kvar. */
export function taBortVantande(l: Lagring | null, anvandarId: string, bock: VantandeBock) {
  if (!l || !anvandarId) return
  const k = nyckel(anvandarId, bock.turId) + BOCKAR
  const forut = lasBockar(l, k)
  if (forut.length > 0) skrivBockar(l, k, forut.filter((b) => b.nyckel !== bock.nyckel || b.varde !== bock.varde))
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
