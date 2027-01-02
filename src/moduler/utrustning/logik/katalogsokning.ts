// Vad en söktext betyder i produktkatalogen, och filtret till databasen. Katalogen har tillverkarnas namn, ofta på
// engelska, så vardagsord ("regnjacka"), stavning utan prickar ("haglofs") och små felstavningar ("nalo") översätts här.
import { KATEGORIER } from './forrad'
import { ord } from '@/lib/sok'
import type { Produkt } from '@/lib/typer'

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
  /** Plagget eller ryggsäcken är gjord för herr eller dam. */
  | { typ: 'kon'; kon: 'herr' | 'dam' }
  /** Egenskapen Volym är något av talen, i hela liter när det är en ryggsäck. */
  | { typ: 'volym'; liter: readonly number[] }
  /** Ryggsäckens modell har något av talen i namnet. Ariel 55 rymmer 52 liter i S/M, och alla storlekar ska vara med. */
  | { typ: 'modelltal'; liter: readonly number[] }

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
const FELSTAVNINGAR: Readonly<Record<string, string>> = { termarest: 'thermarest', termorest: 'thermarest', thermorest: 'thermarest', telt: 'tält', kenger: 'kängor', tajts: 'tights' }

type Sortvillkor = Omit<Extract<Villkor, { typ: 'sort' }>, 'typ'>

const TEMPERATURER = (fran: number, till: number): string[] => Array.from({ length: till - fran + 1 }, (_, i) => String(fran + i))
const AV_ULL = ['understall', 'mellanlager', 'trojor', 'byxor', 'strumpor', 'underklader', 'trosor', 'bh', 'huvudbonad', 'keps', 'pannband', 'buff', 'handskar']

