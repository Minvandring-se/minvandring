// Handlingslistan: enheter för mängder och butikens avdelningar. Rena funktioner utan databas.
// Nycklarna står också i supabase/migrations/20261124230000_handlingslista.sql, och ett test kontrollerar det.

import { ENHETER, type Enhet } from '@/lib/typer'

// Enheterna ligger i typer.ts, eftersom raderna där använder dem.
export { ENHETER, type Enhet }

export const arEnhet = (v: string): v is Enhet => (ENHETER as readonly string[]).includes(v)

/** Avdelningarna i den ordning man går genom en svensk mataffär. */
export const AVDELNINGAR = [
  { nyckel: 'frukt_gront', etikett: 'Frukt och grönt' },
  { nyckel: 'brod', etikett: 'Bröd' },
  { nyckel: 'mejeri', etikett: 'Mejeri och ägg' },
  { nyckel: 'kott_fisk', etikett: 'Kött, fisk och chark' },
  { nyckel: 'torrvaror', etikett: 'Pasta, ris, gryn och mjöl' },
  { nyckel: 'kryddor_konserver', etikett: 'Kryddor och konserver' },
  { nyckel: 'fryst', etikett: 'Fryst' },
  { nyckel: 'snacks', etikett: 'Godis, nötter och snacks' },
  { nyckel: 'dryck', etikett: 'Dryck, kaffe och te' },
  { nyckel: 'friluft', etikett: 'Friluftsmat' },
  { nyckel: 'ovrigt', etikett: 'Övrigt' },
] as const
export type Avdelning = (typeof AVDELNINGAR)[number]['nyckel']

export const arAvdelning = (v: string): v is Avdelning => AVDELNINGAR.some((a) => a.nyckel === v)

