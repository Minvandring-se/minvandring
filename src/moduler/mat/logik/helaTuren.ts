// Hela turen: mat som ska med men inte hör till en måltid, som snacks, fika och basvaror. Rena funktioner utan databas.
//
// En sak i Hela turen är en egen rätt med en ingrediens, i en rad i maltider utan dag (Turmatrad). Mängden gäller per
// person och vandringsdag, per person för hela turen eller för hela gruppen (Turlage).
import { arEnhet, type Enhet } from './handla'
import { ALLA_DELAR, atareFor, bararval, formateraKcal, gramFor, rattPerPortion, tolkaTal, turlage, turportioner, type Matdata, type TolkadIngrediens, type Turlage } from './mat'
import { gramPerEnhet } from './vanligaIngredienser'
import { summeraMangder } from './handlingslista'
import type { Varusort } from '@/lib/typer'

/** Namnet på Hela turen i appen, och texten under rubriken. I koden och adressen (?dag=turen) heter den fortfarande turen. */
export const SNACKS_OCH_FIKA = 'Snacks och basvaror'
export const SNACKS_TEXT = 'Kaffe, godis, nötter, kryddor, olja och annat som ska räcka hela turen.'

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
  /** Sorten i varukatalogen, vars varor visas under Vad när man trycker på snabbvalet. */
  sort?: Varusort
  /** Bara varor av sorten med något av orden i namnet, för Kaffe bland dryckerna. */
  ord?: readonly string[]
}

/** Det vanliga i Hela turen, i den ordning knapparna står: per person och dag, per person för turen och för gruppen. */
export const SNABBVAL: readonly Snabbval[] = [
  { namn: 'Choklad', vanlig: 'Mjölkchoklad', enhet: 'g', perDag: 50, lage: 'dag', sort: 'choklad' },
  { namn: 'Godis', vanlig: 'Godis', enhet: 'g', perDag: 50, lage: 'dag', sort: 'godis' },
  { namn: 'Chips', vanlig: 'Chips', enhet: 'g', perDag: 30, lage: 'dag', sort: 'chips' },
  { namn: 'Nötter', vanlig: 'Nötter', enhet: 'g', perDag: 50, lage: 'tur', sort: 'notter' },
  { namn: 'Torkad frukt', vanlig: 'Torkad frukt', enhet: 'g', perDag: 50, lage: 'tur', sort: 'torkad_frukt' },
  { namn: 'Kaffe', vanlig: 'Snabbkaffe', enhet: 'tsk', perDag: 2, lage: 'grupp', sort: 'dryck', ord: ['kaffe', 'cappuccino', 'latte', 'mocha', '3in1', 'gold', 'frappé', 'coffee'] },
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
  /** Förpackningens vikt för en butiksvara, så att 1 st är en förpackning. */
  forpackningG?: number | null
  /** Butiksvarans sort, för ordet på förpackningen (påse). */
  sort?: Varusort | null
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
 * Vem som bär en ny sak i Snacks och basvaror, tills man väljer själv: per person (per dag eller för hela turen) bär var och
 * en sin del (Alla delar) när flera ska ha den, och den som ensam ska ha det bär själv. Det som är för hela gruppen
 * delas aldrig upp och bärs av ingen än, så att det hamnar under Ingen bär än och följer med i Fördela jämnt.
 */
export function standardTurbarare(lage: Turlage, antal: number, jag: string | null): string | null {
  if (lage === 'grupp') return null
  return antal > 1 ? ALLA_DELAR : jag
}

/** Ett tal som det står i fälten: högst två decimaler och decimalkomma. */
export const talText = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',')

/** Varorna i varukatalogen som visas under ett snabbval: sortens varor, och för Kaffe bara de med något av orden i namnet. */
export function snabbvaror<T extends { marke: string; namn: string; sort: Varusort | null }>(s: Snabbval, varor: readonly T[]): T[] {
  if (!s.sort) return []
  const ord = s.ord?.map((o) => o.toLowerCase())
  return varor.filter((v) => v.sort === s.sort && (!ord || ord.some((o) => `${v.marke} ${v.namn}`.toLowerCase().includes(o))))
}

/** Ordet för en förpackning av sorten: påse för det som säljs i påse, annars förpackning. */
export function forpackningsord(sort: Varusort | null | undefined, antal = 1): string {
  const pase = sort === 'chips' || sort === 'godis' || sort === 'notter' || sort === 'torkad_frukt'
  return antal === 1 ? (pase ? 'påse' : 'förpackning') : pase ? 'påsar' : 'förpackningar'
}