/**
 * Vardagsord som varken står i produkternas namn eller i sorternas namn. Ett sökord passar när det börjar med ordet,
 * så "regnjack" ger både regnjacka och regnjackor. Ett ord som slutar på $ måste vara hela sökordet. Första raden som passar gäller. Skrivs utan prickar, som utanPrickar ger.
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
  [['dunsovsack'], { sorter: ['sovsack', 'quilt'], egenskap: ['fyllning', ['dun', 'blandning']] }],
  [['syntetsovsack', 'fibersovsack'], { sorter: ['sovsack', 'quilt'], egenskap: ['fyllning', ['syntet', 'blandning']] }],
  [['vintersovsack'], { sorter: ['sovsack'], egenskap: ['komfort_temp_c', TEMPERATURER(-40, -6)] }],
  [['sommarsovsack'], { sorter: ['sovsack', 'quilt'], egenskap: ['komfort_temp_c', TEMPERATURER(5, 25)] }],
  [['skumunderlag', 'skummatt'], { sorter: ['liggunderlag'], egenskap: ['typ', ['skum']] }],
  [['madrass', 'sovmatt', 'luftunderlag'], { sorter: ['liggunderlag'] }],
  [['uppblasbar'], { sorter: ['liggunderlag', 'kudde', 'sittunderlag'], egenskap: ['typ', ['luft', 'sjalvuppblasande', 'uppblasbar']] }],
  [['reselakan', 'sovlakan', 'innerlakan'], { sorter: ['lakan'] }],
  [['kupoltalt'], { sorter: ['talt'], egenskap: ['konstruktion', ['kupol', 'geodetiskt']] }],
  [['tunneltalt'], { sorter: ['talt'], egenskap: ['konstruktion', ['tunnel']] }],
  [['vandringstalt', 'fjalltalt', 'friluftstalt', 'talt$', 'talten$'], { sorter: ['talt'] }],
  [['trangiakok'], { sorter: ['komplett_kok'], egenskap: ['typ', ['stormkok']] }],
  [['stekpann'], { sorter: ['kastrull'], egenskap: ['typ', ['stekpanna']] }],
  [['gas$'], { sorter: ['bransle'] }],
  [['rodsprit', 'tsprit'], { sorter: ['bransle'], egenskap: ['typ', ['sprit']] }],
  [['kopp$', 'koppar$'], { sorter: ['kasa'] }],
  [['termos$', 'termosmugg', 'termosar'], { sorter: ['kasa', 'flaska'], egenskap: ['typ', ['termosmugg', 'termos']] }],
  [['tandstal', 'tandstick'], { sorter: ['eld'] }],
  [['vatskesystem', 'vattensack'], { sorter: ['dricksystem'] }],
  [['ulltroj'], { sorter: ['trojor', 'mellanlager', 'understall'], egenskap: ['material', ['ull']] }],
  [['ullunderstall', 'merinounderstall'], { sorter: ['understall'], egenskap: ['material', ['ull', 'blandat']] }],
  [['ull$'], { sorter: AV_ULL, egenskap: ['material', ['ull']] }],
  [['syntetjack', 'fiberjack'], { sorter: ['isolering'], egenskap: ['fyllning', ['syntet', 'blandat']] }],
  [['langkalsong'], { sorter: ['understall'], egenskap: ['plagg', ['byxor']] }],
  [['troja$', 'trojor$', 'trojan$'], { sorter: ['trojor', 'mellanlager', 'understall'], egenskap: ['plagg', ['langarmad', 'troja']] }],
  [['tshirt', 'tshort'], { sorter: ['trojor', 'understall'], egenskap: ['plagg', ['tshirt', 'kortarmad']] }],
  [['skjort'], { sorter: ['trojor'], egenskap: ['plagg', ['skjorta']] }],
  [['linne$', 'linnen$'], { sorter: ['understall'], egenskap: ['plagg', ['linne']] }],
  [['vast$', 'vastar$'], { sorter: ['mellanlager', 'vindklader'], egenskap: ['plagg', ['vast']] }],
  [['shorts'], { sorter: ['byxor'], egenskap: ['plagg', ['shorts', 'zipoff']] }],
  [['kjol'], { sorter: ['byxor'], egenskap: ['plagg', ['kjol']] }],
  [['zipoff'], { sorter: ['byxor'], egenskap: ['plagg', ['zipoff']] }],
  [['sock', 'vandringsstrump', 'ullstrump'], { sorter: ['strumpor'] }],
  [['halsduk', 'halsvarm'], { sorter: ['buff'] }],
  [['boxer'], { sorter: ['underklader'] }],
  [['beha', 'sportbh'], { sorter: ['bh'] }],
  [['trailsko', 'terrangsko', 'loparsko'], { sorter: ['kangor'], egenskap: ['typ', ['trailsko']] }],
  [['lagsko', 'lagaskor'], { sorter: ['kangor'], egenskap: ['typ', ['vandringssko', 'trailsko']] }],
  [['skor$', 'skorna$'], { sorter: ['kangor', 'lagerskor'] }],
  [['sandal'], { sorter: ['lagerskor'], egenskap: ['typ', ['sandal']] }],
  [['toffel', 'toffl'], { sorter: ['lagerskor'], egenskap: ['typ', ['toffel']] }],
  [['campsko', 'campingsko'], { sorter: ['lagerskor'] }],
  [['ficklamp', 'huvudlamp', 'lampa$', 'lampor$'], { sorter: ['pannlampa'] }],
  [['solcell'], { sorter: ['solpanel'] }],
  [['packpas', 'torrsack', 'drybag', 'tvattpas'], { sorter: ['packpasar'] }],
  [['tandborst', 'tandkram'], { sorter: ['toalett'] }],
  [['handduk'], { sorter: ['tvatt'] }],
  [['plaster'], { sorter: ['forband', 'skavsar'] }],
  [['mygghatt', 'myggjack'], { sorter: ['myggklader'] }],
  [['vandringsryggsack', 'trekkingryggsack', 'storryggsack'], { sorter: ['ryggsack'] }],
  [['dagstursryggsack', 'dagstursack', 'dagpack'], { sorter: ['dagsryggsack'] }],
  [['backpack', 'vaska', 'vaskor'], { sorter: ['ryggsack', 'dagsryggsack'] }],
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
  // Tre bokstäver ska börja ett ord, annars är blå en del av något annat.
  const finns = (etikett: string) => (ordet.length > 3 ? utanPrickar(etikett).includes(ordet) : ord(utanPrickar(etikett)).some((o) => o.startsWith(ordet)))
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

export function villkorForOrd(ordet: string): Villkor[] {
  const rattat = FELSTAVNINGAR[ordet] ?? ordet
  const villkor: Villkor[] = [{ typ: 'namn', monster: namnmonster(rattat) }]
  const enkelt = utanPrickar(rattat)
  if (/^jack(a|an|or|orna)$/.test(enkelt)) return [...villkor, ...JACKA]
  const kon = KON.find(([ord]) => ord.test(ordet))
  if (kon) return [{ typ: 'kon', kon: kon[1] }]
  const vardag = VARDAGSORD.find(([borjan]) => borjan.some((b) => (b.endsWith('$') ? enkelt === b.slice(0, -1) : enkelt.startsWith(b))))
  const sorter = sorterFor(enkelt)
  const sort: Villkor | null = vardag ? { typ: 'sort', ...vardag[1] } : sorter.length > 0 ? { typ: 'sort', sorter } : null
  // Ett ord som säger vad saken är ska börja ett ord i namnet. Annars ger yxa byxor och linne Softline.
  if (!sort) return villkor
  const helt = vardag?.[0].includes(`${enkelt}$`)
  return [{ typ: 'namn', monster: `(^|[ -])${helt ? `${[...rattat].map((b) => LIKA[b] ?? b).join('')}($|[ -])` : namnmonster(rattat)}` }, sort]
}

/** Ord som inte säger något om produkten: "min ryggsäck från osprey". De räknas bara när de står ensamma. */
const SMAORD = new Set(['från', 'med', 'till', 'för', 'och', 'av', 'en', 'ett', 'min', 'mitt', 'mina', 'modell', 'modellen', 'märke', 'märket', 'storlek', 'liter'])

