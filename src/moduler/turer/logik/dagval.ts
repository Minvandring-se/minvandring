// Ändra dagarna i en tur: skriva om en dag så att nästa dag följer med, stanna kvar på samma ställe, gå samma väg
// tillbaka och ta bort en dag. Rena funktioner utan karta och databas.
import { bytesrad, ledFor, etappkm, nyNotering, tomRad, vandTuren, type Bytesrad, type Delning } from '@/moduler/turer/logik/bytstuga'
import { arDagstur, arPlanerad, arVila, kanBokas, MAX_NOTERING, MAX_TEXT, nyDag, stannarKvar, type Etappdag, type Etappvarden } from '@/moduler/turer/logik/etapper'
import type { Punkt } from '@/moduler/turer/logik/karta'
import type { Etapp } from '@/lib/typer'
import { platsMedNamn, vagMellan, type Nat, type Vag } from '@/moduler/turer/logik/lednat'
import { MAX_DAGAR } from '@/moduler/turer/logik/ledplan'

/** Raderna att spara, och hur många dagar turen får när det ändras. */
export interface Turandring {
  rader: Bytesrad[]
  dagar?: number
  /** Dagar vars rad försvinner. */
  taBort?: number[]
}

const lika = (a: string | null | undefined, b: string | null | undefined) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase()

/** Det vi vet om vägen den dag man ändrar. Utan det sparas bara det man har skrivit. */
export interface Vagval {
  nat: Nat
  vag: Vag | null
  /** Lederna som går att söka på. */
  kanda: ReadonlySet<string>
  /** Där dagen slutar, om platsen finns på kartan. */
  slut: Punkt | null
}

/**
 * Dagen som man har skrivit den, och dagarna efter som hänger ihop med den: slutar dagen någon annanstans börjar nästa
 * dag där, och dagar man stannar kvar flyttar med. En dag som är ritad för hand behåller sin linje.
 */
export function dagrader(dagar: readonly Etappdag[], dag: number, varden: Etappvarden, val: Vagval | null): Bytesrad[] {
  const i = dagar.findIndex((d) => d.dag === dag)
  const etapp = dagar[i]?.etapp ?? null
  const forut = etapp ? bytesrad(etapp) : tomRad(dag)
  const ritad = !!forut.linje
  const flyttad = !lika(forut.fran, varden.fran) || !lika(forut.till, varden.till)
  const turens = forut.led ?? dagar[i - 1]?.etapp?.led ?? null
  const led = ritad ? forut.led : val?.vag ? (ledFor(val.vag, val.kanda, null) ?? val.vag.leder[0]?.slice(0, 120) ?? turens) : flyttad ? turens : forut.led
  const ut: Bytesrad[] = [{ ...forut, ...varden, notering: val && flyttad ? nyNotering(val.nat, varden.notering, val.vag) : varden.notering, led }]
  const gammal = forut.till
  if (!gammal || !varden.till || lika(gammal, varden.till)) return ut
  for (const d of dagar.slice(i + 1)) {
    const e = d.etapp
    if (d.efterTuren || !e || !lika(e.fran, gammal)) break
    if (stannarKvar(e)) {
      ut.push({ ...bytesrad(e), fran: varden.till, till: varden.till, ...(e.boende !== 'ingen' && { natt: varden.natt ?? varden.till, boende: varden.boende === 'ingen' ? 'annat' : varden.boende, bokad: false }) })
      continue
    }
    if (e.linje) {
      ut.push({ ...bytesrad(e), fran: varden.till })
      break
    }
    const fran = val && platsMedNamn(val.nat, varden.till, val.slut)
    const till = val && fran && platsMedNamn(val.nat, e.till, fran.punkt)
    const vag = val && fran && till ? vagMellan(val.nat, fran, till) : null
    ut.push({ ...bytesrad(e), fran: varden.till, km: etappkm(vag), ...(val && { notering: nyNotering(val.nat, e.notering, vag), led: ledFor(vag, val.kanda, e.led) }) })
    break
  }
  return ut
}

const sista = (dagar: readonly Etappdag[]) => dagar.filter((d) => !d.efterTuren && (arPlanerad(d.etapp) || d.etapp?.linje)).at(-1)?.dag ?? 0

/**
 * Natten där dagen slutar, när man inte har fyllt i någon eller åker hem den dagen. Boendet lämnas tomt, så att en egen
 * stuga inte ger en påminnelse om att boka.
 */
function medNatt(r: Bytesrad): Bytesrad {
  return r.boende && r.boende !== 'ingen' ? r : { ...r, natt: r.till, boende: null, bokad: false }
}

