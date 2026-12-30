// Livsmedlens grupper: vilka som är maträtter, och allergenerna för enkla råvaror. Rena funktioner utan databas.
// Reglerna står också i docs/katalog/livsmedel.md. Ändra båda ställena samtidigt.
import type { Allergen, FlerAllergen, Kostinfo } from './kost'

/**
 * Grupperna i Livsmedelsverkets indelning som är färdiga rätter, inte råvaror. De kommer efter råvarorna när man
 * söker, eftersom man oftast skriver in det man själv köper och lagar.
 */
export const MATRATTSGRUPPER: readonly string[] = [
  'Kötträtt',
  'Sås i maträtt',
  'Cerealierätter t.ex. klimp, risotto, pannkakor med fyllning, couscous, smörgåsar',
  'Fisk- och skaldjursrätt',
  'Grönsaksrätter',
  'Potatisrätter',
  'Soppa',
  'Matpaj eller pizza',
  'Baljväxträtter',
  'Pastarätter',
  'Färdigsallad',
  'Äggrätter',
  'Svamprätter',
  'Smörgåsar',
  'Maträtter och efterrätter',
  'Livsmedelsrätter och ingredienser',
  'Pannkaka eller våffla',
  'Dessert',
]

export const arMatratt = (grupp: string | null): boolean => grupp !== null && MATRATTSGRUPPER.includes(grupp)

// ─── Allergener ──────────────────────────────────────────────────────────────

/** Grupperna där allt är mjölk eller gjort på mjölk. */
const MEJERI = ['Mjölk', 'Fil och yoghurt', 'Grädde', 'Smör', 'Hårdost', 'Lagrad ost', 'Halvhård ost', 'Mjukost', 'Ost', 'Färskost', 'Övriga ostprodukter', 'Mejeriprodukter', 'Övriga mjölkprodukter']

/** Enkla råvaror: grupper där allergenerna går att utläsa ur gruppen och namnet. */
const ENKLA = [
  ...MEJERI,
  'Ägg',
  'Fisk',
  'Fisk och skaldjur',
  'Rött kött',
  'Fågel',
  'Innanmat och inälvsmat',
  'Andra djurfetter',
  'Grönsaker och svamp',
  'Grönsaker, rotfrukter och svamp',
  'Frukt och bär',
  'Potatis och stärkelserika rötter',
  'Baljväxter',
  'Nöt, frö eller kärna',
  'Ris eller annat spannmål',
  // Inte 'Spannmål och spannmålsprodukter': gruppen blandar deg, lasagne och snacks, så allergenerna är okända.
  'Cerealier eller cerealielika mjölprodukter och derivat',
  'Pasta och liknande produkter',
  'Vegetabiliskt fett och olja',
  'Krydda',
  'Socker, honung eller sirap',
  'Vatten',
]

/**
 * Ord som visar att ett livsmedel i en enkel grupp ändå är sammansatt, till exempel "Kycklingfilé panerad",
 * "Leverpastej" eller "Risgrynsgröt". Då är allergenerna okända.
 */
// Bara "biff" räcker inte, eftersom Ryggbiff och Rostbiff är rena köttbitar.
const SAMMANSATT =
  /panerad|pastej|korv|pudding|bröd|kebab|marinerad|soppa|sås|gratäng|fyllning|färdig|smaksatt|kryddad|choklad|glass|kaka|kex|müsli|granola|gröt|margarin|gryta|sauté|stuvad|sufflé|palt|lasagne(?!plattor)|deg\b|sushi(?!ris)|masala|tikka|hemlagad|blandning(?!.*(\s|^)(vete|råg|korn|havre))|mix|grönsaksbas|buljong|fond\b|burgare|hasselback|saffransris|krokar|chips|leverbiff|grönsaksbiff|rödbetsbiff/

/**
 * Pålägg och andra charkvaror kan innehålla mjölkprotein, soja eller druvsocker med mera. Bara för kött och fågel, så
 * att Champinjon skivad förblir enkel. "Tillagad" och "stekt" räknas som rent kött.
 */
const PALAGG = /skivad|tunna skivor|bacon|kassler|rökt|rimmad/