const KON: readonly (readonly [RegExp, 'herr' | 'dam'])[] = [
  [/^(dam|dame|damer|damen|dammodell|kvinna|kvinnor|tjej)$/, 'dam'],
  [/^(herr|herre|herrar|herrmodell|man|män|kille)$/, 'herr'],
]

/** "60 liter", "60l", "1,5 l" och "60-liters". */
const VOLYM = /(?<![\p{L}\p{N}])(\d{1,3}(?:[.,]\d{1,2})?)[\s-]*(?:l|liter|liters)(?![\p{L}\p{N}])/giu

/** Den som skriver 60 liter minns ofta bara ungefär, så volymer från 10 liter får skilja en tiondel. Mindre är exakta. */
function volymer(liter: number): number[] {
  const marginal = liter < 10 ? 0 : Math.floor(liter / 10)
  const fran = Math.ceil(liter - marginal)
  return marginal === 0 ? [liter] : Array.from({ length: Math.floor(liter + marginal) - fran + 1 }, (_, i) => fran + i)
}

/** Volymen man skrev, eller null. "osprey 60" är inte en volym, men "osprey 60 l" är det. */
export function soktVolym(text: string): number | null {
  const tal = [...text.toLowerCase().matchAll(VOLYM)][0]?.[1]
  return tal ? Number(tal.replace(',', '.')) : null
}

const ANTALSORD: Readonly<Record<string, number>> = { en: 1, två: 2, tre: 3, fyra: 4, fyr: 4 }
/** "2 personer", "2-personstält", "2 pers" och "tvåmanstält". Det som står efter, som tält, söks för sig. */
const PERSONER = /(?<![\p{L}\p{N}])(\d{1,2}|en|två|tre|fyra|fyr)[\s-]*(?:personers|personer|persons|person|pers|manna|mans|man)(?=tält|$|[^\p{L}\p{N}])/giu

/** "-5", "minus 5" och "0 grader". Gäller bara när man söker en sovsäck, annars är det siffror i ett namn. */
const TEMPERATUR = /(?:(?<=\s)(-|−|–|minus\s*)(\d{1,2})(?:\s*(?:grader|°c?|c(?!\p{L})))?|(?<=\s)(\d{1,2})\s*(?:grader|°c?))(?![\p{L}\p{N}])/giu
const SOVER = /sovs|quilt/i

const RYGGSACKAR: readonly string[] = ['ryggsack', 'dagsryggsack']
const modelltal = (liter: readonly number[]) => `(^|[^0-9.,])(${liter.join('|').replaceAll('.', '[.]')})($|[^0-9])`

/** En del av söktexten och villkoren för den: minst ett av dem ska stämma. Antal personer och volymer har inget ord. */
export interface Sokdel {
  ord: string | null
  villkor: Villkor[]
}

