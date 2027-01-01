// Vad en söktext betyder i produktkatalogen, och filtret till databasen. Katalogen har tillverkarnas namn, ofta på
// engelska, så vardagsord ("regnjacka"), stavning utan prickar ("haglofs") och små felstavningar ("nalo") översätts här.
import { KATEGORIER } from './forrad'
import { ord } from '@/lib/sok'

/** Kortaste söktexten som ger en sökning. */
export const MIN_SOKLANGD = 2
const MAX_ORD = 5

/** Ett villkor på en produkt. För varje sökord räcker det att ett av villkoren stämmer. */
export type Villkor =
  /** Märket, modellen eller versionen matchar mönstret, utan hänsyn till stora och små bokstäver. */
  | { typ: 'namn'; monster: string }
  /** Produkten är av någon av sorterna, och har något av värdena på egenskapen när den anges. */
  | { typ: 'sort'; sorter: readonly string[]; egenskap?: readonly [nyckel: string, varden: readonly string[]] }
  /** Egenskapen Personer är antalet. */
  | { typ: 'personer'; antal: number }

/**
 * Orden i söktexten, med små bokstäver. Allt som inte är bokstäver eller siffror delar upp texten,
 * så "X-Mid 1" blir x, mid och 1. Då kan inget i texten ändra filtret till databasen.
 */
export function sokord(text: string): string[] {
  return ord(text).slice(0, MAX_ORD)
}

/** Räcker texten för att söka? */
export function gArAttSoka(text: string): boolean {
  return sokord(text).join('').length >= MIN_SOKLANGD
}

/** Märken som ofta stavas så fel att mönstret i namnmonster inte räcker. */
const FELSTAVNINGAR: Readonly<Record<string, string>> = { termarest: 'thermarest', termorest: 'thermarest', thermorest: 'thermarest' }

type Sortvillkor = Omit<Extract<Villkor, { typ: 'sort' }>, 'typ'>

/**
 * Vardagsord som varken står i produkternas namn eller i sorternas namn. Ett sökord passar när det börjar med ordet,
 * så "regnjack" ger både regnjacka och regnjackor. Första raden som passar gäller. Skrivs utan prickar, som utanPrickar ger.
 */
const VARDAGSORD: readonly (readonly [borjan: readonly string[], villkor: Sortvillkor])[] = [
  [['gasol', 'gaspatron', 'gastub', 'gasflask', 'gasbehallar'], { sorter: ['bransle'] }],
  [['gasbrannar'], { sorter: ['brannare'], egenskap: ['bransle', ['gas', 'multibransle']] }],
  [['gaskok', 'gasolkok'], { sorter: ['brannare', 'komplett_kok'], egenskap: ['bransle', ['gas', 'multibransle']] }],
  [['spritkok'], { sorter: ['brannare', 'komplett_kok'], egenskap: ['bransle', ['sprit']] }],
  [['stormkok'], { sorter: ['komplett_kok'], egenskap: ['typ', ['stormkok']] }],
  [['campingkok', 'friluftskok'], { sorter: ['brannare', 'komplett_kok'] }],
  [['kastrull', 'kittel'], { sorter: ['kastrull'] }],
  [['sked', 'gaffel', 'gaffl'], { sorter: ['bestick'] }],
  [['regnjack', 'regnrock', 'skaljack'], { sorter: ['regnklader'], egenskap: ['plagg', ['jacka']] }],
  [['regnbyx', 'skalbyx'], { sorter: ['regnklader'], egenskap: ['plagg', ['byxor']] }],
  [['regnstall', 'regnplagg', 'skalklad', 'skalplagg'], { sorter: ['regnklader'] }],
  [['vindjack', 'vindtyg'], { sorter: ['vindklader'], egenskap: ['plagg', ['jacka', 'anorak']] }],
  [['dunjack', 'dunvast'], { sorter: ['isolering'], egenskap: ['fyllning', ['dun', 'blandat']] }],
  [['vinterjack', 'forstarkningsplagg'], { sorter: ['isolering'] }],
  [['fleecejack', 'fleecetroj'], { sorter: ['mellanlager'] }],
  [['vandringsbyx', 'friluftsbyx'], { sorter: ['byxor'] }],
  [['vandringskang'], { sorter: ['kangor'], egenskap: ['typ', ['kanga']] }],
  [['vattenfilter', 'vattenfiltr', 'vattenrening', 'vattenrenar'], { sorter: ['filter', 'rening'] }],
  [['vattenflask'], { sorter: ['flaska'] }],
  [['vattenblas'], { sorter: ['dricksystem'] }],
  [['liggmatta', 'liggmattor', 'luftmadrass'], { sorter: ['liggunderlag'] }],
  [['gastav', 'trekkingstav'], { sorter: ['stavar'] }],
  [['mygghatt', 'myggjack'], { sorter: ['myggklader'] }],
  [['inreach', 'nodsandar', 'plb', 'satellit'], { sorter: ['kommunikation'] }],
]

const PRICKAR: Readonly<Record<string, string>> = { å: 'a', ä: 'a', æ: 'a', ö: 'o', ø: 'o', é: 'e', è: 'e', ü: 'u' }

/** "Regnkläder" blir "regnklader", så att det går att söka utan å, ä och ö. */
export function utanPrickar(text: string): string {
  return text.toLowerCase().replace(/[åäæöøéèü]/g, (b) => PRICKAR[b])
}