/**
 * Livsmedel i Livsmedelsverkets råvarugrupper där allergenerna är kända trots att de är sammansatta. Listan tar med
 * allergener som troligen ingår, eftersom en varning för mycket är bättre än en för lite.
 */
const KANDA: readonly { grupp: string; namn: RegExp; allergener: readonly Allergen[] }[] = [
  // En blandning kan innehålla jordnötter.
  { grupp: 'Nöt, frö eller kärna', namn: /^nötter blandade (naturella|rostade m\. salt)$/, allergener: ['jordnotter', 'notter'] },
  // Gruppen blandar rena nötter och frön med sammansatta snacks, så bara de rena har kända allergener. Andra är okända.
  { grupp: 'Nöt eller frö produkt', namn: /^jordnöt/, allergener: ['jordnotter'] },
  { grupp: 'Nöt eller frö produkt', namn: /^(cashew|pistasch|macadamia|sötmandel|mandelmjöl)/, allergener: ['notter'] },
  { grupp: 'Nöt eller frö produkt', namn: /^(sesamfrö|tahini)/, allergener: ['sesam'] },
  // Friterad ost är panerad, och smaksatt sill kan ha senap, ägg och mjölk i lagen.
  { grupp: 'Mjukost', namn: /camembert friterad$/, allergener: ['gluten', 'agg', 'mjolk'] },
  { grupp: 'Fisk', namn: /^sill inlagd olika smaker$/, allergener: ['agg', 'fisk', 'mjolk', 'senap'] },
  { grupp: 'Spannmål och spannmålsprodukter', namn: /^deg filodeg/, allergener: ['gluten'] },
  { grupp: 'Spannmål och spannmålsprodukter', namn: /^lasagne nötfärs$/, allergener: ['gluten', 'agg', 'mjolk', 'selleri'] },
  { grupp: 'Innanmat och inälvsmat', namn: /^(lever|njur)palt$/, allergener: ['gluten'] },
  { grupp: 'Grönsaker, rotfrukter och svamp', namn: /^grönsakssufflé$/, allergener: ['gluten', 'agg', 'mjolk'] },
]

/**
 * "m." följt av något annat än salt, ben, skinn, skal, svål, lag, vatten, olja, fett eller ägg betyder att något
 * mer ingår, till exempel "Kyckling m. bacon jordnötter banan". Då är allergenerna okända.
 */
const MED_NAGOT = / m\. (?!salt|ben|skinn|skal|svål|lag\b|vatten|olja|fett|ägg)/

/** Vete utom bovete, som inte innehåller gluten. */
// Korn bara som spannmålet (Korngryn, Kornmjöl), inte "krossade korn" av bovete eller hirs.
const GLUTEN = /(?<!bo)vete|^råg|[\s-]råg|råg(mjöl|kross|flingor|kli)|^korn|[\s-]korn(gryn|mjöl|flingor)|\skorn\s.*(vete|råg|havre)|havre|dinkel|spelt|emmer|kamut|bulgur|couscous|mannagryn|seitan|graham/

const ORD: readonly [Allergen, RegExp][] = [
  ['gluten', GLUTEN],
  ['jordnotter', /jordnöt/],
  ['notter', /mandl|mandel(?!potatis)|hasselnöt|valnöt|cashew|pekannöt|paranöt|pistage|pistasch|macadamia|nötmix|(^|\s)nötter/],
  ['sesam', /sesam|tahini/],
  ['soja', /soja|tofu|tempeh|edamame/],
  ['lupin', /lupin/],
  ['selleri', /selleri(?!kål)/],
  ['senap', /senap/],
  // Ägg som eget ord eller början på ett ord (Äggula, äggnudlar), inte "lägg" som i Lamm lägg.
  ['agg', /(^|[^a-zåäö])ägg/],
]

/** Kräftdjur och blötdjur, bara i fiskgrupperna, så att till exempel Ostronskivling inte räknas. */
const KRAFTDJUR = /räk|krabb|hummer|kräft|langust|scampi/
const BLOTDJUR = /mussl|ostron|bläckfisk|snäck|snigel|calamar/

/** Allergenerna i EU:s lista som orden i namnet visar, i listans ordning. */
function iNamnet(namn: string): Allergen[] {
  return ORD.filter(([, re]) => re.test(namn)).map(([a]) => a)
}

