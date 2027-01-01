// Ändra en planerad tur i etappvyn: byta stugan där en dag slutar, med vägen dit och vidare, och vända hela turen.
// Rena funktioner utan karta och databas.
import { arPlanerad, kmFran, MAX_KM, MAX_NOTERING, MAX_TEXT, stannarKvar, type Etappdag } from '@/moduler/turer/logik/etapper'
import { avstandKm, kmForLinje, type Dagslinje, type Punkt } from '@/moduler/turer/logik/karta'
import { avstandFran, platsMedNamn, platsVid, vagMellan, type Nat, type Natplats, type Vag } from '@/moduler/turer/logik/lednat'
import { farUtanLed } from '@/moduler/turer/logik/utanledfakta'
import type { Etapp, Tur } from '@/lib/typer'

/** Så långt går man högst på en dag när man letar efter en annan stuga. */
export const MAX_DAG_KM = 35
/** Så långt bort, fågelvägen, får en stuga ligga som ingen led går till. */
const MAX_UTAN_LED_KM = 20

/** En rad att spara. Alla rader i samma sparning har alla fält, eftersom databasen annars tömmer dem som saknas. */
export type Bytesrad = Pick<Etapp, 'dag' | 'fran' | 'till' | 'natt' | 'boende' | 'bokad' | 'notering' | 'linje' | 'led'> & { km: number | null }

export interface Stugval {
  id: string
  plats: Natplats
  /** Dagen om man väljer stugan. */
  vag: Vag
  /** Nästa dag om man väljer stugan. null när ingen led går dit, och utelämnad när det inte finns någon nästa dag. */
  nasta?: Vag | null
  /** Ingen led går dit på en dag. vag är då bara fågelvägen, och dagen måste ritas för hand. */
  utanLed?: true
}

export interface Bytesval {
  fran: Natplats
  /** Där dagen slutar nu. */
  nu: Natplats
  /** Där nästa dag slutar. */
  nasta: Natplats | null
  val: Stugval[]
}

/** Dagarna man stannar kvar, eller gör en dagstur, där dagen slutar, direkt efter den. */
export function vilodagarEfter(dagar: readonly Etappdag[], dag: number): Etappdag[] {
  const ut: Etappdag[] = []
  for (let n = dag + 1; ; n++) {
    const d = dagar.find((d) => d.dag === n)
    if (!d || d.efterTuren || !stannarKvar(d.etapp)) return ut
    ut.push(d)
  }
}

/** Nästa dag man går, om den har något ifyllt. Dagar man stannar kvar räknas inte. */
export function nastaDag(dagar: readonly Etappdag[], dag: number): Etappdag | null {
  const d = dagar.find((d) => d.dag === dag + 1 + vilodagarEfter(dagar, dag).length)
  return d && !d.efterTuren && arPlanerad(d.etapp) ? d : null
}

/** Om dagens slut går att byta: dagen finns på kartan och varken den eller nästa dag är ritad för hand. */
export function garAttByta(dagar: readonly Etappdag[], linjer: readonly Dagslinje[], dag: number): boolean {
  const d = dagar.find((d) => d.dag === dag)
  return !!d?.etapp?.till && !d.efterTuren && !stannarKvar(d.etapp) && !d.etapp.linje && !nastaDag(dagar, dag)?.etapp?.linje && linjer.some((l) => l.dag.dag === dag)
}

function platsFor(nat: Nat, namn: string | null | undefined, punkt: Punkt): Natplats {
  const p = platsMedNamn(nat, namn, punkt)
  return p && avstandKm(p.punkt, punkt) < 3 ? p : platsVid(nat, namn ?? 'platsen', punkt)
}

