import { uppraknade } from '@/lib/texter'
import { ALLERGENER, FLER_ALLERGENER, type Allergen, type FlerAllergen, type TalInte } from '@/lib/typer'
// Kost och allergener för matplanen. Nycklarna är samma som i domänerna public.allergenlista (påsar, varor och
// livsmedel) och public.tal_inte_lista (det en person inte tål) i databasen, och ett test i supabase/rls.test.ts
// kontrollerar att de stämmer överens.
//
// Okänt räknas aldrig som att en påse passar. Spår ("kan innehålla spår av") räknas inte som att påsen
// innehåller allergenen, men visas i detaljerna och i varningarna, även när de är okända.

//
// Baljväxter, bovete och pinjenötter (FLER_ALLERGENER) finns inte bland EU:s 14, så tillverkaren behöver inte märka ut
// dem. De läses ur ingredienserna och är kända för sig (fler_allergener), och spår av dem är alltid okända.

// Listorna ligger i typer.ts, eftersom raderna där använder dem.
export { ALLERGENER, FLER_ALLERGENER, type Allergen, type FlerAllergen }

/** Allt i maten som går att filtrera på och varna för: EU:s 14 och de tre till. */
export type Matallergen = Allergen | FlerAllergen
export const MATALLERGENER: readonly { nyckel: Matallergen; etikett: string }[] = [...ALLERGENER, ...FLER_ALLERGENER]

/** Kostvalen som påsar och varor har, och som man filtrerar katalogen på. */
export const KOSTVAL = [
  { nyckel: 'vegetarisk', etikett: 'Vegetarisk' },
  { nyckel: 'vegansk', etikett: 'Vegansk' },
  { nyckel: 'glutenfri', etikett: 'Glutenfri' },
  { nyckel: 'laktosfri', etikett: 'Laktosfri' },
] as const

export type Kostval = (typeof KOSTVAL)[number]['nyckel']

/** Kostvalen för en person: "Äter du inte kött?". Gluten och laktos står under det man inte tål. */
export const PERSONKOST = [
  { nyckel: 'vegetarisk', etikett: 'Vegetarisk' },
  { nyckel: 'vegansk', etikett: 'Vegansk' },
] as const

export type Personkost = (typeof PERSONKOST)[number]['nyckel']

/**
 * Det en person kan välja att den inte tål: EU:s 14 allergener, de tre till och laktos, med laktos efter mjölk. Laktos är inte
 * samma sak som mjölk: en laktosfri vara passar den som inte tål laktos, men inte den som inte tål mjölk.
 */
export type { TalInte }

export const TAL_INTE: readonly { nyckel: TalInte; etikett: string }[] = MATALLERGENER.flatMap((a): { nyckel: TalInte; etikett: string }[] =>
  a.nyckel === 'mjolk' ? [a, { nyckel: 'laktos', etikett: 'Laktos' }] : [a],
)

const FLER_NYCKLAR = new Set<string>(FLER_ALLERGENER.map((a) => a.nyckel))
const ALLERGENNYCKLAR = new Set<string>(ALLERGENER.map((a) => a.nyckel))

/** En av EU:s 14. */
export function arAllergen(nyckel: string): nyckel is Allergen {
  return ALLERGENNYCKLAR.has(nyckel)
}

/** Baljväxter, bovete eller pinjenötter. */
export function arFlerAllergen(nyckel: string): nyckel is FlerAllergen {
  return FLER_NYCKLAR.has(nyckel)
}

export function arMatallergen(nyckel: string): nyckel is Matallergen {
  return arAllergen(nyckel) || arFlerAllergen(nyckel)
}

export function allergenetikett(nyckel: TalInte): string {
  return TAL_INTE.find((a) => a.nyckel === nyckel)!.etikett
}

export function kostvalsetikett(nyckel: Kostval): string {
  return KOSTVAL.find((k) => k.nyckel === nyckel)!.etikett
}