/**
 * Allergenerna för ett livsmedel, bara för enkla råvaror. null betyder okänt: sammansatta livsmedel och färdiga rätter
 * kan innehålla vad som helst, och okänt räknas aldrig som att livsmedlet passar. En tom lista betyder att det inte
 * innehåller någon av de 14.
 *
 * - Mejerigrupperna innehåller alltid mjölk, även laktosfria (mjölkprotein). Ägg innehåller ägg.
 * - Fisk innehåller fisk. I "Fisk och skaldjur" avgör namnet: räkor och kräftor är kräftdjur, musslor blötdjur.
 * - Pasta innehåller gluten om den inte är gjord på ris, majs eller baljväxter eller kallas glutenfri.
 * - Torkad frukt, fruktchips och tillagad rödkål är okända, eftersom de kan innehålla svaveldioxid.
 * - Raffinerade oljor räknas inte som allergener (EU:s undantag), utom sesam- och jordnötsolja. Vetegroddsolja och
 *   kallpressade oljor behåller allergenerna i namnet (vetegroddsolja är gluten).
 * - Några sammansatta livsmedel i råvarugrupperna har kända allergener (KANDA), till exempel Leverpalt.
 * - Annars avgör orden i namnet: vete, råg, korn, havre och dinkel är gluten, mandel och hasselnöt nötter, och så vidare.
 */
export function allergenerForLivsmedel(namn: string, grupp: string | null): Allergen[] | null {
  if (grupp === null) return null
  const n = namn.toLowerCase()
  const kand = KANDA.find((k) => k.grupp === grupp && k.namn.test(n))
  if (kand) return [...kand.allergener]
  if (!ENKLA.includes(grupp)) return null
  if (SAMMANSATT.test(n) || MED_NAGOT.test(n)) return null
  if ((grupp === 'Rött kött' || grupp === 'Fågel' || grupp === 'Innanmat och inälvsmat') && PALAGG.test(n)) return null
  if (grupp === 'Frukt och bär' && /torkad|torkade|torkat/.test(n)) return null
  if (/rödkål/.test(n) && /tillagad/.test(n)) return null
  if (grupp === 'Nöt, frö eller kärna' && /blandade/.test(n)) return null

  const ut = new Set<Allergen>(iNamnet(n))
  if (MEJERI.includes(grupp)) ut.add('mjolk')
  if (grupp === 'Ägg') ut.add('agg')
  if (grupp === 'Fisk' || grupp === 'Fisk och skaldjur') {
    if (KRAFTDJUR.test(n)) ut.add('kraftdjur')
    if (BLOTDJUR.test(n)) ut.add('blotdjur')
    // Skaldjur är inte fisk.
    if (!ut.has('kraftdjur') && !ut.has('blotdjur')) ut.add('fisk')
  }
  if (grupp === 'Pasta och liknande produkter' && !/(^|\s)ris|risnudl|glasnudl|majs|bön|lins|kikärt|mung|glutenfri/.test(n)) ut.add('gluten')
  // Undantaget gäller bara raffinerade oljor. Vetegroddsolja och kallpressade oljor behåller sina allergener.
  if (grupp === 'Vegetabiliskt fett och olja' && !/vetegrodd|kallpressad/.test(n)) {
    for (const a of [...ut]) if (a !== 'sesam' && a !== 'jordnotter') ut.delete(a)
  }
  const ordning: readonly Allergen[] = ['gluten', 'kraftdjur', 'agg', 'fisk', 'jordnotter', 'soja', 'mjolk', 'notter', 'selleri', 'senap', 'sesam', 'svaveldioxid', 'lupin', 'blotdjur']
  return ordning.filter((a) => ut.has(a))
}

const BALJVAXTER = /(?<!hj|kron|jord)ärt(?!skock)|(?<!kaffe|kakao|vanilj|soja)bön|haricot|lins(?!frö)|hummus|falafel|glasnudl|alfalfa/
const PINJENOTTER = /pinje/

/**
 * Baljväxter (ärter, linser och bönor), bovete och pinjenötter i ett livsmedel, efter namnet och gruppen. null när
 * allergenerna är okända eller livsmedlet är sammansatt: då kan det innehålla vad som helst. Soja, jordnötter och lupin
 * står för sig bland de 14 och räknas inte som baljväxter här.
 */
