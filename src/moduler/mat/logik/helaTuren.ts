// Hela turen: mat som ska med men inte hör till en måltid, som snacks, fika och basvaror. Rena funktioner utan databas.
//
// En sak i Hela turen är en egen rätt med en ingrediens, i en rad i maltider utan dag (Turmatrad). Mängden gäller per
// person och vandringsdag, per person för hela turen eller för hela gruppen (Turlage).
import { arEnhet, type Enhet } from './handla'
import { ALLA_DELAR, atareFor, bararval, formateraKcal, gramFor, rattPerPortion, tolkaTal, turlage, turportioner, type Matdata, type TolkadIngrediens, type Turlage } from './mat'
import { gramPerEnhet } from './vanligaIngredienser'
import { summeraMangder } from './handlingslista'

/** Namnet på Hela turen i appen, och texten under rubriken. I koden och adressen (?dag=turen) heter den fortfarande turen. */
export const SNACKS_OCH_FIKA = 'Snacks och fika'
export const SNACKS_TEXT = 'Kaffe, godis, nötter, kryddor och annat som ska räcka hela turen.'

/**
 * Ett snabbval: namnet på saken, den vanliga ingrediensen den kopplas till, så att energi och vikt följer med, och en
 * förifylld mängd per person och vandringsdag.
 */
export interface Snabbval {
  namn: string
  /** Namnet i de vanliga ingredienserna (vanliga-ingredienser.csv), eller null när det inte finns något bra. */
  vanlig: string | null
  enhet: Enhet
  /** Mängden per person och vandringsdag. För de andra lägena räknas den om, se snabbmangd. */
  perDag: number
  /** Vad mängden gäller från början: godiset per dag, en påse nötter för turen, basvarorna för gruppen. */
  lage: Turlage
}

/** Det vanliga i Hela turen, i den ordning knapparna står: per person och dag, per person för turen och för gruppen. */
export const SNABBVAL: readonly Snabbval[] = [
  { namn: 'Choklad', vanlig: 'Mjölkchoklad', enhet: 'g', perDag: 50, lage: 'dag' },
  { namn: 'Godis', vanlig: 'Godis', enhet: 'g', perDag: 50, lage: 'dag' },
  { namn: 'Chips', vanlig: 'Chips', enhet: 'g', perDag: 30, lage: 'dag' },
  { namn: 'Nötter', vanlig: 'Nötter', enhet: 'g', perDag: 50, lage: 'tur' },
  { namn: 'Torkad frukt', vanlig: 'Torkad frukt', enhet: 'g', perDag: 50, lage: 'tur' },
  { namn: 'Kaffe', vanlig: 'Snabbkaffe', enhet: 'tsk', perDag: 2, lage: 'grupp' },
  { namn: 'Te', vanlig: null, enhet: 'st', perDag: 2, lage: 'grupp' },
  { namn: 'Kryddor', vanlig: null, enhet: 'g', perDag: 2, lage: 'grupp' },
  { namn: 'Olja', vanlig: 'Rapsolja', enhet: 'msk', perDag: 1, lage: 'grupp' },
]

/**
 * Den förifyllda mängden för ett snabbval: per person och dag, per person för hela turen så mycket som en person
 * behöver under vandringsdagarna (Nötter 50 g i 4 dagar blir 200 g), eller för hela gruppen så mycket som ätarna
 * behöver (Kaffe 2 tsk för 4 personer i 5 dagar blir 40 tsk).
 */
export function snabbmangd(s: Snabbval, lage: Turlage, atare: number, vandringsdagar: number): number {
  const dagar = Math.max(1, vandringsdagar)
  return lage === 'grupp' ? s.perDag * Math.max(1, atare) * dagar : lage === 'tur' ? s.perDag * dagar : s.perDag
}

/** Det som behövs ur ett val i sökningen: namnet, näringen, vikten per st och dl och varan i varukatalogen. */
export interface Koppling {
  namn: string
  kcal_per_100g: number | null
  protein_per_100g: number | null
  gPerSt: number | null
  gPerDl: number | null
  varukatalogId?: string | null
}

/** Fälten i formuläret för en sak i Hela turen. */
export interface Turfalt {
  namn: string
  mangd: string
  enhet: string
}

export const MAX_TURNAMN = 80

/** Valet för en sak i Hela turen: vad mängden gäller (Turlage). */
export const MANGDVAL: readonly { varde: Turlage; namn: string }[] = [
  { varde: 'dag', namn: 'Per person och dag' },
  { varde: 'tur', namn: 'Per person för hela turen' },
  { varde: 'grupp', namn: 'För hela gruppen' },
]

/** Det mängden gäller, som det står efter mängden: "per person och dag". */
export const LAGETEXT: Record<Turlage, string> = { dag: 'per person och dag', tur: 'per person för hela turen', grupp: 'för hela gruppen' }

/** Vem ska ha det: alla i turen eller bara den som lägger till. Välj personer är ett tredje läge utan segment. */
export const VEMVAL = [
  { varde: 'alla', namn: 'Alla' },
  { varde: 'jag', namn: 'Bara jag' },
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
        varukatalogId: koppling?.varukatalogId ?? null,
      },
    ],
  }
}

/**
 * Mängden för en sak som den står i listan: "10 st för gruppen", "200 g per person för hela turen" eller "50 g per
 * person och dag". Flera ingredienser slås ihop. null när ingen mängd är angiven.
 */