/** Söktexten i delar. Alla delar ska stämma för en träff. */
export function sokdelar(text: string): Sokdel[] {
  const matt: Sokdel[] = []
  const resten = text
    .toLowerCase()
    .replace(TEMPERATUR, (hela, _minus: string | undefined, kallt: string | undefined, varmt: string | undefined) => {
      if (!SOVER.test(text)) return hela
      const grader = kallt ? -Number(kallt) : Number(varmt)
      matt.push({ ord: null, villkor: [{ typ: 'sort', sorter: ['sovsack', 'quilt'], egenskap: ['komfort_temp_c', TEMPERATURER(grader - 5, grader + 2)] }] })
      return ' '
    })
    .replace(PERSONER, (_, antal: string) => {
      matt.push({ ord: null, villkor: [{ typ: 'personer', antal: ANTALSORD[antal] ?? Number(antal) }] })
      return ' '
    })
    .replace(VOLYM, (_, tal: string) => {
      // Volymen står ofta också i namnet, som Nalgene 1L, och då har produkten inte alltid egenskapen.
      const ihop = tal.replace(/[.,]/, '[.,]')
      const liter = volymer(Number(tal.replace(',', '.')))
      matt.push({ ord: null, villkor: [{ typ: 'volym', liter }, { typ: 'modelltal', liter }, { typ: 'namn', monster: `(^|[^0-9.,])${ihop} ?l($|[^a-z])` }] })
      return ' '
    })
    .replace(/(?<![\p{L}\p{N}])t-shirt/gu, 'tshirt')
    // "exos58" är Exos 58, och "damjacka" är en jacka för dam.
    .replace(/(\p{L}{3,})(\d{2,})/gu, '$1 $2')
    .replace(/(?<![\p{L}\p{N}])(dam|herr)(?=(?:ryggsäck|ryggsack|jack|byx|känga|kängor|kanga|kangor|sovsäck|skalj|regn|dunj))/gu, '$1 ')
  const alla = resten.match(/[\p{L}\p{N}]+/gu) ?? []
  const viktiga = alla.filter((o) => !SMAORD.has(o))
  const orden = viktiga.length > 0 || matt.length > 0 ? viktiga : alla
  return [...orden.slice(0, MAX_ORD).map((o) => ({ ord: o, villkor: villkorForOrd(o) })), ...matt]
}

/** Söktexten som villkor: för varje sökord ska minst ett av ordets villkor stämma. */
export function sokvillkor(text: string): Villkor[][] {
  return sokdelar(text).map((d) => d.villkor)
}

/** Det som behövs av en produkt för att se om den passar en sökning. */
export type Sokbar = Pick<Produkt, 'marke' | 'modell' | 'version' | 'underkategori' | 'egenskaper'>

/** Samma urval som filtret till databasen (somFilter), för produkter som redan är hämtade. */
export function passar(v: Villkor, p: Sokbar): boolean {
  const e = p.egenskaper ?? {}
  const arNagot = (nyckel: string, varden: readonly string[]) => e[nyckel] !== undefined && e[nyckel] !== null && varden.includes(String(e[nyckel]))
  switch (v.typ) {
    case 'namn': {
      const monster = new RegExp(v.monster, 'i')
      return [p.marke, p.modell, p.version].some((t) => !!t && monster.test(t))
    }
    case 'personer':
      return arNagot('personer', [String(v.antal)])
    case 'kon':
      return arNagot('kon', [v.kon]) || arNagot('passform', [v.kon])
    case 'volym':
      return arNagot('volym_l', v.liter.map(String))
    case 'modelltal':
      return RYGGSACKAR.includes(p.underkategori) && new RegExp(modelltal(v.liter), 'i').test(p.modell)
    case 'sort':
      return v.sorter.includes(p.underkategori) && (!v.egenskap || arNagot(v.egenskap[0], v.egenskap[1]))
  }
}

/** Passar produkten hela söktexten? */
export function passarSokning(delar: readonly Sokdel[], p: Sokbar): boolean {
  return delar.every((d) => d.villkor.some((v) => passar(v, p)))
}

function somFilter(v: Villkor): string {
  if (v.typ === 'namn') return ['marke', 'modell', 'version'].map((k) => `${k}.imatch."${v.monster}"`).join(',')
  if (v.typ === 'personer') return `egenskaper->>personer.eq.${v.antal}`
  if (v.typ === 'kon') return `egenskaper->>kon.eq.${v.kon},egenskaper->>passform.eq.${v.kon}`
  if (v.typ === 'volym') return `egenskaper->>volym_l.in.(${v.liter.map((l) => `"${l}"`).join(',')})`
  if (v.typ === 'modelltal') return `and(underkategori.in.(${RYGGSACKAR.join(',')}),modell.imatch."${modelltal(v.liter)}")`
  const sort = `underkategori.in.(${v.sorter.join(',')})`
  return v.egenskap ? `and(${sort},egenskaper->>${v.egenskap[0]}.in.(${v.egenskap[1].join(',')}))` : sort
}

/** Filtren för en söktext, i PostgREST:s or-format. Lägg till varje filter med .or(), så att alla sökord ska stämma. */
export function sokfilter(text: string): string[] {
  return sokvillkor(text).map((villkor) => villkor.map(somFilter).join(','))
}

/** Vardagsorden och sorternas namn utan prickar, som stavningen av ett sökord kan rättas till. */
export function sortord(): string[] {
  const namn = KATEGORIER.flatMap((k) => k.under.flatMap((u) => ord(utanPrickar(u.etikett))))
  return [...new Set([...namn, ...VARDAGSORD.flatMap(([borjan]) => borjan.map((b) => b.replace('$', ''))), 'jacka'])].filter((o) => o.length >= 4)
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