/** Raderna från och med en dag, flyttade ett antal dagar. Bokningar gäller ett datum, så de följer inte med. */
function flyttade(dagar: readonly Etappdag[], fran: number, steg: number): { rader: Bytesrad[]; bokningar: number[] } {
  const med = dagar.filter((d) => !d.efterTuren && d.dag >= fran && d.dag <= sista(dagar))
  return {
    rader: med.map((d) => ({ ...(d.etapp ? bytesrad(d.etapp) : tomRad(d.dag)), dag: d.dag + steg, bokad: false })),
    bokningar: med.filter((d) => d.etapp?.bokad).map((d) => d.dag),
  }
}

/** Hur många dagar till man kan stanna efter en dag. */
export function flestDagar(dagar: readonly Etappdag[]): number {
  return Math.max(0, MAX_DAGAR - sista(dagar))
}

/**
 * Man stannar kvar där dagen slutar ett antal dagar, och dagarna efter flyttas fram. Turen blir längre när dagarna inte
 * ryms. bokningar är dagarna vars bokning får ett nytt datum. null när dagen saknar plats eller turen blir för lång.
 */
export function stannaKvar(dagar: readonly Etappdag[], dag: number, antal: number): (Turandring & { bokningar: number[] }) | null {
  const etapp = dagar.find((d) => d.dag === dag)?.etapp
  if (!etapp?.till || antal < 1 || antal > flestDagar(dagar)) return null
  const slutar = dag === sista(dagar)
  const nu = medNatt(bytesrad(etapp))
  const kvar = Array.from({ length: antal }, (_, i): Bytesrad => ({
    ...tomRad(dag + 1 + i),
    fran: etapp.till,
    till: etapp.till,
    ...(slutar && i === antal - 1 && etapp.boende === 'ingen' ? { boende: 'ingen' } : { natt: nu.natt, boende: nu.boende }),
  }))
  const { rader, bokningar } = flyttade(dagar, dag + 1, antal)
  return { rader: [nu, ...kvar, ...rader], bokningar, dagar: Math.max(dagar.filter((d) => !d.efterTuren).length, sista(dagar) + antal) }
}

/** Det man gör den nya dagen: går vidare och planerar den sen, vilar eller gör en dagstur från samma plats. */
export type Dagsort = 'vidare' | 'vila' | 'dagstur'

/** Platsen man vaknar på den dag som läggs in, eller null när den inte är känd. start är turens startpunkt. */
export function platsenFore(dagar: readonly Etappdag[], plats: number, start: string | null): string | null {
  if (plats > 1) return dagar.find((d) => d.dag === plats - 1)?.etapp?.till ?? null
  return dagar[0]?.etapp?.fran ?? (start?.trim().slice(0, MAX_TEXT) || null)
}

/**
 * Lägger in en ny dag var som helst i turen. plats är dagens nummer, och dagarna från och med den flyttas en dag fram.
 * Turen blir alltid en dag längre. bokningar är dagarna vars bokning får ett nytt datum. null när turen är full, eller
 * när en vilodag eller dagstur saknar en plats att utgå från.
 */
export function laggInDag(
  dagar: readonly Etappdag[],
  plats: number,
  val: { sort: Dagsort; km?: number | null; mal?: string },
  start: string | null,
): (Turandring & { bokningar: number[] }) | null {
  const antal = dagar.filter((d) => !d.efterTuren).length
  if (!nyDag(dagar) || plats < 1 || plats > antal + 1) return null
  const { rader, bokningar } = flyttade(dagar, plats, 1)
  const resten = { bokningar, dagar: antal + 1 }
  // Raden som låg på dagens plats finns kvar i databasen tills den tas bort.
  if (val.sort === 'vidare') return { rader, ...resten, taBort: dagar.some((d) => d.dag === plats && d.etapp) ? [plats] : [] }
  const har = platsenFore(dagar, plats, start)
  if (!har || (val.sort === 'dagstur' && !val.km)) return null
  const forra = dagar.find((d) => d.dag === plats - 1)?.etapp ?? null
  const nu = forra && medNatt(bytesrad(forra))
  const hem = forra?.boende === 'ingen' && plats - 1 === sista(dagar)
  const mal = val.mal?.trim()
  const ny: Bytesrad = {
    ...tomRad(plats),
    fran: har,
    till: har,
    ...(hem ? { boende: 'ingen' } : { natt: nu ? nu.natt : har, boende: nu?.boende ?? null }),
    ...(val.sort === 'dagstur' && { km: val.km ?? null, notering: mal ? `Dagstur till ${mal}`.slice(0, MAX_NOTERING) : null }),
  }
  return { rader: [...(nu ? [nu] : []), ny, ...rader], ...resten }
}

