// Vem bär maten, på fliken Packning: det som ingen bär, vikten per rad och Fördela jämnt. Rena funktioner utan databas.
import { atareFor, barkolumner, fordela, rattPerPortion, turportioner, vemBarVad, type Barrad, type Matdag, type Matdata } from './mat'
import type { Deltagarmat } from './handlingslista'
import { formateraVikt } from '@/lib/viktformat'

/** Parametern som öppnar Vem bär maten på fliken Packning. */
export const BAR_MATEN_PARAM = 'barmat'

/** Den äldre länken till Vem bär maten, som skrivs om till parametern. */
export const VEM_BAR_MATEN = '#vem-bar-maten'

/** Adressen till Vem bär maten, från turens flik Packning: "/tur/1/packning?lage=planera&barmat=1". */
export function vemBarMatenAdress(packning: string): string {
  return `${packning}?lage=planera&${BAR_MATEN_PARAM}=1`
}

/** Läget på raden Vem bär maten under packlistan: "3 rätter utan bärare", samma antal som i matfliken. */
export function barlage(data: Pick<Matdata, 'ratter' | 'ingredienser' | 'maltider' | 'turmat'>, dagar: readonly Matdag[]): { text: string; varning: boolean } {
  const saknar = ingenBar(data, dagar).length
  if (saknar > 0) return { text: saknar === 1 ? '1 rätt utan bärare' : `${saknar} rätter utan bärare`, varning: true }
  const dagnycklar = new Set(dagar.map((d) => d.dag))
  const rader = [...data.maltider.filter((m) => dagnycklar.has(m.dag)), ...(data.turmat ?? [])]
  if (rader.length === 0) return { text: 'Inga rätter i matplanen än', varning: false }
  // Med Alla delar har raden ingen enskild bärare.
  return { text: rader.every((m) => m.alla_delar) ? 'Var och en bär sin del' : 'All mat har en bärare', varning: false }
}

/**
 * Det som ingen bär än och som har något att bära: påsar och rätter med ingredienser, i måltiderna på turens dagar
 * (också reservdagarna) och i Hela turen. Egna rätter utan ingredienser har inget att köpa eller väga och räknas inte.
 * Statusraden i matfliken och listan Ingen bär än i Vem bär maten räknar samma rader.
 */
export function ingenBar(data: Pick<Matdata, 'ratter' | 'ingredienser' | 'maltider' | 'turmat'>, dagar: readonly Matdag[]): Barrad[] {
  return vemBarVad(data, dagar).filter((r) => r.barsAv === null && (r.typ === 'pase' || data.ingredienser.some((i) => i.ratt_id === r.rattId)))
}

/** Matplanen med bärarna ändrade på några rader, så att det man trycker på syns direkt, innan planen har hämtats om. */
export function medBarare<T extends Pick<Matdata, 'maltider' | 'turmat'>>(data: T, andrat: ReadonlyMap<string, string | null>): T {
  if (andrat.size === 0) return data
  // Ett val kan också vara ALLA_DELAR.
  const byt = <R extends { id: string; bars_av?: string | null; alla_delar?: boolean }>(r: R): R => (andrat.has(r.id) ? { ...r, ...barkolumner(andrat.get(r.id)!) } : r)
  return { ...data, maltider: data.maltider.map(byt), turmat: data.turmat?.map(byt) }
}

/**
 * Gram per rad i maltider (eller i Hela turen): en portion gånger portionerna. En måltid har en portion per ätare, och
 * en sak i Hela turen räknas per person och vandringsdag, per person för hela turen eller för hela gruppen. saknas när någon vikt fattas.
 */
function gramPerRad(data: Matdata, personer: readonly string[], vandringsdagar: number): (rattId: string, radId: string) => { gram: number; saknas: boolean; atare: number } {
  const ratter = new Map(data.ratter.map((r) => [r.id, r]))
  const turen = new Map((data.turmat ?? []).map((m) => [m.id, m]))
  return (rattId, radId) => {
    const ratt = ratter.get(rattId)
    if (!ratt) return { gram: 0, saknas: true, atare: 0 }
    const portion = rattPerPortion(ratt, data)
    // Bara vikten räknas här: en påse som inte finns, eller en ingrediens utan gram. Energin spelar ingen roll.
    const saknas = ratt.matprodukt_id ? !data.pasar.has(ratt.matprodukt_id) : data.ingredienser.some((i) => i.ratt_id === rattId && i.gram_per_portion === null)
    const atare = atareFor(radId, data.atare ?? [], personer).length
    const t = turen.get(radId)
    const portioner = t ? turportioner(t, atare, vandringsdagar) : atare
    return { gram: portion.gram * portioner, saknas, atare }
  }
}

/**
 * Vikten för en rad i Vem bär maten, och med Alla delar (del) bara personens egen del. saknas när någon portion saknar
 * vikt: då är gram ett minsta värde.
 */