/** Stugorna man kan gå till på dagen i stället, närmast den man har valt först. */
export function bytesval(nat: Nat, dagar: readonly Etappdag[], linjer: readonly Dagslinje[], dag: number): Bytesval | null {
  const linje = linjer.find((l) => l.dag.dag === dag)
  const etapp = dagar.find((d) => d.dag === dag)?.etapp
  if (!linje || !etapp) return null
  const fran = platsFor(nat, etapp.fran, linje.linje[0])
  const nu = platsFor(nat, etapp.till, linje.linje[linje.linje.length - 1])
  const efter = nastaDag(dagar, dag)
  const nastaLinje = efter && linjer.find((l) => l.dag.dag === efter.dag)
  const nasta = efter?.etapp?.till ? (nastaLinje ? platsFor(nat, efter.etapp.till, nastaLinje.linje[nastaLinje.linje.length - 1]) : platsMedNamn(nat, efter.etapp.till, nu.punkt)) : null
  const [avFran, avNasta] = [avstandFran(nat, fran, MAX_DAG_KM + 10), nasta && avstandFran(nat, nasta, 100)]
  const val = nat.platser
    .filter((p) => p !== fran && p !== nu && p.ort !== nu.ort && avstandKm(p.punkt, fran.punkt) <= MAX_DAG_KM)
    .flatMap((plats): Stugval[] => {
      const led = vagMellan(nat, fran, plats, avFran)
      if (led && led.langd < 1) return []
      const utanLed = !led || led.langd > MAX_DAG_KM
      const rakt = avstandKm(fran.punkt, plats.punkt)
      if (utanLed && (plats.sort !== 'stuga' || rakt < 1 || rakt > MAX_UTAN_LED_KM || !farUtanLed(fran.ort, plats.ort))) return []
      const vag: Vag = utanLed ? { linje: [fran.punkt, plats.punkt], km: [0, rakt], langd: rakt, profil: null, leder: [], hinder: [], texter: [] } : led
      const id = plats.punkt.join()
      const mark = utanLed ? { utanLed } : {}
      if (!efter) return [{ id, plats, vag, ...mark }]
      // Är det nästa dags mål man väljer finns det inget kvar att gå den dagen.
      return [{ id, plats, vag, ...mark, nasta: nasta && plats !== nasta ? vand(vagMellan(nat, nasta, plats, avNasta!)) : null }]
    })
    .sort((a, b) => avstandKm(a.plats.punkt, nu.punkt) - avstandKm(b.plats.punkt, nu.punkt))
  return { fran, nu, nasta, val }
}

/** Längre än så är en lång dag, och då föreslår appen att man delar upp den. */
export const LANG_DAG_KM = 25
/** Så mycket längre får vägen bli när man sover någonstans på vägen. */
const MAX_OMVAG = 1.1
/** Så långt går man minst på var och en av dagarna, och så mycket kortare måste den längsta av dem bli. */
const MINST_KM = 4
/** Så många stugor att välja mellan. */
const MAX_DELNINGAR = 6

/** En stuga på vägen en lång dag, och de två dagarna om man sover där. */
export interface Delning {
  plats: Natplats
  forst: Vag
  sedan: Vag
}

/** Stugorna på vägen en lång dag, den som delar dagen jämnast först. Tom när dagen inte är lång eller ingen stuga passar. */
export function delningar(nat: Nat, fran: Natplats, till: Natplats, langd: number): Delning[] {
  if (langd <= LANG_DAG_KM) return []
  const max = langd * MAX_OMVAG
  const [avFran, avTill] = [avstandFran(nat, fran, max), avstandFran(nat, till, max)]
  const langst = (d: Delning) => Math.max(d.forst.langd, d.sedan.langd)
  return nat.platser
    .filter((p) => p.sort === 'stuga' && p.ort !== fran.ort && p.ort !== till.ort && avstandKm(p.punkt, fran.punkt) + avstandKm(p.punkt, till.punkt) <= max)
    .flatMap((plats): Delning[] => {
      const forst = vagMellan(nat, fran, plats, avFran)
      const sedan = vand(vagMellan(nat, till, plats, avTill))
      if (!forst || !sedan || forst.langd + sedan.langd > max || Math.min(forst.langd, sedan.langd) < MINST_KM) return []
      return [{ plats, forst, sedan }]
    })
    .filter((d) => langst(d) <= langd - MINST_KM)
    .sort((a, b) => langst(a) - langst(b))
    .slice(0, MAX_DELNINGAR)
}

