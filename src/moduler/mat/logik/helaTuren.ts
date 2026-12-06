// Hela turen: mat som ska med men inte hör till en måltid, som snacks, fika och basvaror. Rena funktioner utan databas.
//
// En sak i Hela turen är en egen rätt med en ingrediens, i en rad i maltider utan dag (Turmatrad). Mängden gäller per
// person, eller för hela gruppen när raden delas.
import { arEnhet, type Enhet } from './handla'
import { atareFor, gramFor, rattPerPortion, tolkaTal, type Matdata, type TolkadIngrediens } from './mat'
import { gramPerEnhet } from './vanligaIngredienser'
import { summeraMangder } from './handlingslista'

/** Ett snabbval: namnet på saken och den vanliga ingrediensen den kopplas till, så att energi och vikt följer med. */
export interface Snabbval {
  namn: string
  /** Namnet i de vanliga ingredienserna (vanliga-ingredienser.csv), eller null när det inte finns något bra. */
  vanlig: string | null
  /** Enheten som föreslås. */
  enhet: Enhet
}

/** Det vanliga i Hela turen, i den ordning knapparna står. */
export const SNABBVAL: readonly Snabbval[] = [
  { namn: 'Choklad', vanlig: 'Mjölkchoklad', enhet: 'g' },
  { namn: 'Nötter', vanlig: 'Nötter', enhet: 'dl' },
  { namn: 'Godis', vanlig: 'Godis', enhet: 'g' },
  { namn: 'Chips', vanlig: 'Chips', enhet: 'g' },
  { namn: 'Kaffe', vanlig: 'Snabbkaffe', enhet: 'tsk' },
  { namn: 'Te', vanlig: null, enhet: 'st' },
  { namn: 'Kryddor', vanlig: null, enhet: 'g' },
]

/** Det som behövs ur en vanlig ingrediens: näringen och vikten per st och dl. */
export interface Koppling {
  namn: string
  kcal_per_100g: number | null
  protein_per_100g: number | null
  gPerSt: number | null
  gPerDl: number | null
}

/** Fälten i formuläret för en sak i Hela turen. */
export interface Turfalt {
  namn: string
  mangd: string
  enhet: string
}

export const MAX_TURNAMN = 80

/** Valet för en sak i Hela turen: mängden gäller per person eller för hela gruppen (delas). */
export const MANGDVAL = [
  { varde: 'person', namn: 'Per person' },
  { varde: 'grupp', namn: 'För hela gruppen' },
] as const

/**
 * Formuläret som en egen rätt med en ingrediens. Ingrediensen heter som den vanliga ingrediensen när saken är kopplad
 * till en (Choklad blir Mjölkchoklad), annars som saken. Vikten räknas från mängden, och den som inte går att räkna
 * eller blir orimlig lämnas tom. Mängden är frivillig.
 */
export function tolkaTurfalt(f: Turfalt, koppling: Koppling | null): { ok: true; namn: string; rader: TolkadIngrediens[] } | { ok: false; fel: string } {
  const namn = f.namn.trim()
  if (!namn) return { ok: false, fel: 'Skriv vad det är.' }
  if (namn.length > MAX_TURNAMN) return { ok: false, fel: `Namnet får vara högst ${MAX_TURNAMN} tecken.` }
  const mangd = tolkaTal(f.mangd)
  if (mangd !== null && (Number.isNaN(mangd) || mangd < 0.01 || mangd > 10000)) return { ok: false, fel: 'Mängden ska vara ett tal mellan 0,01 och 10 000.' }
  const enhet = mangd !== null && arEnhet(f.enhet) ? f.enhet : null
  if (mangd !== null && !enhet) return { ok: false, fel: 'Välj en enhet.' }
  let gram = gramFor(mangd, enhet)
  if (gram === null && mangd !== null && enhet && koppling) {
    const per = gramPerEnhet(koppling, enhet)
    gram = per === null ? null : Math.max(1, Math.round(mangd * per))
  }
  // Databasen tar 1–5000 g per portion. Mer än så går inte att spara som vikt, och då saknas vikten hellre.
  if (gram !== null && (gram < 1 || gram > 5000)) {
    if (enhet === 'g' || enhet === 'kg') return { ok: false, fel: 'Vikten får vara högst 5 kg. Dela upp den på fler saker.' }
    gram = null
  }
  return {
    ok: true,
    namn,
    rader: [
      {
        vara: koppling?.namn ?? namn,
        mangd,
        enhet,
        gram,
        kcalPer100g: koppling?.kcal_per_100g ?? null,
        proteinPer100g: koppling?.protein_per_100g ?? null,
      },
    ],
  }
}

/**
 * Mängden för en sak som den står i listan: "10 st för gruppen" eller "50 g per person". Flera ingredienser slås ihop.
 * null när ingen mängd är angiven.
 */
export function turmangd(rattId: string, delas: boolean, data: Pick<Matdata, 'ingredienser'>): string | null {
  const mangder = data.ingredienser
    .filter((i) => i.ratt_id === rattId && i.mangd !== null && i.enhet !== null)
    .map((i) => ({ mangd: i.mangd!, enhet: i.enhet! }))
  if (mangder.length === 0) return null
  return `${summeraMangder(mangder)} ${delas ? 'för gruppen' : 'per person'}`
}

/**
 * Energin i Hela turen per person och vandringsdag: allt som äts, delat med personerna och dagarna. minst när någon
 * sak saknar energi, eftersom den då inte räknas. null när Hela turen är tom eller turen saknar personer eller dagar.
 */
export function helaTurensEnergi(data: Matdata, personer: readonly string[], vandringsdagar: number): { kcal: number; minst: boolean } | null {
  const rader = data.turmat ?? []
  if (rader.length === 0 || personer.length === 0 || vandringsdagar < 1) return null
  const ratter = new Map(data.ratter.map((r) => [r.id, r]))
  let kcal = 0
  let minst = false
  for (const m of rader) {
    const ratt = ratter.get(m.ratt_id)
    if (!ratt) continue
    const n = atareFor(m.id, data.atare, personer).length
    if (n === 0) continue
    const portion = rattPerPortion(ratt, data)
    // En egen rätt utan ingredienser har okänd energi, inte noll.
    const utan = !ratt.matprodukt_id && !data.ingredienser.some((i) => i.ratt_id === ratt.id)
    if (portion.ofullstandig || utan) minst = true
    kcal += portion.kcal * (m.delas ? 1 : n)
  }
  return { kcal: kcal / personer.length / vandringsdagar, minst }
}