/** Det som är känt om en påse. null betyder okänt. */
export interface Kostinfo {
  vegetarisk: boolean | null
  vegansk: boolean | null
  glutenfri: boolean | null
  laktosfri: boolean | null
  allergener: readonly Allergen[] | null
  /** Baljväxter, bovete och pinjenötter bland ingredienserna. null eller utelämnat: okänt. */
  fler_allergener?: readonly FlerAllergen[] | null
  /** Kan innehålla spår av. Påverkar inte filtret, men ger en dämpad rad i varningarna. null eller utelämnat: okänt. */
  spar?: readonly Allergen[] | null
  /** Spåren i spar är kända, men det kan finnas fler (en rätt där spåren är okända för någon ingrediens). */
  sparOfullstandiga?: boolean
  /**
   * Bara det som ingrediensen innehåller är känt, till exempel ett livsmedel som en egen rätts vara heter likadant som.
   * Det ger varningar (innehåller gluten), men ingrediensen räknas aldrig som känd åt andra hållet (glutenfri).
   */
  delvis?: boolean
  /** Om det finns laktos, när det är räknat för sig (en egen rätt räknar det per ingrediens). Annars från laktosfri och mjölk. */
  laktos?: boolean | null
}

/** Det man filtrerar på: kostval som måste stämma och allergener (eller laktos) som påsen ska vara utan. */
export interface Kostfilter {
  val: readonly Kostval[]
  utan: readonly TalInte[]
}

export const TOMT_FILTER: Kostfilter = { val: [], utan: [] }

/** En deltagares kostbehov, med namnet som visas i varningarna. */
export interface Behov {
  namn: string
  vegetarisk: boolean
  vegansk: boolean
  utan: readonly TalInte[]
  /** Något eget personen inte tål. Appen kan inte varna för det, så det visas i stället (egnaBehov). */
  annat?: string | null
}

/**
 * Innehåller påsen laktos? Nej när den är laktosfri eller känd utan mjölk, ja när den inte är laktosfri eller
 * innehåller mjölk, och null när det är okänt.
 */
export function laktos(p: Kostinfo): boolean | null {
  if (p.laktos !== undefined) return p.laktos
  if (p.laktosfri === true) return false
  if (p.laktosfri === false) return true
  if (p.allergener === null) return null
  return p.allergener.includes('mjolk')
}

/** Innehåller påsen det personen inte tål? null när det är okänt. */
function innehaller(p: Kostinfo, a: TalInte): boolean | null {
  if (a === 'laktos') return laktos(p)
  if (arFlerAllergen(a)) return p.fler_allergener ? p.fler_allergener.includes(a) : null
  return p.allergener === null ? null : p.allergener.includes(a)
}

/** Passar påsen filtret? Ett kostval måste vara känt och sant, och allergenerna måste vara kända. */
export function passarFilter(p: Kostinfo, filter: Kostfilter): boolean {
  if (filter.val.some((val) => p[val] !== true)) return false
  return filter.utan.every((a) => innehaller(p, a) === false)
}

/** Filtret som passar alla i gruppen: alla kostval och allergener som någon har. */
export function filterForGruppen(behov: readonly Behov[]): Kostfilter {
  const val = PERSONKOST.map((k) => k.nyckel).filter((k) => behov.some((b) => b[k]))
  const utan = TAL_INTE.map((a) => a.nyckel).filter((a) => behov.some((b) => b.utan.includes(a)))
  return { val, utan }
}

/** Ett skäl till att en påse inte passar, eller att det inte går att veta. */
export type Skal =
  | { typ: 'innehaller'; allergen: TalInte }
  | { typ: 'inte'; val: Kostval }
  | { typ: 'okand_allergen'; allergen: TalInte }
  | { typ: 'okant_val'; val: Kostval }
  | { typ: 'spar'; allergen: Allergen }
  | { typ: 'okant_spar'; allergen: Matallergen }

/** Varför påsen inte passar en person. Tom lista när den passar. */
export function skalForPerson(p: Kostinfo, b: Behov): Skal[] {
  const skal: Skal[] = []
  for (const { nyckel } of PERSONKOST) {
    if (!b[nyckel]) continue
    if (p[nyckel] === false) skal.push({ typ: 'inte', val: nyckel })
    else if (p[nyckel] === null) skal.push({ typ: 'okant_val', val: nyckel })
  }
  for (const allergen of b.utan) {
    const finns = innehaller(p, allergen)
    if (finns === null) skal.push({ typ: 'okand_allergen', allergen })
    else if (finns) skal.push({ typ: 'innehaller', allergen })
    // Spår räknas inte som att påsen innehåller allergenen, men den som inte tål den ska se det. Spår av mjölk
    // gäller inte den som bara inte tål laktos.
    else if (allergen === 'laktos') continue
    // Tillverkaren behöver inte skriva ut spår av det som inte finns bland EU:s 14.
    else if (arFlerAllergen(allergen)) skal.push({ typ: 'okant_spar', allergen })
    else if (p.spar?.includes(allergen)) skal.push({ typ: 'spar', allergen })
    else if (!p.spar || p.sparOfullstandiga) skal.push({ typ: 'okant_spar', allergen })
  }
  return skal
}