/** Dagens början och slut i nätet, för en dag som finns på kartan. */
export function dagensPlatser(nat: Nat, { dag: { etapp }, linje }: Dagslinje): { fran: Natplats; till: Natplats } {
  return { fran: platsFor(nat, etapp?.fran, linje[0]), till: platsFor(nat, etapp?.till, linje[linje.length - 1]) }
}

/** Samma väg åt andra hållet. Nästa dag räknas från sitt mål, så att en sökning räcker till alla stugor. */
function vand(vag: Vag | null): Vag | null {
  if (!vag) return null
  return {
    ...vag,
    linje: vag.linje.toReversed(),
    km: vag.km.toReversed().map((k) => Math.max(0, vag.km[vag.km.length - 1] - k)),
    profil: vag.profil && { ...vag.profil, hojder: vag.profil.hojder.toReversed(), upp: vag.profil.ner, ner: vag.profil.upp },
    texter: vag.texter.toReversed().map((t) => ({ ...t, fran: t.till, till: t.fran })),
  }
}

/** Km fågelvägen när leden går en lång omväg, annars null. */
export function omvag({ linje, langd }: Vag): number | null {
  const rakt = avstandKm(linje[0], linje[linje.length - 1])
  return langd > 15 && langd > rakt * 2 ? rakt : null
}

/** Dagarna att spara när man har ritat vägen till stugan själv. */
export function ritaderader(rader: readonly Bytesrad[], linje: Punkt[]): Bytesrad[] {
  const km = kmForLinje(linje)
  return rader.map((r, i) => (i === 0 ? { ...r, km, linje } : r))
}

export function bytesrad(e: Etapp): Bytesrad {
  const { dag, fran, till, natt, boende, bokad, notering, linje, led } = e
  return { dag, fran, till, natt, boende, bokad, notering, linje, led, km: kmFran(e.km) }
}

export const tomRad = (dag: number): Bytesrad => ({ dag, fran: null, till: null, natt: null, boende: null, bokad: false, notering: null, linje: null, led: null, km: null })

/** Raderna som de är nu, för att kunna ångra. */
export function raderNu(dagar: readonly Etappdag[], rader: readonly Bytesrad[]): Bytesrad[] {
  return rader.map((r) => {
    const e = dagar.find((d) => d.dag === r.dag)?.etapp
    return e ? bytesrad(e) : tomRad(r.dag)
  })
}

/** Km i etappen: en decimal och aldrig mer än databasen tar emot. */
export const etappkm = (vag: Vag | null | undefined) => (vag && vag.langd >= 0.05 ? Math.min(MAX_KM, Math.round(vag.langd * 10) / 10) : null)

/** Leden som sparas på dagen: den man går längst på av dem som går att söka på, helst en som turen redan följer. */
export function ledFor(vag: Vag | null | undefined, kanda: ReadonlySet<string>, turens: string | null): string | null {
  if (!vag) return null
  return vag.leder.find((l) => kanda.has(l)) ?? turens
}

/** Anteckningen efter bytet: egna ord står kvar, och texter om båtar kommer från den nya vägen. */
export function nyNotering(nat: Nat, notering: string | null, vag: Vag | null | undefined): string | null {
  const texter = nat.planer.flatMap((p) => p.hinder.map((h) => h.text))
  if (notering && texter.reduce((t, h) => t.replaceAll(h, ''), notering).trim() !== '') return notering
  return vag && vag.hinder.length > 0 ? vag.hinder.map((h) => h.text).join(' ').slice(0, MAX_NOTERING) : null
}