// Ord i varans namn som avgör avdelningen. Det längsta ord som passar gäller, oavsett avdelning, så att
// "kanelbulle" går före "kanel" och "pepparkakor" före "peppar". Ord på högst fyra bokstäver ("ost", "te", "ris",
// "salt") räknas bara som hela ord, så att "frukost" inte blir ost och "baguette" inte blir te. Orden i SLUTLED räknas
// också som sista led i ett sammansatt ord, och då med hela ordets längd: "rågmjöl" är mjöl, "falukorv" korv och
// "hallonsaft" saft.
const ORD: Record<Exclude<Avdelning, 'friluft' | 'ovrigt'>, readonly string[]> = {
  kryddor_konserver: [
    'kokosmjölk', 'kokosgrädde', 'buljong', 'buljongtärning', 'fond', 'salt', 'peppar', 'krydda', 'kryddor', 'kryddmix', 'olja', 'olivolja',
    'rapsolja', 'vinäger', 'soja', 'sojasås', 'ketchup', 'senap', 'tomatpuré', 'krossade tomater', 'konserv', 'bönor', 'linser', 'kikärtor',
    'tonfisk', 'sylt', 'honung', 'socker', 'pesto', 'ajvar', 'curry', 'chili', 'kanel', 'soppa', 'tomatsoppa', 'varma koppen',
    'rostad lök', 'jordnötssmör', 'nutella', 'sirap', 'buljongpulver', 'lingonsylt', 'hallonsylt', 'jordgubbssylt',
    'citronsaft', 'limesaft', 'citronjuice', 'sås', 'majonnäs', 'dressing', 'vinägrett', 'oliver', 'kapris', 'sardiner', 'ansjovis',
    'tahini', 'sambal', 'tacosås', 'kryddpeppar', 'marmelad', 'gelé', 'äppelmos',
  ],
  snacks: [
    'choklad', 'godis', 'nötter', 'nötmix', 'cashew', 'cashewnötter', 'mandel', 'mandlar', 'jordnöt', 'jordnötter', 'chips', 'russin',
    'torkad frukt', 'dadlar', 'proteinbar', 'müslibar', 'energibar', 'snickers', 'kex', 'kakor', 'pepparkakor', 'pepparkaka', 'studentmix',
    'ostbågar', 'pinnar', 'salta pinnar', 'lökringar', 'popcorn', 'lakrits', 'mintkola', 'digestivekex', 'havrekex', 'mariekex',
    'riskaka', 'riskakor', 'valnötter', 'hasselnötter', 'pistagenötter', 'kokosflingor',
  ],
  dryck: [
    'kaffe', 'snabbkaffe', 'pulverkaffe', 'te', 'tepåse', 'tepåsar', 'kakao', 'oboy', 'saft', 'juice', 'läsk', 'vatten', 'dryck',
    'sportdryck', 'buljongdryck', 'latte', 'cappuccino', 'blåbärssoppa', 'nyponsoppa', 'havredryck', 'mjölkdryck', 'dricka',
    'apelsinjuice', 'nektar', 'örtte', 'varm choklad', 'chokladdryck', 'mandeldryck', 'sojadryck',
  ],
  brod: [
    'knäckebröd', 'tunnbröd', 'bröd', 'tortilla', 'tortillabröd', 'wrap', 'wraps', 'polarbröd', 'bulle', 'kanelbulle', 'baguette', 'krisprolls',
    'grissini', 'skorpor', 'pitabröd', 'bagel', 'croissant', 'ciabatta', 'fralla', 'frallor', 'tacoskal', 'pizzadeg',
  ],
  kott_fisk: [
    'korv', 'salami', 'skinka', 'bacon', 'kött', 'köttfärs', 'färs', 'kyckling', 'lax', 'fisk', 'torsk', 'renskav', 'chark', 'pålägg',
    'fläsk', 'rostbiff', 'leverpastej', 'pastej', 'kaviar', 'makrill', 'sill', 'räkor', 'laxfilé', 'gravlax',
    'nöt', 'lamm', 'gris', 'kalv', 'ren', 'älg', 'hjort', 'rådjur', 'vildsvin', 'vilt', 'hare', 'kanin', 'anka', 'gås', 'kalkon', 'höna',
    'lever', 'kassler', 'karré', 'fläskfilé', 'entrecote', 'högrev', 'chorizo', 'blodpudding', 'sylta', 'strömming', 'abborre', 'gädda',
    'sej', 'kolja', 'rödspätta', 'hälleflundra', 'sik', 'siklöja', 'röding', 'öring', 'böckling', 'musslor', 'kräftor', 'skaldjur',
    'krabba', 'bläckfisk', 'köttbullar', 'biff', 'ål', 'gös', 'vitling', 'kummel', 'flundra', 'fiskbullar', 'stekfläsk', 'sidfläsk',
    // Vegetariskt protein står i kylen nära charken.
    'tofu', 'sojaprotein', 'veteprotein', 'mykoprotein', 'sojafärs', 'quorn', 'oumph', 'halloumiburgare',
  ],
  mejeri: [
    'mjölk', 'grädde', 'smör', 'ost', 'mjukost', 'hushållsost', 'västerbottensost', 'smältost', 'parmesan', 'halloumi', 'fetaost',
    'yoghurt', 'fil', 'filmjölk', 'kvarg', 'crème fraiche', 'ägg', 'mjölkpulver', 'risifrutti', 'kesella', 'keso',
    'gräddfil', 'lättfil', 'mellanfil', 'kefir', 'färskost', 'mozzarella', 'cheddar', 'getost', 'brie', 'margarin', 'matfett',
    'matfettsblandning', 'bregott', 'havregurt', 'sojagurt', 'soygurt', 'matlagningsbas', 'fraiche', 'salladsost',
  ],
  torrvaror: [
    'pasta', 'spagetti', 'makaroner', 'nudlar', 'ris', 'couscous', 'bulgur', 'quinoa', 'havregryn', 'gryn', 'müsli', 'flingor',
    'potatismos', 'pulver', 'mjöl', 'vetemjöl', 'gröt', 'tortellini', 'granola', 'basmatiris', 'jasminris', 'fullkornsris', 'risgryn',
    'mjölblandning', 'mjölmix', 'pannkaksmix', 'våfflemix', 'våffelmix', 'bakmix', 'kakmix', 'bakpulver', 'jäst', 'torrjäst', 'maizena', 'majsstärkelse',
    'välling', 'semolina', 'polenta', 'råris', 'vildris', 'snabbris', 'matvete', 'hirs', 'bovete', 'havrekli', 'vetekli', 'vetegroddar',
    'linfrö', 'solrosfrö', 'solrosfrön', 'pumpafrö', 'pumpafrön', 'chiafrö', 'chiafrön', 'sesamfrö', 'sesamfrön', 'ströbröd', 'lasagneplattor',
    'gnocchi', 'risnudlar',
  ],
  frukt_gront: [
    'potatis', 'lök', 'vitlök', 'morot', 'morötter', 'gurka', 'tomat', 'tomater', 'paprika', 'äpple', 'äpplen', 'banan', 'bananer',
    'apelsin', 'citron', 'avokado', 'sallad', 'kål', 'svamp', 'frukt', 'grönsak', 'grönsaker', 'bär', 'melon', 'vattenmelon',
    'honungsmelon', 'blåbär', 'lingon', 'zucchini', 'broccoli', 'vitkål', 'rödkål',
    'hallon', 'hjortron', 'jordgubbar', 'jordgubbe', 'ananas', 'aprikos', 'björnbär', 'plommon', 'päron', 'druvor', 'vindruvor', 'kiwi',
    'mango', 'lime', 'persika', 'nektarin', 'körsbär', 'vinbär', 'krusbär', 'tranbär', 'smultron', 'mandarin', 'clementin', 'grapefrukt',
    'granatäpple', 'fikon', 'kålrot', 'palsternacka', 'rotselleri', 'selleri', 'rädisa', 'rädisor', 'rödbeta', 'rödbetor', 'rättika',
    'purjolök', 'majrova', 'jordärtskocka', 'sötpotatis', 'ingefära', 'spenat', 'ruccola', 'mangold', 'sparris', 'majskolv', 'ärtor',
    'sockerärtor', 'champinjon', 'champinjoner', 'kantarell', 'kantareller', 'aubergine', 'pumpa', 'squash', 'sallat', 'persilja', 'dill',
    'basilika', 'koriander', 'örter', 'vattenkrasse', 'pepparrot', 'rotfrukter', 'ärtskott', 'groddar',
  ],
  fryst: ['fryst', 'frysta', 'glass', 'fiskpinnar', 'pommes frites'],
}