/**
 * Delar en dag i två, med natten i en stuga på vägen. Dagarna efter flyttas en dag fram, och turen blir en dag längre.
 * bokningar är dagarna vars bokning får ett nytt datum. null när turen är full.
 */
export function delaDag(nat: Nat, dagar: readonly Etappdag[], dag: number, { plats, forst, sedan }: Delning, kanda: ReadonlySet<string>): (Turandring & { bokningar: number[] }) | null {
  const etapp = dagar.find((d) => d.dag === dag)?.etapp
  if (!etapp || !nyDag(dagar)) return null
  const ort = plats.ort.slice(0, MAX_TEXT)
  const resten = flyttade(dagar, dag + 1, 1)
  return {
    rader: [
      { ...tomRad(dag), fran: etapp.fran, till: ort, km: etappkm(forst), natt: plats.namn.slice(0, MAX_TEXT), boende: 'stuga', notering: nyNotering(nat, null, forst), led: ledFor(forst, kanda, etapp.led) },
      // Egna ord om dagen hör ihop med platsen den slutar på.
      { ...bytesrad(etapp), dag: dag + 1, fran: ort, km: etappkm(sedan), bokad: false, notering: nyNotering(nat, etapp.notering, sedan), led: ledFor(sedan, kanda, etapp.led), linje: null },
      ...resten.rader,
    ],
    bokningar: [...(etapp.bokad ? [dag] : []), ...resten.bokningar],
    dagar: dagar.filter((d) => !d.efterTuren).length + 1,
  }
}

/** Byter stuga, och delar sedan dagen eller nästa dag i två. */
export function bytOchDela(nat: Nat, dagar: readonly Etappdag[], byte: readonly Bytesrad[], dag: number, delning: Delning, kanda: ReadonlySet<string>): (Turandring & { bokningar: number[] }) | null {
  const bytt = dagar.map((d) => {
    const rad = byte.find((r) => r.dag === d.dag)
    return rad && d.etapp ? { ...d, etapp: { ...d.etapp, ...rad } } : d
  })
  const delad = delaDag(nat, bytt, dag, delning, kanda)
  return delad && { ...delad, rader: [...byte.filter((r) => !delad.rader.some((d) => d.dag === r.dag)), ...delad.rader] }
}

/** Dagarna hem igen, samma väg, efter den sista planerade dagen. Vilodagar och dagsturer gör man inte om. */
export function sammaVagTillbaka(dagar: readonly Etappdag[]): Turandring | null {
  const slut = sista(dagar)
  const gar = dagar.filter((d) => !d.efterTuren && d.dag <= slut && !arVila(d.etapp) && !arDagstur(d.etapp))
  const ut = dagar.find((d) => d.dag === slut)?.etapp
  const start = gar[0]?.etapp?.fran
  if (!ut?.till || !start || lika(ut.till, start) || gar.some((d) => !d.etapp) || slut + gar.length > MAX_DAGAR) return null
  const hem = vandTuren(gar.map((d, i) => ({ ...d, dag: i + 1, etapp: { ...d.etapp!, dag: i + 1, bokad: false } }))).rader.map((r) => ({ ...r, dag: r.dag + slut }))
  hem[hem.length - 1] = { ...hem[hem.length - 1], natt: null, boende: 'ingen' }
  return { rader: [medNatt(bytesrad(ut)), ...hem], dagar: Math.max(dagar.filter((d) => !d.efterTuren).length, slut + gar.length) }
}

/**
 * Tar bort en vilodag, en dagstur eller en dag utan något planerat, och flyttar dagarna efter en dag tidigare. En dag man
 * går vidare tas inte bort så, eftersom vägen då inte hänger ihop.
 */
export function utanDag(dagar: readonly Etappdag[], dag: number): (Turandring & { bokningar: number[] }) | null {
  const d = dagar.find((d) => d.dag === dag)
  const slut = sista(dagar)
  const antal = dagar.filter((d) => !d.efterTuren).length
  if (!d || d.efterTuren || antal < 2) return null
  if (dag > slut) return { rader: [], bokningar: [], taBort: d.etapp ? [dag] : [], dagar: antal - 1 }
  const tom = !arPlanerad(d.etapp) && !d.etapp?.linje
  if (!tom && !arVila(d.etapp) && !arDagstur(d.etapp)) return null
  const sistaVila = d.etapp
  const forra = dagar.find((d) => d.dag === dag - 1)?.etapp
  const { rader, bokningar } = flyttade(dagar, dag + 1, -1)
  // Var det sista dagen, och man åkte hem den dagen, åker man nu hem dagen före.
  if (dag === slut && sistaVila?.boende === 'ingen' && forra) rader.push({ ...bytesrad(forra), natt: null, boende: 'ingen', bokad: false })
  return { rader, bokningar, taBort: [slut], ...((tom || slut === antal) && { dagar: antal - 1 }) }
}