/** Dagen och nästa dag efter bytet. Bokningen gällde den förra stugan, så den följer inte med. */
export function bytesrader(nat: Nat, dagar: readonly Etappdag[], dag: number, val: Stugval, kanda: ReadonlySet<string>): Bytesrad[] {
  const etapp = dagar.find((d) => d.dag === dag)!.etapp!
  const sover = etapp.boende !== 'ingen'
  const ort = val.plats.ort.slice(0, MAX_TEXT)
  const ut: Bytesrad[] = [
    {
      ...bytesrad(etapp),
      till: ort,
      km: etappkm(val.vag),
      natt: sover ? val.plats.namn.slice(0, MAX_TEXT) : null,
      boende: sover ? (val.plats.sort === 'stuga' ? 'stuga' : 'annat') : 'ingen',
      bokad: false,
      notering: nyNotering(nat, etapp.notering, val.vag),
      led: ledFor(val.vag, kanda, etapp.led),
      linje: null,
    },
  ]
  for (const { etapp: vila } of vilodagarEfter(dagar, dag)) {
    ut.push({ ...bytesrad(vila!), fran: ort, till: ort, ...(vila!.boende !== 'ingen' && { natt: val.plats.namn.slice(0, MAX_TEXT), boende: val.plats.sort === 'stuga' ? 'stuga' : 'annat', bokad: false }) })
  }
  const efter = nastaDag(dagar, dag)?.etapp
  if (efter) ut.push({ ...bytesrad(efter), fran: ort, km: etappkm(val.nasta), notering: nyNotering(nat, efter.notering, val.nasta), led: ledFor(val.nasta, kanda, efter.led), linje: null })
  return ut
}

/** Raderna när turen går åt andra hållet, och nätterna vars bokning man måste göra om (dagarnas nummer före bytet). */
export function vandTuren(dagar: readonly Etappdag[]): { rader: Bytesrad[]; bokningar: number[] } {
  const iTuren = dagar.filter((d) => !d.efterTuren)
  const forst = iTuren.findIndex((d) => arPlanerad(d.etapp) || d.etapp?.linje)
  const sist = iTuren.findLastIndex((d) => arPlanerad(d.etapp) || d.etapp?.linje)
  if (forst < 0) return { rader: [], bokningar: [] }
  const med = iTuren.slice(forst, sist + 1)
  const n = med.length
  const bokningar = med.filter((d) => d.etapp?.bokad).map((d) => d.dag)
  const rader = med.map(({ dag }, i): Bytesrad => {
    // Dagen som gick samma väg förut, och natten före den, som nu blir natten efter.
    const j = n - 1 - i
    const e = med[j].etapp
    const natt = j > 0 ? med[j - 1].etapp : null
    const sista = i === n - 1
    const samma = !sista && j - 1 === i && !!natt?.bokad
    if (samma) bokningar.splice(bokningar.indexOf(med[i].dag), 1)
    return {
      dag,
      // En dag utan etapp är inte planerad efteråt heller.
      fran: e ? (e.till ?? med[j + 1]?.etapp?.fran ?? null) : null,
      till: e ? (e.fran ?? natt?.till ?? null) : null,
      km: kmFran(e?.km),
      natt: natt?.natt ?? null,
      boende: sista ? (med[n - 1].etapp?.boende === 'ingen' ? 'ingen' : null) : (natt?.boende ?? null),
      bokad: samma,
      notering: e?.notering ?? null,
      led: e?.led ?? null,
      linje: e?.linje ? e.linje.toReversed() : null,
    }
  })
  return { rader, bokningar }
}

/** Turens startpunkt och destination när turen vänds: byter plats när de är där turen började och slutade. */
export function vandaPlatser(tur: Pick<Tur, 'startpunkt' | 'destination'>, rader: readonly Bytesrad[]): Partial<Pick<Tur, 'startpunkt' | 'destination'>> {
  const [borjan, slut] = [rader[0]?.fran, rader.at(-1)?.till]
  const heter = (a: string | null, b: string | null | undefined) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase()
  return {
    ...(borjan && heter(tur.startpunkt, slut) ? { startpunkt: borjan } : {}),
    ...(slut && heter(tur.destination, borjan) ? { destination: slut } : {}),
  }
}