export function turmangd(rattId: string, lage: Turlage, data: Pick<Matdata, 'ingredienser'>): string | null {
  const mangder = data.ingredienser
    .filter((i) => i.ratt_id === rattId && i.mangd !== null && i.enhet !== null)
    .map((i) => ({ mangd: i.mangd!, enhet: i.enhet! }))
  if (mangder.length === 0) return null
  return `${summeraMangder(mangder)} ${lage === 'grupp' ? 'för gruppen' : LAGETEXT[lage]}`
}

/**
 * Energin i Hela turen per person och vandringsdag: allt som äts under turen (per person och dag gånger ätarna och
 * dagarna, per person för turen gånger ätarna, eller en mängd för gruppen), delat med personerna och dagarna. Med person bara det personen äter: sin
 * portion per dag, och sin del av det som delas. minst när någon sak saknar energi, eftersom den då inte räknas.
 * null när Hela turen är tom eller turen saknar personer eller dagar.
 */
export function helaTurensEnergi(data: Matdata, personer: readonly string[], vandringsdagar: number, person: string | null = null): { kcal: number; minst: boolean } | null {
  const rader = data.turmat ?? []
  if (rader.length === 0 || personer.length === 0 || vandringsdagar < 1) return null
  const ratter = new Map(data.ratter.map((r) => [r.id, r]))
  let kcal = 0
  let minst = false
  for (const m of rader) {
    const ratt = ratter.get(m.ratt_id)
    if (!ratt) continue
    const atare = atareFor(m.id, data.atare, personer)
    if (atare.length === 0 || (person && !atare.includes(person))) continue
    const portion = rattPerPortion(ratt, data)
    // En egen rätt utan ingredienser har okänd energi, inte noll.
    const utan = !ratt.matprodukt_id && !data.ingredienser.some((i) => i.ratt_id === ratt.id)
    if (portion.ofullstandig || utan) minst = true
    // Hela gruppens portioner, eller för en person en av ätarnas delar.
    kcal += (portion.kcal * turportioner(m, atare.length, vandringsdagar)) / (person ? atare.length : 1)
  }
  return { kcal: kcal / (person ? 1 : personer.length) / vandringsdagar, minst }
}

/** En sak i Hela turen som den står i dagens band: dagens del per person, och personen när bara en äter. */
export interface Dagsdel {
  id: string
  rattId: string
  /** Dagens del för en person, till exempel "50 g" eller "2 tsk". null utan mängd. */
  mangd: string | null
  /** Den enda som äter saken, när turen har flera personer. Annars null. */
  ensam: string | null
  /** Deltagaren som bär saken, ALLA_DELAR när var och en bär sin del, eller null. */
  barsAv: string | null
}

/**
 * Hela turen för en vandringsdag, för bandet i dagvyn: varje sak med dagens del per person (en sak för gruppen delas
 * på ätarna och vandringsdagarna, en sak per person för turen på vandringsdagarna) och energin per person och dag. Med en vald person i personfiltret bara det hen äter
 * och hens energi.
 */
export function helaTurenPaDagen(data: Matdata, personer: readonly string[], vandringsdagar: number, visa: string | null): { saker: Dagsdel[]; energi: { kcal: number; minst: boolean } | null } {
  const dagar = Math.max(1, vandringsdagar)
  const ratter = new Set(data.ratter.map((r) => r.id))
  const saker = [...(data.turmat ?? [])]
    .filter((m) => ratter.has(m.ratt_id))
    .sort((a, b) => a.sortering - b.sortering)
    .flatMap((m) => {
      const atare = atareFor(m.id, data.atare, personer)
      if (atare.length === 0 || (visa && !atare.includes(visa))) return []
      const lage = turlage(m)
      const del = lage === 'grupp' ? 1 / (atare.length * dagar) : lage === 'tur' ? 1 / dagar : 1
      const mangder = data.ingredienser
        .filter((i) => i.ratt_id === m.ratt_id && i.mangd !== null && i.enhet !== null)
        .map((i) => ({ mangd: i.mangd! * del, enhet: i.enhet! }))
      return [{ id: m.id, rattId: m.ratt_id, mangd: mangder.length > 0 ? summeraMangder(mangder) : null, ensam: atare.length === 1 && personer.length > 1 ? atare[0] : null, barsAv: bararval(m) }]
    })
  return { saker, energi: saker.length > 0 ? helaTurensEnergi(data, personer, dagar, visa) : null }
}

/** "+ ca 310 kcal per person", "+ minst 300 kcal" eller null när ingen energi är känd. Avrundat till tiotal. */
export function bandEnergi(energi: { kcal: number; minst: boolean } | null, perPerson: boolean): string | null {
  if (!energi || energi.kcal <= 0) return null
  const kcal = formateraKcal((energi.minst ? Math.floor : Math.round)(energi.kcal / 10) * 10)
  return `+ ${energi.minst ? 'minst' : 'ca'} ${kcal}${perPerson ? ' per person' : ''}`
}

/**
 * Vem som bär en ny sak i Snacks och fika, tills man väljer själv: per person (per dag eller för hela turen) bär var och
 * en sin del (Alla delar) när flera ska ha den. Det som är för hela gruppen delas aldrig upp och bärs av den som lägger till.
 */
export function standardTurbarare(lage: Turlage, antal: number, jag: string | null): string | null {
  return lage !== 'grupp' && antal > 1 ? ALLA_DELAR : jag
}