export interface Varning {
  text: string
  /** true när det bara är okänt om påsen passar. Visas dämpat i stället för som en varning. */
  okand: boolean
  /** Raden handlar bara om spår: de finns, eller så är de okända. */
  spar?: 'finns' | 'okant'
}

function skaltext(s: Exclude<Skal, { typ: 'okant_spar' }>): string {
  switch (s.typ) {
    case 'innehaller':
      return `Innehåller ${allergenetikett(s.allergen).toLowerCase()}`
    case 'inte':
      return `Inte ${kostvalsetikett(s.val).toLowerCase()}`
    case 'okand_allergen':
      return `Okänt om den innehåller ${allergenetikett(s.allergen).toLowerCase()}`
    case 'okant_val':
      return `Okänt om den är ${kostvalsetikett(s.val).toLowerCase()}`
    case 'spar':
      return `Kan innehålla spår av ${allergenetikett(s.allergen).toLowerCase()}`
  }
}

/**
 * Varningarna för en påse i gruppen, en per skäl, till exempel "Innehåller gluten, passar inte Lisa".
 * Kända skäl kommer först. Ett okänt skäl blir till exempel "Okänt om den är glutenfri, gäller Lisa". Okända spår
 * kommer sist, med allergenerna för samma personer på en rad.
 */
export function varningar(p: Kostinfo, behov: readonly Behov[]): Varning[] {
  const perSkal = new Map<string, { okand: boolean; spar: boolean; namn: string[] }>()
  const okandaSpar = new Map<Matallergen, string[]>()
  for (const b of behov) {
    for (const s of skalForPerson(p, b)) {
      if (s.typ === 'okant_spar') {
        okandaSpar.set(s.allergen, [...(okandaSpar.get(s.allergen) ?? []), b.namn])
        continue
      }
      const text = skaltext(s)
      // Okänt och spår visas dämpat, efter det som säkert inte passar.
      const rad = perSkal.get(text) ?? { okand: s.typ === 'okand_allergen' || s.typ === 'okant_val' || s.typ === 'spar', spar: s.typ === 'spar', namn: [] }
      if (!rad.namn.includes(b.namn)) rad.namn.push(b.namn)
      perSkal.set(text, rad)
    }
  }
  const ut = [...perSkal].map(([text, { okand, spar, namn }]): Varning => ({
    text: `${text}, ${okand ? 'gäller' : 'passar inte'} ${uppraknade(namn)}`,
    okand,
    ...(spar ? { spar: 'finns' } : {}),
  }))
  return [...ut.filter((v) => !v.okand), ...ut.filter((v) => v.okand), ...sparvarningar(okandaSpar)]
}

/** Står en gång under varningarna när något är okänt eller kan ha spår. */
export const LAS_FORPACKNINGEN = 'Läs alltid på förpackningen.'

/** "Kan innehålla spår av jordnötter och nötter (uppgift saknas), gäller Maja". Utan parentesen har tillverkaren angett spåren. */
function sparvarningar(okanda: ReadonlyMap<Matallergen, string[]>): Varning[] {
  const perPersoner = new Map<string, { namn: string[]; allergener: string[] }>()
  for (const a of MATALLERGENER) {
    const namn = okanda.get(a.nyckel)
    if (!namn) continue
    const nyckel = JSON.stringify(namn)
    const rad = perPersoner.get(nyckel) ?? { namn, allergener: [] }
    rad.allergener.push(a.etikett.toLowerCase())
    perPersoner.set(nyckel, rad)
  }
  return [...perPersoner.values()].map(({ namn, allergener }) => ({
    text: `Kan innehålla spår av ${uppraknade(allergener)} (uppgift saknas), gäller ${uppraknade([...new Set(namn)])}`,
    okand: true,
    spar: 'okant',
  }))
}