export function flerAllergenerForLivsmedel(namn: string, grupp: string | null): FlerAllergen[] | null {
  const n = namn.toLowerCase()
  // Blandade nötter kan ha pinjenötter, och de andra i listan är sammansatta.
  if (allergenerForLivsmedel(namn, grupp) === null || KANDA.some((k) => k.grupp === grupp && k.namn.test(n) && !/^Nöt eller frö/.test(k.grupp))) return null
  // Glutenfri pasta görs ofta på bland annat ärter eller linser. Bara den som är hel på majs är känd.
  if (/glutenfri/.test(n) && !/100%/.test(n)) return null
  // Raffinerad olja räknas som för de 14.
  if (grupp === 'Vegetabiliskt fett och olja') return []
  const ut: FlerAllergen[] = []
  if (BALJVAXTER.test(n) || (grupp === 'Baljväxter' && !/soja/.test(n))) ut.push('baljvaxter')
  if (/bovete/.test(n)) ut.push('bovete')
  if (PINJENOTTER.test(n)) ut.push('pinjenotter')
  return ut
}

/**
 * Det namnet säger om en ingrediens som annars är okänd, till exempel "Torkade ärter" eller "Linssoppa". Ger en varning
 * för det, och allt annat är fortfarande okänt. null när namnet inte säger något.
 */
export function kostForNamn(namn: string): Kostinfo | null {
  const n = namn.toLowerCase()
  const fler: FlerAllergen[] = [...(BALJVAXTER.test(n) ? ['baljvaxter' as const] : []), ...(/bovete/.test(n) ? ['bovete' as const] : []), ...(PINJENOTTER.test(n) ? ['pinjenotter' as const] : [])]
  return fler.length ? { vegetarisk: null, vegansk: null, glutenfri: null, laktosfri: null, allergener: null, fler_allergener: fler, delvis: true } : null
}

// ─── Huvudgrupper och kost i matkatalogen ────────────────────────────────────

/**
 * Livsmedelsverkets drygt 90 grupper samlade i några huvudgrupper, som rutor att välja i matkatalogen. En grupp som
 * inte står här finns bara i sökningen.
 */
export const HUVUDGRUPPER: readonly { nyckel: string; etikett: string; grupper: readonly string[] }[] = [
  {
    nyckel: 'kott',
    etikett: 'Kött och fågel',
    grupper: ['Rött kött', 'Fågel', 'Innanmat och inälvsmat', 'Korv eller liknande produkt', 'Konserverat kött', 'Kött eller köttprodukter', 'Andra djurfetter'],
  },
  { nyckel: 'fisk', etikett: 'Fisk och skaldjur', grupper: ['Fisk', 'Fisk- och skaldjursprodukt', 'Fisk och skaldjur'] },
  // Alternativen till mjölk, till exempel havregurt, står bredvid mejerivarorna. De räknas inte som mejeri för allergenerna.
  { nyckel: 'mejeri', etikett: 'Mejeri och ägg', grupper: [...MEJERI, 'Ägg', 'Vegetabiliska mejeriprodukter'] },
  {
    nyckel: 'spannmal',
    etikett: 'Gryn, pasta och bröd',
    grupper: [
      'Ris eller annat spannmål',
      'Pasta och liknande produkter',
      'Cerealier eller cerealielika mjölprodukter och derivat',
      'Spannmål och spannmålsprodukter',
      'Frukostflingor',
      'Ojäst bröd',
      'Jäst bröd',
      'Övriga bröd',
      'Baknings ingrediens',
    ],
  },
  { nyckel: 'gronsaker', etikett: 'Grönsaker och potatis', grupper: ['Grönsaker och svamp', 'Grönsaker, rotfrukter och svamp', 'Grönsaksprodukter', 'Potatis och stärkelserika rötter'] },
  { nyckel: 'frukt', etikett: 'Frukt och bär', grupper: ['Frukt och bär', 'Processad frukt och bär', 'Sylt eller marmelad'] },
  {
    nyckel: 'baljvaxter',
    etikett: 'Baljväxter, nötter och frön',
    grupper: ['Baljväxter', 'Vegetariska produkter', 'Nöt, frö eller kärna', 'Nöt eller frö produkt'],
  },
  {
    nyckel: 'smak',
    etikett: 'Fett och smaksättning',
    grupper: [
      'Vegetabiliskt fett och olja',
      'Margarin och blandade fetter',
      'Krydda',
      'Kryddning eller extrakt',
      'Smaksättare, tex ketchup, sojasås, senap',
      'Kryddor smaksättare dressing röror',
      'Dressing, majonnäs',
      'Chutney eller pickle',
      'Smakämne eller essencer',
      'Socker, honung eller sirap',
      'Sås i maträtt',
    ],
  },
  {
    nyckel: 'sott',
    etikett: 'Sött och snacks',
    grupper: [
      'Choklad eller chokladprodukt',
      'Konfekt och annan sockerprodukt dvs ej choklad',
      'Snacks',
      'Söta kakor',
      'Bageriprodukter, söta och/eller feta',
      'Glass och annan frusen dessert med mejeriprodukter',
      'Dessertsås',
      'Socker och söta livsmedel',
    ],
  },
  {
    nyckel: 'dryck',
    etikett: 'Dryck',
    grupper: ['Dryck utan alkohol', 'Kaffe, te och kakao', 'Juice och nektar', 'Läsk', 'Vatten', 'Vin och vinliknande drycker', 'Likör eller sprit', 'Öl eller maltdryck', 'Cider och liknande drycker'],
  },
  // Såserna är maträttsgrupp i sökningen, men i matkatalogen letar man efter dem bland smaksättningen.
  { nyckel: 'ratter', etikett: 'Färdiga rätter', grupper: MATRATTSGRUPPER.filter((g) => g !== 'Sås i maträtt') },
]