/** Ord som också känns igen som sista led i ett sammansatt ord, med hela ordets längd. */
const SLUTLED = new Set(['mjöl', 'gröt', 'gryn', 'bröd', 'korv', 'kött', 'färs', 'lax', 'sill', 'fisk', 'kål', 'lök', 'bär', 'sås', 'saft', 'kex', 'biff', 'ris', 'sylt', 'olja', 'juice', 'nektar', 'dryck', 'dricka', 'soppa', 'marmelad'])

/** Högst så här många bokstäver: då räknas ordet bara som ett helt ord. */
const KORT = 4

const ALLA_ORD = Object.entries(ORD).flatMap(([avdelning, ord]) => ord.map((o) => ({ ord: o, avdelning: avdelning as Avdelning })))

/**
 * Hur väl ordet passar namnet: längden på det som passar och var det slutar, eller null. Ett långt ord passar var
 * som helst, ett kort som ett helt ord eller, för orden i SLUTLED, som sista led i ett ord.
 */
function traff(namn: string, ord: string): { langd: number; slut: number; led: boolean } | null {
  let basta: { langd: number; slut: number; led: boolean } | null = null
  if (ord.length > KORT) {
    const i = namn.lastIndexOf(ord)
    if (i >= 0) basta = { langd: ord.length, slut: i + ord.length, led: false }
  }
  for (const m of namn.matchAll(/\p{L}+/gu)) {
    const t = m[0]
    const slut = m.index + t.length
    if (t === ord) basta = { langd: t.length, slut, led: false }
    else if (SLUTLED.has(ord) && t.endsWith(ord) && t.length > (basta?.langd ?? 0)) basta = { langd: t.length, slut, led: true }
  }
  return basta
}

/** Avdelningen som passar namnet bäst: längst träff, sedan hela ord före sista led, sedan den som står sist i namnet. */
function gissa(namn: string): Avdelning | null {
  let basta: { avdelning: Avdelning; langd: number; slut: number; led: boolean } | null = null
  for (const { ord, avdelning } of ALLA_ORD) {
    const t = traff(namn, ord)
    if (!t) continue
    if (!basta || t.langd > basta.langd || (t.langd === basta.langd && (basta.led && !t.led ? true : basta.led === t.led && t.slut > basta.slut))) basta = { avdelning, ...t }
  }
  return basta?.avdelning ?? null
}

/**
 * Avdelningen för en vara: den som är vald, eller en gissning utifrån namnet. Det som står före "med", "utan", "i" och
 * komma avgör först ("Lax kokt m. salt" är lax, "Tonfisk i olja" tonfisk), och hela namnet bara när början inte räcker.
 * Friluftsmat är för påsar ur matkatalogen, och det som inte går att gissa hamnar i Övrigt.
 */
export function avdelningFor(namn: string, vald: string | null | undefined): Avdelning {
  if (vald && arAvdelning(vald)) return vald
  const n = namn.toLowerCase()
  const borjan = n.split(/,|\(|\s(?:m\.|u\.|med|utan|i|till)\s/)[0]
  return gissa(borjan) ?? gissa(n) ?? 'ovrigt'
}