/**
 * Varningarna för en egen rätt, utifrån det som är känt om varje ingrediens: en vara ur varukatalogen har kända
 * allergener och kostval, och null betyder en ingrediens utan koppling, alltså okänd. Okänt räknas aldrig som att
 * rätten passar.
 * - Det de kända ingredienserna innehåller ger samma varningar som för en påse.
 * - Ett kostval är känt bara när alla ingredienser är kända: nej om någon säger nej, ja om alla säger ja.
 * - En ingrediens som bara är delvis känd (delvis) ger varningar för det den innehåller, men räknas som okänd.
 * - Är spåren okända för någon ingrediens är de okända för rätten, utöver dem som är kända.
 * - Baljväxter, bovete och pinjenötter är kända för sig, så de kan vara okända även när de 14 är kända.
 * - Är någon ingrediens okänd får den som inte tål något en dämpad rad: "Okänt om alla ingredienser är utan nötter".
 * En rätt utan ingredienser ger inga varningar, eftersom det inte finns något att kontrollera.
 */
export function varningarForRatt(delar: readonly (Kostinfo | null)[], behov: readonly Behov[]): Varning[] {
  if (delar.length === 0 || behov.length === 0) return []
  const kanda = delar.filter((d): d is Kostinfo => d !== null && d.allergener !== null && !d.delvis)
  const delvisa = delar.filter((d): d is Kostinfo => d !== null && d.allergener !== null && !!d.delvis)
  const okanda = delar.length - kanda.length
  const fler = [...new Set(delar.flatMap((d) => d?.fler_allergener ?? []))]
  if (kanda.length === 0 && delvisa.length === 0 && fler.length === 0) return varningar({ vegetarisk: null, vegansk: null, glutenfri: null, laktosfri: null, allergener: null, fler_allergener: null }, behov)
  const val = (k: Kostval): boolean | null => (delar.some((d) => d?.[k] === false) ? false : okanda === 0 && kanda.every((d) => d[k] === true) ? true : null)
  const innehallande = [...kanda, ...delvisa]
  // De tre till är kända bara när de är kända för alla ingredienser.
  const flerOkanda = delar.some((d) => !d?.fler_allergener || d.delvis)
  const samlad: Kostinfo = {
    vegetarisk: val('vegetarisk'),
    vegansk: val('vegansk'),
    glutenfri: val('glutenfri'),
    laktosfri: val('laktosfri'),
    // Laktos räknas per ingrediens: laktosfri mjölk i en rätt gör inte rätten laktosrik. Okända ingredienser får en
    // egen rad nedan, som allergenerna.
    laktos: innehallande.some((d) => laktos(d) === true),
    allergener: [...new Set(innehallande.flatMap((d) => d.allergener!))],
    fler_allergener: fler,
    spar: [...new Set(innehallande.flatMap((d) => d.spar ?? []))],
    // Med en okänd ingrediens säger raderna nedan redan att innehållet är okänt, så spåren får ingen egen rad.
    sparOfullstandiga: okanda === 0 && innehallande.some((d) => !d.spar || d.sparOfullstandiga),
  }
  // Det som en okänd ingrediens kan innehålla får en egen rad nedan, så de tre till får då ingen rad om spår.
  const arOkand = (a: TalInte) => (arFlerAllergen(a) ? flerOkanda : okanda > 0) && innehaller(samlad, a) !== true
  const ut = varningar(samlad, behov.map((b) => ({ ...b, utan: b.utan.filter((a) => !(arFlerAllergen(a) && arOkand(a))) })))
  // Allergener som de kända ingredienserna inte innehåller, men som en okänd ingrediens kan innehålla.
  const perAllergen = new Map<TalInte, string[]>()
  for (const b of behov) {
    for (const a of b.utan) {
      if (!arOkand(a)) continue
      perAllergen.set(a, [...(perAllergen.get(a) ?? []), b.namn])
    }
  }
  const okant = TAL_INTE.filter((a) => perAllergen.has(a.nyckel)).map((a) => ({
    text: `Okänt om alla ingredienser är utan ${a.etikett.toLowerCase()}, gäller ${uppraknade(perAllergen.get(a.nyckel)!)}`,
    okand: true,
  }))
  return [...ut, ...okant]
}