/** Livsmedel som hör till en annan huvudgrupp än resten av sin grupp. Namnet avgör. */
const UNDANTAG: readonly { grupper: readonly string[]; namn: RegExp; huvudgrupp: string }[] = [
  { grupper: ['Vegetabiliska mejeriprodukter', 'Dessert'], namn: /^glass /i, huvudgrupp: 'sott' },
  { grupper: ['Vegetabiliska mejeriprodukter'], namn: /^(tofu|tempeh)\b/i, huvudgrupp: 'baljvaxter' },

  // Färdiga rätter som står i en råvarugrupp.
  { grupper: ['Rött kött', 'Fågel', 'Innanmat och inälvsmat', 'Korv eller liknande produkt'], namn: /^(flygande jakob|gryta|gratäng|kycklinggryta|kycklingpanna|(lever|njur)palt|(lever|njur)sauté|färsruta|korvkaka|korv m\. (bröd|mos))/i, huvudgrupp: 'ratter' },
  { grupper: ['Ris eller annat spannmål', 'Spannmål och spannmålsprodukter', 'Övriga bröd'], namn: /^(sushi |risgrynsgröt|bovetegröt|pastasås|lasagne |fattiga riddare|parisersmörgås|knäckemacka)/i, huvudgrupp: 'ratter' },
  { grupper: ['Grönsaker och svamp', 'Grönsaker, rotfrukter och svamp', 'Grönsaksprodukter', 'Potatis och stärkelserika rötter'], namn: /^(gratäng|gryta|grönsakssufflé|grönsaksbiff|jordärtskockssoppa|vinbladsdolma)/i, huvudgrupp: 'ratter' },
  { grupper: ['Fisk'], namn: /^fisk (björkeby|m\. )/i, huvudgrupp: 'ratter' },
  { grupper: ['Övriga ostprodukter', 'Färskost'], namn: /^(gryta|crêpefyllning|ostkaka)/i, huvudgrupp: 'ratter' },
  { grupper: ['Processad frukt och bär'], namn: /^apelsinris/i, huvudgrupp: 'ratter' },
  { grupper: ['Vegetariska produkter'], namn: /^(gryta|gratäng|lasagne|sojafärssås)\b/i, huvudgrupp: 'ratter' },
  { grupper: ['Sås i maträtt'], namn: /^coleslaw/i, huvudgrupp: 'ratter' },

  // Råvaror och annat som står i en maträttsgrupp.
  { grupper: ['Grönsaksrätter'], namn: /^(tacosås|tomatsalsa|tomatsås till pizza|pizzapålägg)/i, huvudgrupp: 'smak' },
  { grupper: ['Grönsaksrätter', 'Svamprätter'], namn: /^(blomkål kokt|(morot|palsternacka|rotselleri|rödbeta|kålrot) stekt|majskolv|grönsaksblandning|grönsaker (ugnsstekta|rotfrukter)|ugnsrostade grönsaker|wokgrönsaker (asiatiska|classic)|champinjon stekt)/i, huvudgrupp: 'gronsaker' },
  { grupper: ['Baljväxträtter'], namn: /^(gröna ärtor kokta|ärtprotein)/i, huvudgrupp: 'baljvaxter' },
  { grupper: ['Baljväxträtter'], namn: /^nudlar glasnudlar/i, huvudgrupp: 'spannmal' },
  { grupper: ['Grönsaksrätter', 'Cerealierätter t.ex. klimp, risotto, pannkakor med fyllning, couscous, smörgåsar'], namn: /^(korv veg|burgare veg|havreprotein)/i, huvudgrupp: 'baljvaxter' },
  { grupper: ['Fisk- och skaldjursrätt'], namn: /^(fisk varmrökt|(lax|gädda|kolja|hälleflundra) kokt|saltsill kokt|regnbågslax inkokt|(ättik|kräft)strömming)/i, huvudgrupp: 'fisk' },
  { grupper: ['Dessert'], namn: /^(mjuk kaka|äppelkaka|äppelpaj|äppelsmulpaj|cheesecake)/i, huvudgrupp: 'sott' },

  // Övrigt som man letar efter i en annan ruta.
  { grupper: ['Dryck utan alkohol'], namn: /^(havre|soja|mandel|sesam)dryck/i, huvudgrupp: 'mejeri' },
  { grupper: ['Sylt eller marmelad'], namn: /^marmeladkonfekt/i, huvudgrupp: 'sott' },
  { grupper: ['Sylt eller marmelad'], namn: /chutney/i, huvudgrupp: 'smak' },
  { grupper: ['Frukt och bär', 'Fil och yoghurt', 'Övriga mjölkprodukter'], namn: /^(milkshake|smoothie)/i, huvudgrupp: 'dryck' },
  { grupper: ['Choklad eller chokladprodukt'], namn: /^chokladdryckspulver/i, huvudgrupp: 'dryck' },
  { grupper: ['Nöt eller frö produkt'], namn: /^(japanmix|sesamkak)/i, huvudgrupp: 'sott' },
  { grupper: ['Bageriprodukter, söta och/eller feta'], namn: /^(vetebröd osötat|deg (smördeg|mördeg|smulpaj)|kex (cream crackers|smörgås|ostkex))/i, huvudgrupp: 'spannmal' },
  { grupper: ['Grönsaksprodukter', 'Baknings ingrediens'], namn: /^(bostongurka|ajvar|wasabi pasta|bakpulver|gelatin|jäst |agar )/i, huvudgrupp: 'smak' },
  { grupper: ['Grönsaker och svamp', 'Korv eller liknande produkt', 'Grönsaksprodukter'], namn: /^(gröna el\. gula ärtor torkade|korv veg\.|burgare veg\.)/i, huvudgrupp: 'baljvaxter' },
  { grupper: ['Spannmål och spannmålsprodukter', 'Mejeriprodukter', 'Övriga mjölkprodukter'], namn: /^(bar |majskrokar|vaniljsås)/i, huvudgrupp: 'sott' },
  { grupper: ['Kosttillskott och hälsopreparat'], namn: /^aloe vera/i, huvudgrupp: 'dryck' },
  { grupper: ['Kosttillskott och hälsopreparat'], namn: /^näringsjäst/i, huvudgrupp: 'smak' },
]