/** Dagarna man går, som en kortare tur kan börja eller sluta med. Vilodagar och dagsturer hör till dagen före. */
export const gangdagar = (dagar: readonly Etappdag[]): Etappdag[] => dagar.filter((d) => !d.efterTuren && d.etapp?.fran && d.etapp.till && !arVila(d.etapp) && !arDagstur(d.etapp))

/**
 * En kortare bit av turen: dagarna från forst till sist blir kvar och de andra tas bort. flyttas är bokade nätter som får
 * ett nytt datum, och avbokas bokade nätter som inte längre är med. Båda är dagarnas nummer innan turen kortas. null när
 * dagarna inte finns eller när inget ändras.
 */
export function kortaTuren(dagar: readonly Etappdag[], forst: number, sist: number): (Turandring & { dagar: number; flyttas: number[]; avbokas: number[] }) | null {
  const slut = sista(dagar)
  const antal = sist - forst + 1
  if (forst < 1 || sist > slut || antal < 1 || antal === slut) return null
  const steg = 1 - forst
  const bokade = dagar.filter((d) => !d.efterTuren && d.etapp?.bokad).map((d) => d.dag)
  const rader = dagar
    .filter((d) => d.dag >= forst && d.dag <= sist)
    .map((d): Bytesrad => {
      const rad = { ...(d.etapp ? bytesrad(d.etapp) : tomRad(d.dag)), dag: d.dag + steg }
      // Sista dagen åker man hem, om turen inte redan slutade där.
      if (d.dag === sist && sist < slut) return { ...rad, natt: null, boende: 'ingen', bokad: false }
      return steg === 0 ? rad : { ...rad, bokad: false }
    })
  return {
    rader,
    taBort: dagar.filter((d) => d.etapp && d.dag > antal && d.dag <= slut).map((d) => d.dag),
    dagar: antal,
    flyttas: steg === 0 ? [] : bokade.filter((d) => d >= forst && (d < sist || (d === sist && sist === slut))),
    avbokas: bokade.filter((d) => d < forst || (d >= sist && sist < slut)),
  }
}

/** Boendet som passar platsen, för fälten i formuläret. */
export function nattVid(plats: { namn: string; typ: string } | null): Pick<Etappvarden, 'natt' | 'boende'> {
  if (!plats || plats.typ === 'ort') return { natt: null, boende: null }
  const boende = plats.typ === 'stuga' ? 'stuga' : plats.typ === 'annat' ? 'annat' : 'talt'
  return { natt: plats.namn.slice(0, MAX_TEXT), boende }
}

/** Det man ändrar i sovrutan. Utan natt står namnet kvar. */
export interface Nattval {
  boende: 'stuga' | 'talt' | 'annat'
  bokad: boolean
  natt?: string | null
}

/** Dagen och dagarna efter som man stannar kvar och sover på samma sätt, så att en vistelse väljs på en gång. */
export function vistelsen(dagar: readonly Etappdag[], dag: number): Etapp[] {
  const i = dagar.findIndex((d) => d.dag === dag)
  const forsta = dagar[i]?.etapp
  if (!forsta) return []
  const ut = [forsta]
  for (const d of dagar.slice(i + 1)) {
    const e = d.etapp
    if (d.efterTuren || !e || !(arVila(e) || arDagstur(e)) || !lika(e.till, forsta.till) || e.boende !== forsta.boende || (e.natt ?? null) !== (forsta.natt ?? null)) break
    ut.push(e)
  }
  return ut
}

/** Raderna att spara när man väljer hur man sover en natt. Bara stuga och annat boende kan vara bokat. */
export function nattrader(dagar: readonly Etappdag[], dag: number, val: Nattval): Bytesrad[] {
  const natt = val.natt === undefined ? undefined : val.natt?.trim().slice(0, MAX_TEXT) || null
  return vistelsen(dagar, dag).map((e) => ({ ...bytesrad(e), boende: val.boende, bokad: kanBokas(val.boende) && val.bokad, ...(natt !== undefined && { natt }) }))
}