/** Längsta egna texten om vad man inte tål. Samma som checken på kostbehov.annat. */
export const MAX_ANNAT = 80

/** Den egna texten som den sparas: utan mellanslag runt om, och null när den är tom. */
export function rensaAnnat(text: string): string | null {
  return text.trim().slice(0, MAX_ANNAT).trim() || null
}

/** Det personer har skrivit själva och som appen inte kan varna för: "Kolla själva: Lisa har skrivit kiwi." null när ingen har det. */
export function egnaBehov(behov: readonly Pick<Behov, 'namn' | 'annat'>[]): string | null {
  const med = behov.filter((b) => b.annat)
  if (med.length === 0) return null
  return `Appen kan inte varna för allt. Kolla själva på förpackningen: ${med.map((b) => `${b.annat} (${b.namn})`).join(', ')}.`
}

/** En persons kostbehov som etiketter: "Vegansk", "Tål inte gluten", "Tål inte: kiwi". Tom lista när inget är angivet. */
export function kostetiketter(b: Omit<Behov, 'namn'>): string[] {
  const val = PERSONKOST.filter((k) => b[k.nyckel] && !(k.nyckel === 'vegetarisk' && b.vegansk)).map((k) => k.etikett)
  const utan = TAL_INTE.filter((a) => b.utan.includes(a.nyckel)).map((a) => `Tål inte ${a.etikett.toLowerCase()}`)
  return [...val, ...utan, ...(b.annat ? [`Tål inte: ${b.annat}`] : [])]
}

/** Texten vid kryssrutan för samtycke. Kostbehov sparas bara när den är ikryssad. */
export const SAMTYCKE = 'Jag samtycker till att mina kostbehov och allergier sparas och visas för deltagarna i den här turen.'

/** Texten vid kryssrutan för samtycke när kostbehoven sparas på profilen och följer med in i turerna. */
export const SAMTYCKE_PROFIL = 'Jag samtycker till att mina kostbehov och allergier sparas på min profil och visas för deltagarna i turer jag är med i.'

/**
 * Var ens egna kostbehov i en tur kommer ifrån: turens egen rad, profilen (ingen egen rad och inte dolda), dolda i
 * turen (profilen har kostbehov men de visas inte här) eller inget alls.
 */
export type Kostkalla = 'tur' | 'profil' | 'dold' | 'inget'

export function kostkalla(rad: { fran_profil?: boolean } | undefined, profil: { harKostbehov: boolean; dold: boolean } | null): Kostkalla {
  if (rad) return rad.fran_profil ? 'profil' : 'tur'
  return profil?.harKostbehov && profil.dold ? 'dold' : 'inget'
}

/** Texten om kostbehoven på profilen, under Följer med i dina turer. */
export const PROFILKOST_TEXT = 'Visas för deltagarna i turer du är med i, så att ni kan välja mat som passar.'

/**
 * En persons kostbehov som de visas i matfliken och utskriften: etiketterna, eller en grå text när det inte finns
 * några. Ingen rad betyder att personen inte har angett något, och en rad utan val att hen inte har några kostbehov.
 */
export interface Kostrad {
  etiketter: string[]
  /** Texten när etiketterna saknas, annars null. */
  tom: string | null
}

export function kostrad(rad: Omit<Behov, 'namn'> | undefined): Kostrad {
  if (!rad) return { etiketter: [], tom: 'Inte angett' }
  const etiketter = kostetiketter(rad)
  return { etiketter, tom: etiketter.length > 0 ? null : 'Inga kostbehov' }
}

/** Filtret i ord, till exempel "Glutenfri, utan sesam". null utan filter. */
export function filterText(f: Kostfilter): string | null {
  const delar = [
    ...KOSTVAL.filter((k) => f.val.includes(k.nyckel)).map((k) => k.etikett.toLowerCase()),
    // Glutenfri säger redan utan gluten.
    ...TAL_INTE.filter((a) => f.utan.includes(a.nyckel) && !(a.nyckel === 'gluten' && f.val.includes('glutenfri'))).map((a) => `utan ${a.etikett.toLowerCase()}`),
  ]
  if (delar.length === 0) return null
  const text = delar.join(', ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}