/** Huvudgruppen för ett livsmedel, efter Livsmedelsverkets grupp och namnet. null när gruppen inte hör till någon. */
export function huvudgruppFor(grupp: string | null, namn: string): string | null {
  if (grupp === null) return null
  const undantag = UNDANTAG.find((u) => u.grupper.includes(grupp) && u.namn.test(namn))
  return undantag?.huvudgrupp ?? HUVUDGRUPPER.find((h) => h.grupper.includes(grupp))?.nyckel ?? null
}

/**
 * Grupperna att hämta ur databasen för de valda huvudgrupperna, med dem där ett undantag kan höra dit. Svaret kan
 * därför innehålla livsmedel ur andra huvudgrupper, som sorteras bort med huvudgruppFor.
 */
export function grupperAttHamta(huvudgrupper: readonly string[]): string[] {
  const egna = HUVUDGRUPPER.filter((h) => huvudgrupper.includes(h.nyckel)).flatMap((h) => h.grupper)
  const undantagna = UNDANTAG.filter((u) => huvudgrupper.includes(u.huvudgrupp)).flatMap((u) => u.grupper)
  return [...new Set([...egna, ...undantagna])]
}

/** Grupper med enkla råvaror från växtriket. Med kända allergener går det att säga om livsmedlet är veganskt. */
const VAXTER = [
  'Grönsaker och svamp',
  'Grönsaker, rotfrukter och svamp',
  'Frukt och bär',
  'Potatis och stärkelserika rötter',
  'Baljväxter',
  'Nöt, frö eller kärna',
  'Ris eller annat spannmål',
  'Cerealier eller cerealielika mjölprodukter och derivat',
  'Pasta och liknande produkter',
  'Vegetabiliskt fett och olja',
  'Krydda',
  'Socker, honung eller sirap',
  'Vatten',
]

