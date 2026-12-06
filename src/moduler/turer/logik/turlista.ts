import { dagarFran, dagarMellan, KORTA_MANADER, laggTillDagar, MANADER } from '@/lib/datum'
import { uppraknade } from '@/lib/texter'
// Logik för listan Mina turer: vilken tur som är nästa, hur turerna delas upp, datumtext och bild.
// Datum är ISO-strängar (YYYY-MM-DD), som i databasen.

export interface TurIListan {
  id: string
  namn: string
  avresa: string | null
  hemkomst: string | null
  /** null tills någon har angett antalet dagar. */
  dagar: number | null
  skapad: string
}

export type Lage = 'pagar' | 'kommande' | 'tidigare'

/** Dagens datum som YYYY-MM-DD i användarens tidszon. */
export function lokaltDatum(d: Date = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dag = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${dag}`
}

/** Sista dagen på turen: hemkomsten, annars räknat från avresan och antal dagar (en dag om det inte är angett). null utan avresa. */
export function sistaDag(tur: Pick<TurIListan, 'avresa' | 'hemkomst' | 'dagar'>): string | null {
  if (!tur.avresa) return null
  if (tur.hemkomst && tur.hemkomst >= tur.avresa) return tur.hemkomst
  return laggTillDagar(tur.avresa, Math.max(1, tur.dagar ?? 1) - 1)
}

/** Pågår turen, ligger den framför eller bakom oss? Turer utan datum räknas som kommande. */
export function lage(tur: Pick<TurIListan, 'avresa' | 'hemkomst' | 'dagar'>, idag: string): Lage {
  const slut = sistaDag(tur)
  if (!tur.avresa || !slut) return 'kommande'
  if (slut < idag) return 'tidigare'
  if (tur.avresa <= idag) return 'pagar'
  return 'kommande'
}

/**
 * Delar upp turerna. Nästa är en pågående tur i första hand, annars den närmaste kommande med datum,
 * annars den senast skapade utan datum. Kommande: med datum i tidsordning, sedan de utan datum (nyast först).
 * Tidigare: senast avslutade först.
 */
export function delaUppTurer<T extends TurIListan>(turer: readonly T[], idag: string): { nasta: T | null; kommande: T[]; tidigare: T[] } {
  const nyastForst = (a: T, b: T) => b.skapad.localeCompare(a.skapad)
  const pagar = turer.filter((t) => lage(t, idag) === 'pagar').sort((a, b) => a.avresa!.localeCompare(b.avresa!))
  const medDatum = turer.filter((t) => lage(t, idag) === 'kommande' && t.avresa).sort((a, b) => a.avresa!.localeCompare(b.avresa!))
  const utanDatum = turer.filter((t) => !t.avresa).sort(nyastForst)
  const tidigare = turer.filter((t) => lage(t, idag) === 'tidigare').sort((a, b) => sistaDag(b)!.localeCompare(sistaDag(a)!))

  const ordning = [...pagar, ...medDatum, ...utanDatum]
  const nasta = ordning[0] ?? null
  return { nasta, kommande: ordning.slice(1), tidigare }
}

function delar(iso: string, kort: boolean) {
  const [ar, manad, dag] = iso.split('-').map(Number)
  return { ar, manad: (kort ? KORTA_MANADER : MANADER)[manad - 1], dag }
}

/**
 * "12–16 augusti 2027", "30 juli till 3 augusti 2027", "Från 12 augusti 2027" eller "Inget datum". Med kort står
 * månaden förkortad ("22–30 dec 2026").
 */
export function datumIntervall(avresa: string | null, hemkomst: string | null, kort = false): string {
  if (!avresa) return 'Inget datum'
  const a = delar(avresa, kort)
  if (!hemkomst || hemkomst < avresa) return `Från ${a.dag} ${a.manad} ${a.ar}`
  const h = delar(hemkomst, kort)
  if (hemkomst === avresa) return `${a.dag} ${a.manad} ${a.ar}`
  if (a.ar === h.ar && a.manad === h.manad) return `${a.dag}–${h.dag} ${h.manad} ${h.ar}`
  if (a.ar === h.ar) return `${a.dag} ${a.manad} till ${h.dag} ${h.manad} ${h.ar}`
  return `${a.dag} ${a.manad} ${a.ar} till ${h.dag} ${h.manad} ${h.ar}`
}

/** "3 deltagare", "3 deltagare och 1 hund", "1 deltagare och 2 hundar". */
export function deltagareText(deltagare: readonly { typ: 'person' | 'hund' }[]): string {
  const personer = deltagare.filter((d) => d.typ === 'person').length
  const hundar = deltagare.length - personer
  const text = `${personer} deltagare`
  if (hundar === 0) return text
  return `${text} och ${hundar} ${hundar === 1 ? 'hund' : 'hundar'}`
}

/** Bilderna i public/hero som turerna kan få. Gruppbilden är inte med, den ska bort från sajten. */
export const TURBILDER = ['2-sommarfjall', '3-utsikt', '4-kust', '5-norrsken'] as const

/** En bild per tur, vald utifrån id så att samma tur alltid får samma bild. */
export function bildForTur(id: string): (typeof TURBILDER)[number] {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return TURBILDER[(h >>> 0) % TURBILDER.length]
}

/**
 * Raden med datum under turens namn: "12–16 augusti 2027, 5 vandringsdagar".
 * Utan avresa står "Inget datum", med längden efter om någon har angett den: "Inget datum, 3 vandringsdagar".
 * Vandringsdagar, inte dagar: samma tal som Vandringsdagar i turens huvud, och reservdagarna räknas inte in.
 */
export function datumrad(tur: Pick<TurIListan, 'avresa' | 'hemkomst' | 'dagar'>): string {
  const datum = datumIntervall(tur.avresa, tur.hemkomst)
  return tur.dagar === null ? datum : `${datum}, ${tur.dagar} ${tur.dagar === 1 ? 'vandringsdag' : 'vandringsdagar'}`
}

/** Texten som visas när en uppgift om turen inte är ifylld. */
export const INTE_ANGETT = 'Inte angett'

/** Antalet vandringsdagar i turens uppgifter: "5", eller "Inte angett" när ingen har angett det. */
export function dagarVarde(dagar: number | null): string {
  return dagar === null ? INTE_ANGETT : String(dagar)
}

/** Värdet i ett sifferfält: ett heltal, eller null när fältet är tomt eller inte är ett tal. */
export function antalFranFalt(text: string): number | null {
  if (text.trim() === '') return null
  const tal = Number(text)
  return Number.isFinite(tal) ? Math.round(tal) : null
}

/**
 * Avsnittet under nästa tur. Visas bara när det finns fler turer än den som redan syns i det stora kortet.
 * Fliken Tidigare är förvald när det inte finns några kommande turer.
 */
export function flerTurer(kommande: number, tidigare: number): { visa: boolean; forvald: 'kommande' | 'tidigare' } {
  return { visa: kommande + tidigare > 0, forvald: kommande === 0 && tidigare > 0 ? 'tidigare' : 'kommande' }
}

/**
 * Hur långt det är kvar till turen, eller hur långt den har kommit:
 * "I dag", "I morgon", "Om 15 dagar" eller "Pågår nu, dag 2 av 3".
 * null när turen saknar datum eller redan är över. Är längden okänd under en pågående tur står bara "Pågår nu".
 */
export function nedrakning(tur: Pick<TurIListan, 'avresa' | 'hemkomst' | 'dagar'>, idag: string): string | null {
  const slut = sistaDag(tur)
  if (!tur.avresa || !slut || slut < idag) return null
  const kvar = dagarFran(idag, tur.avresa)
  if (kvar === 0) return 'I dag'
  if (kvar === 1) return 'I morgon'
  if (kvar > 1) return `Om ${kvar} dagar`
  // Turen pågår. Längden är känd när det finns en hemkomst eller ett antal dagar.
  const kandLangd = (tur.hemkomst !== null && tur.hemkomst >= tur.avresa) || tur.dagar !== null
  if (!kandLangd) return 'Pågår nu'
  return `Pågår nu, dag ${1 - kvar} av ${dagarFran(tur.avresa, slut) + 1}`
}

/**
 * Kort text för sidomenyns lista Dina turer: "I dag", "I morgon", "Om 9 dagar", "Pågår" eller "Inget datum".
 * null för turer som är över.
 */
export function kortNedrakning(tur: Pick<TurIListan, 'avresa' | 'hemkomst' | 'dagar'>, idag: string): string | null {
  if (!tur.avresa) return 'Inget datum'
  const text = nedrakning(tur, idag)
  if (!text) return null
  return text.startsWith('Pågår') ? 'Pågår' : text
}

/**
 * Etiketten i turens huvud: "Avfärd om 12 dagar", "Avfärd i morgon", "Avfärd i dag" eller "Pågår nu, dag 2 av 3".
 * null när turen saknar datum eller redan är över.
 */
export function avfardEtikett(tur: Pick<TurIListan, 'avresa' | 'hemkomst' | 'dagar'>, idag: string): string | null {
  const text = nedrakning(tur, idag)
  if (!text) return null
  if (text.startsWith('Pågår')) return text
  return `Avfärd ${text[0].toLowerCase()}${text.slice(1)}`
}

/**
 * Deltagarnas namn i en mening: "Oscar", "Oscar och Anna" eller "Oscar, Anna och Rex".
 * Högst fyra namn, sedan "och 3 till".
 */
export function deltagarNamn(deltagare: readonly { namn: string }[], max = 4): string {
  const namn = deltagare.map((d) => d.namn.trim()).filter(Boolean)
  if (namn.length === 0) return ''
  if (namn.length > max) return `${namn.slice(0, max).join(', ')} och ${namn.length - max} till`
  return uppraknade(namn)
}

/**
 * Hälsningen under rubriken Mina turer. När kortet för nästa tur visas räcker "Hej Oscar!",
 * eftersom kortets etikett redan säger vad det är. Utan namn visas då ingen hälsning alls.
 * I övriga lägen säger hälsningen vad sidan är till för.
 */
export function halsning(namn: string, lage: 'laddar' | 'inga-turer' | 'nasta-visas' | 'bara-tidigare'): string | null {
  const tilltal = namn.trim()
  if (lage === 'nasta-visas') return tilltal ? `Hej ${tilltal}!` : null
  const hej = tilltal ? `Hej ${tilltal}.` : 'Hej.'
  if (lage === 'inga-turer') return `${hej} Här samlar du turerna du planerar.`
  if (lage === 'bara-tidigare') return `${hej} Dags att planera nästa tur?`
  return hej
}

export interface Turfakta {
  nyckel: 'datum' | 'dagar' | 'plats' | 'start'
  text: string
}

const antal = (n: number, en: string, flera: string) => `${n} ${n === 1 ? en : flera}`

/**
 * Faktaraden i turens huvud och på Nästa tur-kortet: datumet med resans dagar ("22–30 dec 2026, 9 dagar" eller "Inget datum"), dagarna ("4 vandringsdagar + 1
 * reservdag", utan reservdagarna när de är 0), destinationen och startpunkten ("Start: Aktse"). Tomma uppgifter
 * hoppas över, utom datumet.
 */
export function turfakta(tur: {
  avresa: string | null
  hemkomst: string | null
  dagar: number | null
  reservdagar: number
  destination: string | null
  startpunkt: string | null
}): Turfakta[] {
  const dagar = [
    tur.dagar !== null ? antal(tur.dagar, 'vandringsdag', 'vandringsdagar') : null,
    tur.reservdagar > 0 ? antal(tur.reservdagar, 'reservdag', 'reservdagar') : null,
  ].filter((t): t is string => t !== null)
  const destination = tur.destination?.trim()
  const start = tur.startpunkt?.trim()
  const resa = dagarMellan(tur.avresa, tur.hemkomst)
  const datum = datumIntervall(tur.avresa, tur.hemkomst, true)
  const ut: Turfakta[] = [{ nyckel: 'datum', text: resa !== null ? `${datum}, ${antal(resa, 'dag', 'dagar')}` : datum }]
  if (dagar.length > 0) ut.push({ nyckel: 'dagar', text: dagar.join(' + ') })
  if (destination) ut.push({ nyckel: 'plats', text: destination })
  if (start) ut.push({ nyckel: 'start', text: `Start: ${start}` })
  return ut
}