export function barradVikt(rad: Barrad, data: Matdata, personer: readonly string[], vandringsdagar: number): { gram: number; saknas: boolean } {
  const gram = gramPerRad(data, personer, vandringsdagar)
  let summa = 0
  let saknas = false
  for (const id of rad.maltidIds) {
    const g = gram(rad.rattId, id)
    summa += rad.del ? g.gram / Math.max(1, g.atare) : g.gram
    saknas ||= g.saknas
  }
  return { gram: summa, saknas }
}

/** Ett förslag i Fördela jämnt: en person och de rader hen får, som delar av raderna i Ingen bär än. */
export interface Fordelning {
  person: string
  rader: Barrad[]
}

/**
 * Fördela jämnt: varje rad i maltider som ingen bär går till den som bär minst just då, den tyngsta först, så att
 * vikten blir så jämn som möjligt. Svarar med personerna i turens ordning och deras rader. En rätt som äts flera
 * gånger kan delas mellan flera personer.
 */
export function fordelaJamnt(
  rader: readonly Barrad[],
  data: Matdata,
  personer: readonly string[],
  vandringsdagar: number,
  redan: ReadonlyMap<string, number>,
): Fordelning[] {
  const gram = gramPerRad(data, personer, vandringsdagar)
  const lediga = rader.filter((r) => r.barsAv === null).flatMap((r) => r.maltidIds.map((id) => ({ id, gram: gram(r.rattId, id).gram })))
  const vem = fordela(lediga, personer, redan)
  return personer
    .map((person) => ({
      person,
      rader: rader.flatMap((r) => {
        const index = r.maltidIds.flatMap((id, i) => (vem.get(id) === person ? [i] : []))
        if (index.length === 0) return []
        return [{ ...r, barsAv: person, maltidIds: index.map((i) => r.maltidIds[i]), platser: r.helaTuren ? [] : index.map((i) => r.platser[i]) }]
      }),
    }))
    .filter((f) => f.rader.length > 0)
}

/** Vikten en person bär: utrustningen enligt packlistan och maten, i gram, och hur många vikter som saknas. */
export interface Personvikt {
  utrustning: number
  /** Maten hen bär, utan delen av det som ingen bär än. */
  mat: number
  /** Hens del av maten som ingen bär än. */
  andel: number
  /** Utrustningen och maten hen bär. Den gäller när maten fördelas. */
  totalt: number
  /** Startvikten, samma som i packlistan: totalt och andel. */
  start: number
  /** Saknade vikter: packrader och Alltid med utan vikt, och rader i matplanen utan vikt. */
  saknas: number
  /** Hur många av dem som är mat som ingen bär än. */
  andelSaknas: number
}

/**
 * Vikt per person: utrustningen (det personen bär enligt packlistan, gemensamt och Alltid med inräknat) och maten
 * (matviktPerDeltagare).
 */
export function viktPerPerson(
  personer: readonly string[],
  mat: ReadonlyMap<string, Deltagarmat>,
  utrustning: ReadonlyMap<string, { gram: number; saknas: number }>,
): Map<string, Personvikt> {
  return new Map(
    personer.map((p) => {
      const u = utrustning.get(p) ?? { gram: 0, saknas: 0 }
      const m = mat.get(p) ?? { gram: 0, andel: 0, saknas: 0, andelSaknas: 0 }
      const egen = m.gram - m.andel
      return [p, { utrustning: u.gram, mat: egen, andel: m.andel, totalt: u.gram + egen, start: u.gram + m.gram, saknas: u.saknas + m.saknas, andelSaknas: m.andelSaknas }]
    }),
  )
}

/** Den som bär minst i dag, räknat på totalvikten. Vid lika vikt den som står först. null med färre än två personer. */
export function lattast(vikter: ReadonlyMap<string, Personvikt>, personer: readonly string[]): string | null {
  if (personer.length < 2) return null
  return personer.reduce((a, b) => ((vikter.get(b)?.totalt ?? 0) < (vikter.get(a)?.totalt ?? 0) ? b : a))
}

/**
 * "1,5 kg mat + 6 kg utrustning = 7,5 kg", eller "= minst 7,5 kg, 2 vikter saknas" när vikter saknas. Finns det mat som
 * ingen bär än står hens del av den med, så att summan är startvikten i packlistan.
 */
export function personviktText(v: Pick<Personvikt, 'utrustning' | 'mat' | 'andel' | 'start' | 'saknas'>): string {
  const summa = v.saknas > 0 ? `minst ${formateraVikt(v.start)}, ${v.saknas} ${v.saknas === 1 ? 'vikt saknas' : 'vikter saknas'}` : formateraVikt(v.start)
  const andel = v.andel > 0 ? ` + ${formateraVikt(v.andel)} av maten ingen bär än` : ''
  return `${formateraVikt(v.mat)} mat + ${formateraVikt(v.utrustning)} utrustning${andel} = ${summa}`
}