/** Allergener som kommer från djur. */
const FRAN_DJUR: readonly Allergen[] = ['mjolk', 'agg', 'fisk', 'kraftdjur', 'blotdjur']

/**
 * Kostvalen för ett livsmedel, utifrån gruppen och allergenerna. null betyder okänt, och okänt räknas aldrig som att
 * livsmedlet passar.
 * - Glutenfri och laktosfri: kända allergener utan gluten och utan mjölk. Med mjölk är det inte laktosfritt, eftersom
 *   databasen inte säger om laktosen är borttagen.
 * - Vegetarisk och vegansk: bara enkla råvaror från växtriket (VAXTER) och mejeri och ägg. Kött, fisk och skaldjur är
 *   varken eller. Honung är inte veganskt. Allt annat är okänt.
 */
export function kostForLivsmedel(namn: string, grupp: string | null, allergener: readonly Allergen[] | null) {
  const kand = allergener !== null
  // Efter Livsmedelsverkets grupp och inte rutan, så att en kötträtt som visas bland färdiga rätter fortfarande är kött.
  const huvud = HUVUDGRUPPER.find((h) => grupp !== null && h.grupper.includes(grupp))?.nyckel
  // "Korv veg." ligger bland korvarna, så den är okänd i stället för kött.
  const franDjur = (huvud === 'kott' || huvud === 'fisk') && !/\bveg/i.test(namn)
  let vegetarisk: boolean | null = null
  let vegansk: boolean | null = null
  if (franDjur) {
    vegetarisk = false
    vegansk = false
  } else if (kand && grupp !== null && (VAXTER.includes(grupp) || huvud === 'mejeri')) {
    vegetarisk = !allergener.some((a) => a === 'fisk' || a === 'kraftdjur' || a === 'blotdjur')
    vegansk = vegetarisk && !allergener.some((a) => FRAN_DJUR.includes(a)) && !/honung/i.test(namn)
  }
  return {
    vegetarisk,
    vegansk,
    glutenfri: kand ? !allergener.includes('gluten') : null,
    laktosfri: kand ? !allergener.includes('mjolk') : null,
  }
}

/**
 * Kosten för ett livsmedel som en egen rätts vara heter likadant som, eller som en vanlig ingrediens med varans namn
 * pekar på. Bara det livsmedlet innehåller är känt (delvis), eftersom varan inte är kopplad. Med laktosfri (laktosfri
 * mjölk) finns ingen laktos, men fortfarande mjölk. null när livsmedlets allergener är okända.
 */
export function kostForNamngivetLivsmedel(l: { namn: string; grupp: string | null; allergener: readonly Allergen[] | null; fler_allergener?: readonly FlerAllergen[] | null; laktosfri?: boolean }): Kostinfo | null {
  if (l.allergener === null) return kostForNamn(l.namn)
  return { ...kostForLivsmedel(l.namn, l.grupp, l.allergener), allergener: l.allergener, fler_allergener: l.fler_allergener, delvis: true, ...(l.laktosfri ? { laktos: false } : {}) }
}
