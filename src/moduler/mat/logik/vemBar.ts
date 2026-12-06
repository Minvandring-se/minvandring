// Vem bär maten, på fliken Packning: det som ingen bär, vikten per rad och Fördela jämnt. Rena funktioner utan databas.
import { atareFor, fordela, rattPerPortion, turportioner, vemBarVad, type Barrad, type Matdag, type Matdata } from './mat'

/** Id:t på Vem bär maten på fliken Packning, som statusraden i matfliken leder till. */
export const VEM_BAR_MATEN = 'vem-bar-maten'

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
  const byt = <R extends { id: string; bars_av?: string | null }>(r: R): R => (andrat.has(r.id) ? { ...r, bars_av: andrat.get(r.id)! } : r)
  return { ...data, maltider: data.maltider.map(byt), turmat: data.turmat?.map(byt) }
}

/**
 * Gram per rad i maltider (eller i Hela turen): en portion gånger portionerna. En måltid har en portion per ätare, och
 * en sak i Hela turen räknas per person och vandringsdag eller för hela gruppen. saknas när någon vikt fattas.
 */
function gramPerRad(data: Matdata, personer: readonly string[], vandringsdagar: number): (rattId: string, radId: string) => { gram: number; saknas: boolean } {
  const ratter = new Map(data.ratter.map((r) => [r.id, r]))
  const turen = new Map((data.turmat ?? []).map((m) => [m.id, m]))
  return (rattId, radId) => {
    const ratt = ratter.get(rattId)
    if (!ratt) return { gram: 0, saknas: true }
    const portion = rattPerPortion(ratt, data)
    // Bara vikten räknas här: en påse som inte finns, eller en ingrediens utan gram. Energin spelar ingen roll.
    const saknas = ratt.matprodukt_id ? !data.pasar.has(ratt.matprodukt_id) : data.ingredienser.some((i) => i.ratt_id === rattId && i.gram_per_portion === null)
    const atare = atareFor(radId, data.atare ?? [], personer).length
    const t = turen.get(radId)
    const portioner = t ? turportioner(t.delas, atare, vandringsdagar) : atare
    return { gram: portion.gram * portioner, saknas }
  }
}

/** Vikten för en rad i Vem bär maten. saknas när någon portion saknar vikt: då är gram ett minsta värde. */
export function barradVikt(rad: Barrad, data: Matdata, personer: readonly string[], vandringsdagar: number): { gram: number; saknas: boolean } {
  const gram = gramPerRad(data, personer, vandringsdagar)
  let summa = 0
  let saknas = false
  for (const id of rad.maltidIds) {
    const g = gram(rad.rattId, id)
    summa += g.gram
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