/** Bokstäver som också ska hitta andra. Den som skriver ö menar aldrig o, men ofta ø i ett norskt namn. */
const LIKA: Readonly<Record<string, string>> = { a: '[aåäæ]', o: '[oöø]', e: '[eéè]', u: '[uü]', ä: '[äæ]', ö: '[öø]' }

/**
 * Mönstret (regex) som ett sökord söker med i namnen. Prickar, dubbelteckning och bindestreck spelar ingen roll:
 * "haglofs" hittar Haglöfs, "nalo" hittar Nallo och "thermarest" hittar Therm-a-Rest. Ordet har bara bokstäver och
 * siffror (sokord), och ord på högst tre tecken och siffror söks som de är, utan dubbelteckning och bindestreck.
 */
function namnmonster(ordet: string): string {
  const lika = (b: string) => LIKA[b] ?? b
  if (ordet.length <= 3 || /\p{N}/u.test(ordet)) return [...ordet].map(lika).join('')
  return [...ordet]
    .filter((b, i, alla) => b !== alla[i - 1])
    .map((b) => `${lika(b)}+`)
    .join('-?')
}

/** Underkategorier vars namn, eller huvudkategorins namn, innehåller ordet. "tält" ger tält, och "sova" ger sovsäck och liggunderlag. */
function sorterMedNamn(ordet: string): string[] {
  if (ordet.length < 3) return []
  const finns = (etikett: string) => utanPrickar(etikett).includes(ordet)
  return KATEGORIER.flatMap((k) => (finns(k.etikett) ? k.under : k.under.filter((u) => finns(u.etikett))).map((u) => u.nyckel))
}

/** Sorterna ordet är namnet på, även i plural: "sovsäckar" ger sovsäck. */
function sorterFor(ordet: string): string[] {
  const sorter = sorterMedNamn(ordet)
  if (sorter.length > 0) return sorter
  const stam = ordet.replace(/(arna|orna|erna|ar|or|er)$/, '')
  return stam !== ordet && stam.length >= 4 ? sorterMedNamn(stam) : []
}

/** Bara "jacka", utan att säga vilken sort. Isolerande plagg har inget plagg angivet, så de hittas på jacket i namnet. */
const JACKA: readonly Villkor[] = [
  { typ: 'namn', monster: namnmonster('jacket') },
  { typ: 'sort', sorter: ['regnklader', 'vindklader', 'mellanlager'], egenskap: ['plagg', ['jacka', 'anorak']] },
]

function villkorForOrd(ordet: string): Villkor[] {
  const villkor: Villkor[] = [{ typ: 'namn', monster: namnmonster(FELSTAVNINGAR[ordet] ?? ordet) }]
  const enkelt = utanPrickar(ordet)
  if (/^jack(a|an|or|orna)$/.test(enkelt)) return [...villkor, ...JACKA]
  const vardag = VARDAGSORD.find(([borjan]) => borjan.some((b) => enkelt.startsWith(b)))
  if (vardag) return [...villkor, { typ: 'sort', ...vardag[1] }]
  const sorter = sorterFor(enkelt)
  return sorter.length > 0 ? [...villkor, { typ: 'sort', sorter }] : villkor
}

const ANTALSORD: Readonly<Record<string, number>> = { en: 1, två: 2, tre: 3, fyra: 4 }
/** "2 personer", "2-personstält", "2 pers" och "tvåmanstält". Det som står efter, som tält, söks för sig. */
const PERSONER = /(?<![\p{L}\p{N}])(\d{1,2}|en|två|tre|fyra)[\s-]*(?:personers|personer|persons|person|pers|manna|mans)(?=tält|$|[^\p{L}\p{N}])/giu

/** Söktexten som villkor: för varje sökord ska minst ett av ordets villkor stämma. */
export function sokvillkor(text: string): Villkor[][] {
  const personer: Villkor[][] = []
  const resten = text.toLowerCase().replace(PERSONER, (_, antal: string) => {
    personer.push([{ typ: 'personer', antal: ANTALSORD[antal] ?? Number(antal) }])
    return ' '
  })
  return [...sokord(resten).map(villkorForOrd), ...personer]
}

function somFilter(v: Villkor): string {
  if (v.typ === 'namn') return ['marke', 'modell', 'version'].map((k) => `${k}.imatch."${v.monster}"`).join(',')
  if (v.typ === 'personer') return `egenskaper->>personer.eq.${v.antal}`
  const sort = `underkategori.in.(${v.sorter.join(',')})`
  return v.egenskap ? `and(${sort},egenskaper->>${v.egenskap[0]}.in.(${v.egenskap[1].join(',')}))` : sort
}

/** Filtren för en söktext, i PostgREST:s or-format. Lägg till varje filter med .or(), så att alla sökord ska stämma. */
export function sokfilter(text: string): string[] {
  return sokvillkor(text).map((villkor) => villkor.map(somFilter).join(','))
}

export interface Sokforslag {
  text: string
  /** Sökningen görs i alla kategorier i stället för den valda. */
  allaKategorier: boolean
}

/**
 * Sökningar att föreslå när en sökning inte gav något: samma text i alla kategorier, och orden ett och ett. Bara de som
 * ger träffar ska visas, så den som anropar provar dem först.
 */
export function sokforslag(text: string, kategoriVald: boolean): Sokforslag[] {
  const orden = [...new Set(sokord(text))].filter((o) => o.length >= 3 && !/^\p{N}+$/u.test(o))
  return [
    ...(kategoriVald ? [{ text: text.trim(), allaKategorier: true }] : []),
    ...(sokord(text).length > 1 ? orden.map((o) => ({ text: o, allaKategorier: true })) : []),
  ]
}