/** Det som står för st i enhetsvalet för en butiksvara: "st (påse om 200 g)". */
export function stEtikett(k: Pick<Koppling, 'forpackningG' | 'sort'> | null): string {
  return k?.forpackningG ? `st (${forpackningsord(k.sort)} om ${k.forpackningG} g)` : 'st'
}

/**
 * Det som är förvalt när man väljer något i sökningen: en butiksvara är 1 st (en förpackning) per person för hela
 * turen. Annars en rimlig mängd per person och dag i den förvalda enheten, eller snabbvalets mängd när det man valde är
 * snabbvalets vanliga ingrediens (Nötter).
 */
export function forvalFor(k: Pick<Koppling, 'namn' | 'forpackningG'>, enhet: Enhet, atare: number, vandringsdagar: number): { mangd: number; enhet: Enhet; lage: Turlage } {
  if (k.forpackningG) return { mangd: 1, enhet: 'st', lage: 'tur' }
  const s = SNABBVAL.find((x) => x.vanlig && x.vanlig.toLowerCase() === k.namn.trim().toLowerCase())
  if (s) return { mangd: snabbmangd(s, s.lage, atare, vandringsdagar), enhet: s.enhet, lage: s.lage }
  if (enhet === 'g' || enhet === 'kg') return { mangd: 50, enhet: 'g', lage: 'dag' }
  return { mangd: enhet === 'ml' ? 100 : 1, enhet, lage: 'dag' }
}

/** Steget för minus och plus: 10 g, 50 ml, 0,1 kg, annars 1. */
export function stegFor(enhet: string): number {
  return enhet === 'g' ? 10 : enhet === 'ml' ? 50 : enhet === 'kg' ? 0.1 : 1
}

/**
 * Mängden efter ett tryck på minus eller plus: till nästa hela steg åt det hållet (48 g blir 50 g med plus och 40 g med
 * minus), aldrig under ett steg och aldrig över 10 000. Ett tomt eller felaktigt fält räknas som noll.
 */
export function stega(mangd: string, enhet: string, riktning: 1 | -1): string {
  const steg = stegFor(enhet)
  const nu = tolkaTal(mangd)
  const bas = nu === null || Number.isNaN(nu) ? 0 : nu
  const ny = riktning > 0 ? (Math.floor(bas / steg + 1e-9) + 1) * steg : (Math.ceil(bas / steg - 1e-9) - 1) * steg
  return talText(Math.min(10000, Math.max(steg, Math.round(ny * 100) / 100)))
}

/** Det som behövs för sammanfattningen av formuläret. */
export interface Turval {
  mangd: number | null
  enhet: string
  /** Butiksvaran, när 1 st är en förpackning. */
  koppling: Pick<Koppling, 'forpackningG' | 'sort'> | null
  lage: Turlage
  vem: 'alla' | 'jag' | 'valda'
  /** Namnen på dem som ska ha det, när vem är valda. */
  valda: readonly string[]
  /** Turen har fler än en person. */
  flera: boolean
  /** Bäraren: en deltagare, ALLA_DELAR eller null. */
  barare: string | null
  jag: string | null
  namnFor: (id: string) => string
}

/**
 * Formuläret i en mening, när förvalet får stå: "1 påse (200 g) per person för hela turen, alla, var och en bär sin
 * del" eller "40 tsk för hela gruppen, ingen bär än". Alla står inte med för hela gruppen, eftersom det är detsamma.
 */
export function turSammanfattning(v: Turval): string {
  const tal = v.mangd === null ? null : talText(v.mangd)
  const mangd =
    tal === null
      ? 'Ingen mängd'
      : v.enhet === 'st' && v.koppling?.forpackningG
        ? `${tal} ${forpackningsord(v.koppling.sort, v.mangd!)} (${v.koppling.forpackningG} g)`
        : `${tal} ${v.enhet}`
  const delar = [`${mangd} ${LAGETEXT[v.lage]}`]
  if (v.flera) {
    if (v.vem === 'jag') delar.push('bara du')
    else if (v.vem === 'valda') delar.push(v.valda.length === 1 ? v.valda[0] : `${v.valda.length} personer`)
    else if (v.lage !== 'grupp') delar.push('alla')
  }
  delar.push(v.barare === ALLA_DELAR ? 'var och en bär sin del' : v.barare === null ? 'ingen bär än' : v.barare === v.jag ? 'du bär' : `${v.namnFor(v.barare)} bär`)
  return delar.join(', ')
}
