// Egenskaper som bara finns i en viss underkategori i produktkatalogen, till exempel golvyta för tält.
// De sparas i produkter.egenskaper (jsonb). Här står vilka som finns och hur de kontrolleras.
import type { UnderkategoriNyckel } from './forrad'

function saknas(varde: unknown): boolean {
  return varde === undefined || varde === null || varde === ''
}

interface Grund {
  nyckel: string
  etikett: string
  /** Behövs för att kunna jämföra produkter. Saknas den varnar valideringen, men stoppar inte. */
  forJamforelse?: boolean
  /** Visas direkt när en sak fälls ut i förrådet. Övriga ligger under "Visa alla specifikationer". */
  viktig?: boolean
  /** Ett tillägg efter värdet när det visas, som beror på produktens övriga egenskaper. */
  tillagg?: (egenskaper: Record<string, unknown>) => string | null
  /** Visar egenskapen ihop med en annan, till exempel längd och bredd på en rad. null = visa som vanligt. */
  visaIhop?: (egenskaper: Record<string, unknown>) => { etikett: string; varde: string } | null
  /** Egenskapen visas inte för sig när den här andra egenskapen har ett värde, eftersom den då visas ihop med den. */
  ingarI?: string
}

export type Egenskap = Grund &
  (
    | { sort: 'heltal' | 'decimal'; min: number; max: number; enhet?: string }
    | { sort: 'janej' }
    | { sort: 'text' }
    | { sort: 'val'; val: readonly string[] }
  )

/** Tältets konstruktion. "stavtalt" reses med vandringsstavar, "annat" är det som inte passar in. */
export const KONSTRUKTIONER = ['tunnel', 'kupol', 'geodetiskt', 'pyramid', 'stavtalt', 'annat'] as const

/** Står tältet utan markpinnar? "halvt" är halvfristående: innertältet står självt, men absiden måste pinnas. */
export const FRISTAENDE = ['ja', 'halvt', 'nej'] as const

/** Dukens material i grova drag, för jämförelser. Den exakta beskrivningen står i material_beskrivning. */
export const MATERIALTYPER = ['polyester', 'nylon', 'silnylon', 'silpoly', 'dcf', 'kerlon', 'bomull', 'annat'] as const

const TALT: Egenskap[] = [
  // De största kåtorna rymmer femton personer.
  { nyckel: 'personer', etikett: 'Personer', sort: 'heltal', min: 1, max: 20, forJamforelse: true, viktig: true },
  { nyckel: 'sasong', etikett: 'Säsonger', sort: 'heltal', min: 1, max: 4, forJamforelse: true, viktig: true },
  { nyckel: 'konstruktion', etikett: 'Konstruktion', sort: 'val', val: KONSTRUKTIONER, forJamforelse: true, viktig: true },
  { nyckel: 'fristaende', etikett: 'Fristående', sort: 'val', val: FRISTAENDE, forJamforelse: true, viktig: true },
  { nyckel: 'kraver_stavar', etikett: 'Kräver vandringsstavar', sort: 'janej', forJamforelse: true },
  { nyckel: 'golvyta_m2', etikett: 'Golvyta', sort: 'decimal', min: 0.5, max: 30, enhet: 'm²', forJamforelse: true, viktig: true },
  { nyckel: 'absidyta_m2', etikett: 'Absidyta', sort: 'decimal', min: 0, max: 20, enhet: 'm²', forJamforelse: true },
  { nyckel: 'ingangar', etikett: 'Ingångar', sort: 'heltal', min: 1, max: 4 },
  { nyckel: 'absider', etikett: 'Absider', sort: 'heltal', min: 0, max: 4, forJamforelse: true, viktig: true },
  { nyckel: 'innerhojd_cm', etikett: 'Innerhöjd', sort: 'heltal', min: 40, max: 250, enhet: 'cm' },
  // Stora tält för sex personer är över fyra meter.
  { nyckel: 'langd_cm', etikett: 'Längd', sort: 'heltal', min: 150, max: 600, enhet: 'cm' },
  { nyckel: 'yttertalt_forst', etikett: 'Yttertältet reses först', sort: 'janej' },
  { nyckel: 'material_typ', etikett: 'Material', sort: 'val', val: MATERIALTYPER, forJamforelse: true },
  { nyckel: 'material_beskrivning', etikett: 'Materialbeskrivning', sort: 'text' },
  { nyckel: 'vattenpelare_duk_mm', etikett: 'Vattenpelare duk', sort: 'heltal', min: 500, max: 30_000, enhet: 'mm', forJamforelse: true },
  { nyckel: 'vattenpelare_golv_mm', etikett: 'Vattenpelare golv', sort: 'heltal', min: 500, max: 30_000, enhet: 'mm', forJamforelse: true },
  // Fri text, till exempel "45 x 15".
  { nyckel: 'packmatt_cm', etikett: 'Packmått (cm)', sort: 'text' },
]

/** Tarp och vindsäck: några få egenskaper, alla frivilliga. Tältens krav gäller bara underkategorin talt. */
const SKYDD: Egenskap[] = [
  { nyckel: 'personer', etikett: 'Personer', sort: 'heltal', min: 1, max: 20, viktig: true },
  { nyckel: 'langd_cm', etikett: 'Längd', sort: 'heltal', min: 100, max: 1000, enhet: 'cm', viktig: true },
  { nyckel: 'material_typ', etikett: 'Material', sort: 'val', val: MATERIALTYPER, viktig: true },
  { nyckel: 'material_beskrivning', etikett: 'Materialbeskrivning', sort: 'text' },
  { nyckel: 'vattenpelare_duk_mm', etikett: 'Vattenpelare duk', sort: 'heltal', min: 500, max: 30_000, enhet: 'mm' },
]

/** Temperaturer som tillverkaren anger utan att ha testat enligt ISO 23537 går inte att jämföra rakt av. */
function ejIsoTestad(egenskaper: Record<string, unknown>): string | null {
  return egenskaper.temperaturstandard === 'ej_angiven' ? 'ej ISO-testad' : null
}

/**
 * Sovsäckar och quilts. Fem egenskaper behövs för jämförelser, och samma fem visas först i förrådet.
 */
const SOVSACK: Egenskap[] = [
  { nyckel: 'komfort_temp_c', etikett: 'Komforttemperatur', sort: 'heltal', min: -40, max: 25, enhet: '°C', forJamforelse: true, tillagg: ejIsoTestad, viktig: true },
  { nyckel: 'limit_temp_c', etikett: 'Limittemperatur', sort: 'heltal', min: -50, max: 20, enhet: '°C', forJamforelse: true, tillagg: ejIsoTestad, viktig: true },
  { nyckel: 'extrem_temp_c', etikett: 'Extremtemperatur', sort: 'heltal', min: -70, max: 15, enhet: '°C' },
  { nyckel: 'temperaturstandard', etikett: 'Temperaturstandard', sort: 'val', val: ['iso', 'ej_angiven'] },
  { nyckel: 'fyllning', etikett: 'Fyllning', sort: 'val', val: ['dun', 'syntet', 'blandning'], forJamforelse: true, viktig: true },
  { nyckel: 'fillpower_cuin', etikett: 'Fillpower', sort: 'heltal', min: 400, max: 1000, enhet: 'cuin' },
  { nyckel: 'fyllnadsvikt_g', etikett: 'Fyllnadsvikt', sort: 'heltal', min: 50, max: 3000, enhet: 'g' },
  { nyckel: 'form', etikett: 'Form', sort: 'val', val: ['mumie', 'rektangular', 'quilt', 'annat'], forJamforelse: true, viktig: true },
  { nyckel: 'max_langd_cm', etikett: 'Max längd', sort: 'heltal', min: 140, max: 230, enhet: 'cm', forJamforelse: true, viktig: true },
  { nyckel: 'dragkedja', etikett: 'Dragkedja', sort: 'val', val: ['vanster', 'hoger', 'ingen'] },
  { nyckel: 'material_beskrivning', etikett: 'Materialbeskrivning', sort: 'text' },
  { nyckel: 'packmatt_cm', etikett: 'Packmått (cm)', sort: 'text' },
]

/** R-värden som inte är mätta enligt ASTM F3340 går inte att jämföra rakt av. */
function ejAstmTestat(egenskaper: Record<string, unknown>): string | null {
  return egenskaper.r_varde_standard === 'ej_angiven' ? 'ej ASTM-testat' : null
}

/** Längd och bredd på en rad: "183 x 51 cm". */
function langdOchBredd(e: Record<string, unknown>): { etikett: string; varde: string } | null {
  return typeof e.langd_cm === 'number' && typeof e.bredd_cm === 'number' ? { etikett: 'Längd x bredd', varde: `${e.langd_cm} x ${e.bredd_cm} cm` } : null
}

/** Liggunderlag. Typ, R-värde, mått och tjocklek behövs för jämförelser och visas först i förrådet. */
const LIGGUNDERLAG: Egenskap[] = [
  { nyckel: 'typ', etikett: 'Typ', sort: 'val', val: ['luft', 'sjalvuppblasande', 'skum', 'annat'], forJamforelse: true, viktig: true },
  { nyckel: 'r_varde', etikett: 'R-värde', sort: 'decimal', min: 0.1, max: 12, forJamforelse: true, viktig: true, tillagg: ejAstmTestat },
  { nyckel: 'r_varde_standard', etikett: 'Standard för R-värde', sort: 'val', val: ['astm', 'ej_angiven'] },
  { nyckel: 'langd_cm', etikett: 'Längd', sort: 'heltal', min: 100, max: 230, enhet: 'cm', forJamforelse: true, viktig: true, visaIhop: langdOchBredd },
  { nyckel: 'bredd_cm', etikett: 'Bredd', sort: 'heltal', min: 30, max: 150, enhet: 'cm', forJamforelse: true, viktig: true, ingarI: 'langd_cm' },
  { nyckel: 'tjocklek_cm', etikett: 'Tjocklek', sort: 'decimal', min: 0.2, max: 20, enhet: 'cm', forJamforelse: true, viktig: true },
  { nyckel: 'form', etikett: 'Form', sort: 'val', val: ['rektangular', 'mumie', 'annat'] },
  { nyckel: 'ventil', etikett: 'Ventil', sort: 'val', val: ['platt', 'traditionell', 'ingen', 'annat'] },
  { nyckel: 'pumpsack_ingar', etikett: 'Pumpsäck ingår', sort: 'janej' },
  { nyckel: 'material_beskrivning', etikett: 'Materialbeskrivning', sort: 'text' },
  { nyckel: 'packmatt_cm', etikett: 'Packmått (cm)', sort: 'text' },
]

/** Rygglängden som ett spann, "42–58 cm", eller bara det ena värdet när det andra saknas. */
function rygglangd(e: Record<string, unknown>): { etikett: string; varde: string } | null {
  const min = typeof e.torso_min_cm === 'number' ? e.torso_min_cm : null
  const max = typeof e.torso_max_cm === 'number' ? e.torso_max_cm : null
  if (min === null && max === null) return null
  const varde = min !== null && max !== null && min !== max ? `${min}\u2013${max} cm` : `${min ?? max} cm`
  return { etikett: 'Rygglängd', varde }
}

/** Ryggsäckar och dagsryggsäckar. Volym, passform, rygglängd och ram behövs för jämförelser. */
const RYGGSACK: Egenskap[] = [
  { nyckel: 'volym_l', etikett: 'Volym', sort: 'decimal', min: 1, max: 150, enhet: 'l', forJamforelse: true, viktig: true },
  { nyckel: 'passform', etikett: 'Passform', sort: 'val', val: ['dam', 'herr', 'unisex'], forJamforelse: true, viktig: true },
  { nyckel: 'torso_min_cm', etikett: 'Rygglängd från', sort: 'heltal', min: 25, max: 75, enhet: 'cm', forJamforelse: true, viktig: true, visaIhop: rygglangd },
  // Visas ihop med den minsta rygglängden när den finns, annars för sig som Rygglängd.
  { nyckel: 'torso_max_cm', etikett: 'Rygglängd till', sort: 'heltal', min: 25, max: 75, enhet: 'cm', forJamforelse: true, viktig: true, ingarI: 'torso_min_cm', visaIhop: rygglangd },
  { nyckel: 'justerbar_rygg', etikett: 'Justerbar rygg', sort: 'janej' },
  { nyckel: 'ram', etikett: 'Ram', sort: 'val', val: ['intern', 'ingen', 'extern', 'annat'], forJamforelse: true, viktig: true },
  { nyckel: 'max_last_kg', etikett: 'Maxlast', sort: 'decimal', min: 1, max: 60, enhet: 'kg', viktig: true },
  { nyckel: 'hoftbalte', etikett: 'Höftbälte', sort: 'val', val: ['fast', 'avtagbart', 'enkelt', 'inget'] },
  { nyckel: 'atkomst', etikett: 'Åtkomst', sort: 'val', val: ['topp', 'topp_och_front', 'topp_och_sida', 'front', 'annat'] },
  { nyckel: 'regnskydd_ingar', etikett: 'Regnskydd ingår', sort: 'janej' },
  { nyckel: 'material_beskrivning', etikett: 'Materialbeskrivning', sort: 'text' },
]

/** Köket i grova drag. Ett systemkök har brännare och kokkärl som sitter ihop, ett stormkök har vindskydd och kastruller i ett set. */
export const KOKTYPER = ['toppmonterat', 'slangkok', 'systemkok', 'stormkok', 'annat'] as const

export const BRANSLEN = ['gas', 'sprit', 'multibransle', 'ved', 'fast_bransle', 'annat'] as const

/**
 * Kokkärlssystem: brännare och kokkärl som bara passar ihop med varandra, till exempel Jetboils kastruller med
 * värmeväxlare. Samma system på en brännare och ett kokkärl betyder att de passar. Anges bara när tillverkaren
 * själv säger vad som är kompatibelt. Ett nytt system läggs till här och i VALNAMN.
 */
export const KOKSYSTEM = ['jetboil_fluxring', 'msr_windburner', 'msr_reactor', 'primus_lite', 'primus_primetech', 'trangia_25', 'trangia_27', 'trangia_28'] as const

export const KOKKARLSTYPER = ['kastrull', 'kittel', 'stekpanna', 'kokset', 'annat'] as const

export const KOKKARLSMATERIAL = ['aluminium', 'hardanodiserad_aluminium', 'titan', 'rostfritt_stal', 'annat'] as const

/**
 * Brännare och kompletta kök. packvikt_g är hela förpackningen utan bränsle. Koktiden gäller 1 liter: anger tillverkaren
 * bara 0,5 liter står den tiden i kommentaren, eftersom den inte går att räkna om rakt av.
 */
const BRANNARE: Egenskap[] = [
  { nyckel: 'typ', etikett: 'Typ', sort: 'val', val: KOKTYPER, forJamforelse: true, viktig: true },
  { nyckel: 'bransle', etikett: 'Bränsle', sort: 'val', val: BRANSLEN, forJamforelse: true, viktig: true },
  { nyckel: 'personer', etikett: 'Personer', sort: 'heltal', min: 1, max: 8, forJamforelse: true, viktig: true },
  { nyckel: 'effekt_w', etikett: 'Effekt', sort: 'heltal', min: 500, max: 5000, enhet: 'W', forJamforelse: true },
  { nyckel: 'koktid_1l_min', etikett: 'Koktid 1 l', sort: 'decimal', min: 1, max: 20, enhet: 'min', forJamforelse: true, viktig: true },
  { nyckel: 'forbrukning_g_h', etikett: 'Förbrukning', sort: 'heltal', min: 20, max: 500, enhet: 'g/h' },
  { nyckel: 'regulator', etikett: 'Tryckregulator', sort: 'janej' },
  { nyckel: 'kokkarl_l', etikett: 'Kokkärl', sort: 'decimal', min: 0.3, max: 5, enhet: 'l', viktig: true },
  { nyckel: 'tandare', etikett: 'Inbyggd tändare', sort: 'janej' },
  // Fri text, till exempel "EN 417" eller "EN 417 och bränsleflaska".
  { nyckel: 'patronfaste', etikett: 'Patronfäste', sort: 'text' },
  { nyckel: 'packmatt_cm', etikett: 'Packmått (cm)', sort: 'text' },
  { nyckel: 'system', etikett: 'Kokkärlssystem', sort: 'val', val: KOKSYSTEM },
]

/**
 * Lösa kokkärl: kastruller, kittlar, stekpannor och kokset utan brännare. packvikt_g är allt som ingår.
 * system anges bara för kokkärl som är gjorda för ett visst kök, till exempel med värmeväxlare för Jetboil.
 */
const KASTRULL: Egenskap[] = [
  { nyckel: 'typ', etikett: 'Typ', sort: 'val', val: KOKKARLSTYPER, forJamforelse: true, viktig: true },
  { nyckel: 'volym_l', etikett: 'Volym', sort: 'decimal', min: 0.2, max: 6, enhet: 'l', forJamforelse: true, viktig: true },
  { nyckel: 'material', etikett: 'Material', sort: 'val', val: KOKKARLSMATERIAL, forJamforelse: true, viktig: true },
  { nyckel: 'system', etikett: 'Kokkärlssystem', sort: 'val', val: KOKSYSTEM, viktig: true },
  { nyckel: 'varmevaxlare', etikett: 'Värmeväxlare', sort: 'janej' },
  { nyckel: 'lock', etikett: 'Lock ingår', sort: 'janej' },
  { nyckel: 'antal_delar', etikett: 'Antal delar', sort: 'heltal', min: 1, max: 12 },
  { nyckel: 'packmatt_cm', etikett: 'Packmått (cm)', sort: 'text' },
  // Tillverkaren säger att kokkärlet bara fungerar med sitt eget kök, till exempel MSR:s Reactor-kastruller.
  { nyckel: 'bara_system', etikett: 'Bara för sitt kök', sort: 'janej' },
]

/**
 * Bränslet i grova drag. En skruvpatron har gängan EN 417 och passar brännare för gas och multibränsle med det
 * patronfästet. "annat" är det som inte passar in, till exempel stickpatroner, och kopplas inte till någon brännare.
 */
export const BRANSLETYPER = ['skruvpatron', 'sprit', 'bensin', 'fotogen', 'fast_bransle', 'annat'] as const

/** Flytande bränslen säljs efter volym. */
const FLYTANDE = new Set(['sprit', 'bensin', 'fotogen'])

/**
 * Bränsle: gaspatroner, sprit, flytande bränsle och fast bränsle. packvikt_g är förpackningen full, bransle_g mängden
 * bränsle och tomvikt_g det som är kvar att bära hem när bränslet är slut.
 */
const BRANSLE: Egenskap[] = [
  { nyckel: 'typ', etikett: 'Typ', sort: 'val', val: BRANSLETYPER, forJamforelse: true, viktig: true },
  { nyckel: 'bransle_g', etikett: 'Bränsle', sort: 'heltal', min: 10, max: 5000, enhet: 'g', forJamforelse: true, viktig: true },
  { nyckel: 'tomvikt_g', etikett: 'Tom förpackning', sort: 'heltal', min: 5, max: 2000, enhet: 'g', viktig: true },
  { nyckel: 'volym_l', etikett: 'Volym', sort: 'decimal', min: 0.05, max: 5, enhet: 'l', viktig: true },
  // Fri text, till exempel "propan, butan och isobutan".
  { nyckel: 'gasblandning', etikett: 'Gasblandning', sort: 'text' },
]

/** Volym finns bara för flytande bränsle och gasblandning bara för patroner. */
function bransleregler(e: Record<string, unknown>): string[] {
  const fel: string[] = []
  if (!saknas(e.volym_l) && typeof e.typ === 'string' && !FLYTANDE.has(e.typ)) fel.push('volym_l: anges bara för sprit, bensin och fotogen')
  if (!saknas(e.gasblandning) && e.typ !== 'skruvpatron') fel.push('gasblandning: anges bara när typ är skruvpatron')
  return fel
}

/** Så renar produkten vattnet. Tabletterna ligger i underkategorin rening, övriga i filter. */
export const RENINGSTYPER = ['tabletter', 'flaskfilter', 'filter', 'pump', 'gravitationsfilter'] as const

/** Vattenrening: filter, flaskor med filter, pumpar, gravitationsfilter och reningstabletter. packvikt_g är produkten som den säljs. */
const VATTENRENING: Egenskap[] = [
  { nyckel: 'typ', etikett: 'Typ', sort: 'val', val: RENINGSTYPER, forJamforelse: true, viktig: true },
  { nyckel: 'kapacitet_l', etikett: 'Kapacitet', sort: 'heltal', min: 1, max: 100_000, enhet: 'l', viktig: true },
  { nyckel: 'flode_l_min', etikett: 'Flöde', sort: 'decimal', min: 0.1, max: 20, enhet: 'l/min', viktig: true },
  { nyckel: 'porstorlek_mikron', etikett: 'Porstorlek', sort: 'decimal', min: 0.01, max: 5, enhet: 'µm' },
  { nyckel: 'renar_bakterier', etikett: 'Renar bakterier', sort: 'janej', forJamforelse: true },
  { nyckel: 'renar_virus', etikett: 'Renar virus', sort: 'janej', forJamforelse: true, viktig: true },
  { nyckel: 'verkningstid_min', etikett: 'Verkningstid', sort: 'heltal', min: 1, max: 600, enhet: 'min' },
  { nyckel: 'tal_frost', etikett: 'Tål frost', sort: 'val', val: ['ja', 'nej', 'ej_angivet'] },
  // Fri text, till exempel "42 mm" eller "Nalgene Wide Mouth".
  { nyckel: 'passar_flaskgang', etikett: 'Passar flaskgänga', sort: 'text' },
]

export const STAVTYPER = ['fallbar', 'teleskop', 'fast'] as const
export const STAVMATERIAL = ['kol', 'aluminium', 'blandat'] as const
/** Hur längden låses. "fallbart" är stavar som viks ihop med lina och kon (till exempel Z-Pole) och "annat" är det som inte passar in. */
export const STAVLASNINGAR = ['klamlas', 'vridlas', 'tryckknapp', 'fallbart', 'annat'] as const
export const STAVGREPP = ['kork', 'skum', 'kork_och_skum', 'plast', 'gummi', 'annat'] as const

/** Vandringsstavar. packvikt_g är vikten för ett par, och längden är det spann stavarna går att ställa in på. */
const STAVAR: Egenskap[] = [
  { nyckel: 'typ', etikett: 'Typ', sort: 'val', val: STAVTYPER, forJamforelse: true, viktig: true },
  { nyckel: 'langd_min_cm', etikett: 'Längd från', sort: 'heltal', min: 20, max: 200, enhet: 'cm', forJamforelse: true, viktig: true, visaIhop: stavlangd },
  // Visas ihop med den kortaste längden när den finns, annars för sig som Längd.
  { nyckel: 'langd_max_cm', etikett: 'Längd till', sort: 'heltal', min: 20, max: 200, enhet: 'cm', forJamforelse: true, viktig: true, ingarI: 'langd_min_cm', visaIhop: stavlangd },
  { nyckel: 'packlangd_cm', etikett: 'Packlängd', sort: 'decimal', min: 20, max: 150, enhet: 'cm' },
  { nyckel: 'material', etikett: 'Material', sort: 'val', val: STAVMATERIAL, forJamforelse: true, viktig: true },
  { nyckel: 'lasning', etikett: 'Låsning', sort: 'val', val: STAVLASNINGAR, viktig: true },
  { nyckel: 'grepp', etikett: 'Grepp', sort: 'val', val: STAVGREPP },
  { nyckel: 'fjadring', etikett: 'Fjädring', sort: 'janej' },
]

/** Stavarnas längd som ett spann, "110–125 cm", eller bara det ena värdet när det andra saknas. */
function stavlangd(e: Record<string, unknown>): { etikett: string; varde: string } | null {
  const min = typeof e.langd_min_cm === 'number' ? e.langd_min_cm : null
  const max = typeof e.langd_max_cm === 'number' ? e.langd_max_cm : null
  if (min === null && max === null) return null
  const varde = min !== null && max !== null && min !== max ? `${min}–${max} cm` : `${min ?? max} cm`
  return { etikett: 'Längd', varde }
}

/** Den kortaste längden kan inte vara större än den längsta. */
function stavregler(e: Record<string, unknown>): string[] {
  return typeof e.langd_min_cm === 'number' && typeof e.langd_max_cm === 'number' && e.langd_min_cm > e.langd_max_cm
    ? ['langd_min_cm: får inte vara större än langd_max_cm']
    : []
}

export const LAMPTYPER = ['pannlampa', 'lykta'] as const
/** Batteriet i grova drag. Kapaciteten och modellen står i kommentaren. "hybrid" tar både laddbart batteri och vanliga batterier. */
export const LAMPBATTERIER = ['inbyggt', 'aaa', 'aa', 'cr2032', 'hybrid', 'batteripack'] as const
export const LADDPORTAR = ['usb-c', 'micro-usb', 'magnetkontakt', 'annat'] as const
/** Tålighet mot vatten och damm som tillverkaren anger. */
export const LAMPTALIGHET = ['ipx3', 'ipx4', 'ipx5', 'ipx6', 'ipx7', 'ipx8', 'ip65', 'ip66', 'ip67', 'ip68', 'ip69'] as const

/**
 * Pannlampor. packvikt_g är lampan med batterier, enligt tillverkaren. Brinntiden gäller den lägre gränsen
 * när tillverkaren anger ett intervall: brinntid_hogsta_h på högsta läget och brinntid_max_h på det svagaste.
 */
const PANNLAMPA: Egenskap[] = [
  { nyckel: 'typ', etikett: 'Typ', sort: 'val', val: LAMPTYPER },
  { nyckel: 'lumen_max', etikett: 'Ljusstyrka', sort: 'heltal', min: 10, max: 12_000, enhet: 'lumen', forJamforelse: true, viktig: true },
  { nyckel: 'rackvidd_max_m', etikett: 'Räckvidd', sort: 'heltal', min: 5, max: 1000, enhet: 'm' },
  { nyckel: 'brinntid_hogsta_h', etikett: 'Brinntid på högsta läget', sort: 'decimal', min: 0.1, max: 100, enhet: 'h', forJamforelse: true, viktig: true },
  { nyckel: 'brinntid_max_h', etikett: 'Brinntid på lägsta läget', sort: 'decimal', min: 1, max: 5000, enhet: 'h' },
  { nyckel: 'batteri', etikett: 'Batteri', sort: 'val', val: LAMPBATTERIER, forJamforelse: true, viktig: true },
  { nyckel: 'laddbar', etikett: 'Laddbar', sort: 'janej' },
  { nyckel: 'laddport', etikett: 'Laddport', sort: 'val', val: LADDPORTAR },
  { nyckel: 'rott_ljus', etikett: 'Rött ljus', sort: 'janej' },
  { nyckel: 'laslage', etikett: 'Låsläge', sort: 'janej' },
  { nyckel: 'vattentalighet', etikett: 'Vattentålighet', sort: 'val', val: LAMPTALIGHET },
]

/** Fylld är en uppblåsbar kudde med dun, syntetfyllning eller skum ovanpå luften. */
export const KUDDTYPER = ['uppblasbar', 'fylld', 'skum'] as const
const KUDDE: Egenskap[] = [{ nyckel: 'typ', etikett: 'Typ', sort: 'val', val: KUDDTYPER, forJamforelse: true, viktig: true }]

export const SITTTYPER = ['skum', 'sjalvuppblasande', 'uppblasbar', 'stol'] as const
const SITTUNDERLAG: Egenskap[] = [{ nyckel: 'typ', etikett: 'Typ', sort: 'val', val: SITTTYPER, forJamforelse: true, viktig: true }]

/** Powerbanks. Kapaciteten är den som tillverkaren anger, oftast vid 3,7 V. */
const POWERBANK: Egenskap[] = [
  { nyckel: 'kapacitet_mah', etikett: 'Kapacitet', sort: 'heltal', min: 500, max: 50_000, enhet: 'mAh', forJamforelse: true, viktig: true },
  { nyckel: 'max_effekt_w', etikett: 'Högsta effekt', sort: 'decimal', min: 5, max: 300, enhet: 'W', forJamforelse: true, viktig: true },
  { nyckel: 'utgangar', etikett: 'Utgångar', sort: 'heltal', min: 1, max: 8, forJamforelse: true },
  { nyckel: 'laddport', etikett: 'Laddport', sort: 'val', val: LADDPORTAR },
  { nyckel: 'vattentalighet', etikett: 'Vattentålighet', sort: 'val', val: LAMPTALIGHET },
]

/** Mjuk är en flaska som går att vika ihop. Vattensäckar till dricksystem är vattensack. */
export const FLASKTYPER = ['flaska', 'mjuk', 'termos', 'vattensack'] as const
export const FLASKMATERIAL = ['plast', 'rostfritt', 'aluminium', 'titan'] as const

/** Flaskor, termosar och vattensäckar. */
const FLASKA: Egenskap[] = [
  { nyckel: 'typ', etikett: 'Typ', sort: 'val', val: FLASKTYPER, forJamforelse: true, viktig: true },
  { nyckel: 'volym_l', etikett: 'Volym', sort: 'decimal', min: 0.1, max: 10, enhet: 'l', forJamforelse: true, viktig: true },
  { nyckel: 'material', etikett: 'Material', sort: 'val', val: FLASKMATERIAL, forJamforelse: true },
]

/** Kåsor och muggar. En hopfällbar mugg är av silikon eller tyg och kan tryckas ihop. */
export const KASTYPER = ['kasa', 'mugg', 'termosmugg', 'hopfallbar'] as const
export const KASMATERIAL = ['tra', 'plast', 'silikon', 'titan', 'rostfritt', 'aluminium', 'annat'] as const

/** Kåsor och muggar: volymen och materialet är det man jämför. */
const KASA: Egenskap[] = [
  { nyckel: 'typ', etikett: 'Typ', sort: 'val', val: KASTYPER, forJamforelse: true, viktig: true },
  { nyckel: 'volym_l', etikett: 'Volym', sort: 'decimal', min: 0.02, max: 1.5, enhet: 'l', forJamforelse: true, viktig: true },
  { nyckel: 'material', etikett: 'Material', sort: 'val', val: KASMATERIAL, forJamforelse: true, viktig: true },
  { nyckel: 'lock', etikett: 'Lock ingår', sort: 'janej' },
]

/** Bestick för en person. Knivar för friluftsliv hör till sin egen underkategori. */
export const BESTICKTYPER = ['spork', 'sked', 'gaffel', 'set', 'annat'] as const
export const BESTICKMATERIAL = ['titan', 'aluminium', 'rostfritt', 'plast', 'tra', 'annat'] as const

const BESTICK: Egenskap[] = [
  { nyckel: 'typ', etikett: 'Typ', sort: 'val', val: BESTICKTYPER, forJamforelse: true, viktig: true },
  { nyckel: 'material', etikett: 'Material', sort: 'val', val: BESTICKMATERIAL, forJamforelse: true, viktig: true },
  { nyckel: 'langd_cm', etikett: 'Längd', sort: 'decimal', min: 5, max: 40, enhet: 'cm', forJamforelse: true },
  { nyckel: 'hopfallbar', etikett: 'Hopfällbar', sort: 'janej' },
  { nyckel: 'antal_delar', etikett: 'Antal delar', sort: 'heltal', min: 1, max: 12 },
]

/** Vem plagget är skuret för. */
export const PLAGGKON = ['herr', 'dam', 'unisex'] as const
export const FYLLNINGAR = ['dun', 'syntet', 'blandat'] as const
export const REGNPLAGG = ['jacka', 'byxor', 'overall', 'poncho'] as const
/** Hur membranet är byggt: 2, 2,5 eller 3 lager. */
export const MEMBRANLAGER = ['2', '2,5', '3'] as const
/** Syntet är vadderade mellanlager som Polartec Alpha och PrimaLoft Active. Fleece räknas för sig. */
export const MELLANLAGERMATERIAL = ['fleece', 'ull', 'syntet', 'blandat'] as const
export const MELLANLAGERPLAGG = ['troja', 'jacka', 'vast'] as const
/** Bomull och viskos (också bambu, modal och lyocell) finns bland linnena. */
export const UNDERSTALLSMATERIAL = ['ull', 'syntet', 'blandat', 'bomull', 'viskos'] as const
export const UNDERSTALLSPLAGG = ['langarmad', 'kortarmad', 'linne', 'byxor'] as const
/** T-shirt är kortärmad, långärmad är en tröja utan krage (även med huva), skjorta har krage och knappar. */
export const TROJPLAGG = ['tshirt', 'langarmad', 'skjorta'] as const
/** Annat är till exempel ren bomull, lyocell (TENCEL) och hampa. */
export const TROJMATERIAL = ['ull', 'syntet', 'blandat', 'annat'] as const
/** Blandat är till exempel G-1000, polyester och bomull. */
export const BYXMATERIAL = ['syntet', 'blandat', 'ull'] as const
/** Zipoff är byxor med avtagbara ben. */
export const BYXPLAGG = ['byxor', 'zipoff', 'shorts', 'kjol'] as const
/** Anorak är en jacka man drar över huvudet. */
export const VINDPLAGG = ['jacka', 'byxor', 'vast', 'anorak'] as const
/** Blandat är till exempel G-1000 och polyester med bomull, annat till exempel ren bomull. */
export const VINDMATERIAL = ['syntet', 'blandat', 'annat'] as const

/**
 * Gemensamt för kläder. Tillverkarna anger oftast en vikt för en storlek, och den står i viktstorlek, till exempel
 * "M". En rad per modell och kön.
 */
const PLAGG: Egenskap[] = [
  { nyckel: 'kon', etikett: 'Modell', sort: 'val', val: PLAGGKON, forJamforelse: true, viktig: true },
  { nyckel: 'viktstorlek', etikett: 'Vikten gäller storlek', sort: 'text', forJamforelse: true, viktig: true },
]

/** Dun- och syntetjackor. */
const ISOLERING: Egenskap[] = [
  ...PLAGG,
  { nyckel: 'fyllning', etikett: 'Fyllning', sort: 'val', val: FYLLNINGAR, forJamforelse: true, viktig: true },
  { nyckel: 'fillpower', etikett: 'Fillpower', sort: 'heltal', min: 300, max: 1000, enhet: 'cuin', forJamforelse: true, viktig: true },
  { nyckel: 'fyllnadsvikt_g', etikett: 'Fyllnadsvikt', sort: 'heltal', min: 10, max: 600, enhet: 'g', forJamforelse: true },
  { nyckel: 'huva', etikett: 'Huva', sort: 'janej', forJamforelse: true },
  // Fri text, till exempel "Pertex Quantum".
  { nyckel: 'tyg', etikett: 'Tyg', sort: 'text' },
]

/** Regnjackor, regnbyxor och ponchos. */
const REGNKLADER: Egenskap[] = [
  ...PLAGG,
  { nyckel: 'plagg', etikett: 'Plagg', sort: 'val', val: REGNPLAGG, forJamforelse: true, viktig: true },
  // Fri text, till exempel "GORE-TEX Paclite Plus".
  { nyckel: 'membran', etikett: 'Membran', sort: 'text', forJamforelse: true, viktig: true },
  { nyckel: 'lager', etikett: 'Lager', sort: 'val', val: MEMBRANLAGER },
  { nyckel: 'vattenpelare_mm', etikett: 'Vattenpelare', sort: 'heltal', min: 1000, max: 100_000, enhet: 'mm', forJamforelse: true },
  { nyckel: 'huva', etikett: 'Huva', sort: 'janej' },
  { nyckel: 'ventilation', etikett: 'Ventilationsöppningar', sort: 'janej' },
]

/** Vindjackor, vindbyxor, vindvästar och anoraker utan membran. Vattentäta plagg hör till regnkläderna. */
const VINDKLADER: Egenskap[] = [
  ...PLAGG,
  { nyckel: 'plagg', etikett: 'Plagg', sort: 'val', val: VINDPLAGG, forJamforelse: true, viktig: true },
  { nyckel: 'material', etikett: 'Material', sort: 'val', val: VINDMATERIAL, forJamforelse: true, viktig: true },
  // Fri text, till exempel "Pertex Quantum" eller "G-1000 Lite".
  { nyckel: 'tyg', etikett: 'Tyg', sort: 'text' },
  { nyckel: 'huva', etikett: 'Huva', sort: 'janej', forJamforelse: true },
  { nyckel: 'ventilation', etikett: 'Ventilationsöppningar', sort: 'janej' },
]

/** Fleecetröjor och andra mellanlager. Tröja har ingen eller halv dragkedja, jacka hel. */
const MELLANLAGER: Egenskap[] = [
  ...PLAGG,
  { nyckel: 'material', etikett: 'Material', sort: 'val', val: MELLANLAGERMATERIAL, forJamforelse: true, viktig: true },
  { nyckel: 'plagg', etikett: 'Plagg', sort: 'val', val: MELLANLAGERPLAGG, forJamforelse: true, viktig: true },
  { nyckel: 'tygvikt_gm2', etikett: 'Tygvikt', sort: 'heltal', min: 50, max: 500, enhet: 'g/m²', forJamforelse: true },
  { nyckel: 'huva', etikett: 'Huva', sort: 'janej', forJamforelse: true },
  // Fri text, till exempel "Polartec Power Grid".
  { nyckel: 'tyg', etikett: 'Tyg', sort: 'text' },
]

/** Underställ: tröjor, linnen och byxor närmast kroppen. Tygvikten (till exempel 150, 200 eller 250 g/m² för merino) säger hur varmt det är. */
const UNDERSTALL: Egenskap[] = [
  ...PLAGG,
  { nyckel: 'material', etikett: 'Material', sort: 'val', val: UNDERSTALLSMATERIAL, forJamforelse: true, viktig: true },
  { nyckel: 'plagg', etikett: 'Plagg', sort: 'val', val: UNDERSTALLSPLAGG, forJamforelse: true, viktig: true },
  { nyckel: 'tygvikt_gm2', etikett: 'Tygvikt', sort: 'heltal', min: 50, max: 500, enhet: 'g/m²', forJamforelse: true },
  // Fri text, till exempel "Halv dragkedja" eller "Rund hals".
  { nyckel: 'tyg', etikett: 'Tyg', sort: 'text' },
]

/**
 * T-shirts, långärmade tröjor och skjortor för vandring. Det tillverkaren säljer som underställ eller baslager hör
 * till underställen, och fleece och andra mellanlager till mellanlagren.
 */
const TROJOR: Egenskap[] = [
  ...PLAGG,
  { nyckel: 'plagg', etikett: 'Plagg', sort: 'val', val: TROJPLAGG, forJamforelse: true, viktig: true },
  { nyckel: 'material', etikett: 'Material', sort: 'val', val: TROJMATERIAL, forJamforelse: true, viktig: true },
  { nyckel: 'tygvikt_gm2', etikett: 'Tygvikt', sort: 'heltal', min: 50, max: 500, enhet: 'g/m²', forJamforelse: true },
  { nyckel: 'huva', etikett: 'Huva', sort: 'janej' },
  // Fri text, till exempel "Merino 150" eller "Polygiene-behandlad polyester".
  { nyckel: 'tyg', etikett: 'Tyg', sort: 'text' },
]

/** Vandringsbyxor, byxor med avtagbara ben, shorts och kjolar. Regnbyxor hör till regnkläderna. */
const BYXOR: Egenskap[] = [
  ...PLAGG,
  { nyckel: 'plagg', etikett: 'Plagg', sort: 'val', val: BYXPLAGG, forJamforelse: true, viktig: true },
  { nyckel: 'material', etikett: 'Material', sort: 'val', val: BYXMATERIAL, forJamforelse: true, viktig: true },
  // Fri text, till exempel "G-1000 Eco".
  { nyckel: 'tyg', etikett: 'Tyg', sort: 'text' },
]

/** Kalsonger är också boxer och briefs, annat till exempel långkalsonger som inte säljs som underställ. */
export const UNDERKLADESPLAGG = ['kalsonger', 'trosor', 'bh', 'annat'] as const
/** Låg slutar under fotknölen, mellan ovanför (crew) och knä vid knät. */
export const STRUMPHOJDER = ['lag', 'mellan', 'kna'] as const
/** Hur mycket stoppning strumpan har, som tillverkaren anger den (light, medium, heavy cushion). */
export const STRUMPTJOCKLEK = ['tunn', 'mellan', 'tjock'] as const
export const HUVUDBONADER = ['mossa', 'keps', 'hatt', 'buff', 'pannband', 'annat'] as const
/** Liner är ett tunt innerlager, överdrag ett skal att ha utanpå. */
export const HANDSKTYPER = ['handske', 'vante', 'liner', 'overdrag'] as const
export const HANDSKMATERIAL = ['ull', 'syntet', 'fleece', 'lader', 'blandat'] as const
export const LAGERSKOTYPER = ['sandal', 'lagersko', 'toffel', 'annat'] as const

/**
 * Det plagget mest består av. Några procent elastan räknas inte. Viskos är också bambu, modal och lyocell (TENCEL).
 * Blandat är när inget material är mer än hälften, eller ull och syntet i ungefär lika delar.
 */
export const UNDERKLADESMATERIAL = ['ull', 'syntet', 'bomull', 'viskos', 'blandat', 'annat'] as const

/** Kalsonger, trosor och bh, i var sin underkategori, både för friluftsliv och vanliga. Vikten gäller ett plagg, även när det säljs i flerpack. */
const UNDERKLADER: Egenskap[] = [
  ...PLAGG,
  { nyckel: 'plagg', etikett: 'Plagg', sort: 'val', val: UNDERKLADESPLAGG, forJamforelse: true, viktig: true },
  { nyckel: 'material', etikett: 'Material', sort: 'val', val: UNDERKLADESMATERIAL, forJamforelse: true, viktig: true },
  { nyckel: 'tygvikt_gm2', etikett: 'Tygvikt', sort: 'heltal', min: 50, max: 500, enhet: 'g/m²', forJamforelse: true },
  // Fri text, till exempel "Merino 150".
  { nyckel: 'tyg', etikett: 'Tyg', sort: 'text' },
]

/** Vandringsstrumpor. Vikten gäller ett par. */
const STRUMPOR: Egenskap[] = [
  ...PLAGG,
  { nyckel: 'hojd', etikett: 'Höjd', sort: 'val', val: STRUMPHOJDER, forJamforelse: true, viktig: true },
  { nyckel: 'tjocklek', etikett: 'Tjocklek', sort: 'val', val: STRUMPTJOCKLEK, forJamforelse: true, viktig: true },
  { nyckel: 'material', etikett: 'Material', sort: 'val', val: UNDERSTALLSMATERIAL, forJamforelse: true, viktig: true },
  // Fri text, till exempel "64 % merinoull, 34 % polyamid, 2 % elastan".
  { nyckel: 'tyg', etikett: 'Tyg', sort: 'text' },
]

/** Det mössan eller kepsen mest består av. Kepsar är ofta av bomull. */
export const HUVUDBONADSMATERIAL = ['ull', 'syntet', 'bomull', 'blandat', 'annat'] as const

/** Mössor, kepsar, hattar, buffar och pannband. Storleken spelar sällan roll för vikten, så den anges inte. */
const HUVUDBONAD: Egenskap[] = [
  { nyckel: 'typ', etikett: 'Typ', sort: 'val', val: HUVUDBONADER, forJamforelse: true, viktig: true },
  { nyckel: 'material', etikett: 'Material', sort: 'val', val: HUVUDBONADSMATERIAL, forJamforelse: true, viktig: true },
  // Fri text, till exempel "Merinoull".
  { nyckel: 'tyg', etikett: 'Tyg', sort: 'text' },
]

/** Handskar och vantar. Vikten gäller ett par. */
const HANDSKAR: Egenskap[] = [
  ...PLAGG,
  { nyckel: 'typ', etikett: 'Typ', sort: 'val', val: HANDSKTYPER, forJamforelse: true, viktig: true },
  { nyckel: 'material', etikett: 'Material', sort: 'val', val: HANDSKMATERIAL, forJamforelse: true, viktig: true },
  { nyckel: 'vattentat', etikett: 'Vattentät', sort: 'janej', forJamforelse: true, viktig: true },
  // Fri text, till exempel "GORE-TEX".
  { nyckel: 'membran', etikett: 'Membran', sort: 'text' },
]

/** Lägerskor, sandaler och tofflor att ha i lägret eller vid vadning. Vikten gäller ett par. */
const LAGERSKOR: Egenskap[] = [
  ...PLAGG,
  { nyckel: 'typ', etikett: 'Typ', sort: 'val', val: LAGERSKOTYPER, forJamforelse: true, viktig: true },
]

/** Känga är hög, vandringssko låg, och trailsko är en lätt löparsko för stigar. */
export const SKOTYPER = ['kanga', 'vandringssko', 'trailsko'] as const
export const SKOMATERIAL = ['lader', 'syntet', 'blandat'] as const

/**
 * Kängor och vandringsskor. Vikten i packvikt_g gäller ett par. Anger tillverkaren vikten för en sko dubblas
 * den, och det står i kommentaren. Säger tillverkaren inte om vikten gäller en sko eller ett par räknas den
 * som en sko och dubblas, och raden får ingen granskad-nivå (beslut 2026-12-05, se docs/katalog/README.md).
 * Storleken vikten gäller står i viktstorlek, till exempel "42" eller "UK 8".
 */
const KANGOR: Egenskap[] = [
  ...PLAGG,
  { nyckel: 'typ', etikett: 'Typ', sort: 'val', val: SKOTYPER, forJamforelse: true, viktig: true },
  // Fri text, till exempel "GORE-TEX". "Inget" när skon saknar membran.
  { nyckel: 'membran', etikett: 'Membran', sort: 'text', forJamforelse: true, viktig: true },
  { nyckel: 'material', etikett: 'Ovandel', sort: 'val', val: SKOMATERIAL, forJamforelse: true },
  // Fri text, till exempel "Vibram Megagrip".
  { nyckel: 'sula', etikett: 'Sula', sort: 'text' },
]

/** Underkategorier med kläder, där vikten gäller en viss storlek. */
const KLADER: readonly string[] = ['understall', 'mellanlager', 'isolering', 'vindklader', 'regnklader', 'byxor', 'trojor', 'underklader', 'trosor', 'bh', 'strumpor', 'handskar', 'kangor', 'lagerskor']

/** Är underkategorin kläder, där vikten gäller en viss storlek och kön? */
export function arKlader(underkategori: string | null | undefined): boolean {
  return !!underkategori && KLADER.includes(underkategori)
}

/**
 * Kön och storleken vikten gäller för ett klädesplagg, kort, till exempel "Herr, vikt i storlek M". Saknar
 * tillverkaren storlek står det att storleken inte anges. null för allt som inte är kläder.
 */
export function viktstorlekText(underkategori: string, egenskaper: Record<string, unknown> | null | undefined): string | null {
  if (!KLADER.includes(underkategori)) return null
  const e = egenskaper ?? {}
  const kon = typeof e.kon === 'string' && e.kon ? e.kon[0].toUpperCase() + e.kon.slice(1) : null
  const storlek = typeof e.viktstorlek === 'string' && e.viktstorlek.trim() ? `vikt i storlek ${e.viktstorlek.trim()}` : 'storleken för vikten anges inte'
  return kon ? `${kon}, ${storlek}` : storlek[0].toUpperCase() + storlek.slice(1)
}

/**
 * Versionen och kön och storleken för vikten, som de står efter namnet: "Dam, vikt i storlek M". Versionen hoppas över
 * när den bara är könet, så att det inte blir "Dam, Dam, …".
 */
export function versionOchViktstorlek(version: string | null, underkategori: string, egenskaper: Record<string, unknown> | null | undefined): string[] {
  const vikt = viktstorlekText(underkategori, egenskaper)
  const v = version?.trim() || null
  const samma = v !== null && vikt !== null && vikt.toLocaleLowerCase('sv-SE').startsWith(`${v.toLocaleLowerCase('sv-SE')},`)
  return [samma ? null : v, vikt].filter((d): d is string => d !== null)
}

/** Fillpower anges bara för dun. */
function isoleringsregler(e: Record<string, unknown>): string[] {
  return !saknas(e.fillpower) && e.fyllning === 'syntet' ? ['fillpower: anges bara för dun'] : []
}

/** Brinntiden på högsta läget kan inte vara längre än på det svagaste. */
function lampregler(e: Record<string, unknown>): string[] {
  return typeof e.brinntid_hogsta_h === 'number' && typeof e.brinntid_max_h === 'number' && e.brinntid_hogsta_h > e.brinntid_max_h
    ? ['brinntid_hogsta_h: får inte vara längre än brinntid_max_h']
    : []
}

/** Ett kokkärl som bara fungerar med sitt eget kök måste ha ett kokkärlssystem. */
function kastrullregler(e: Record<string, unknown>): string[] {
  return e.bara_system === true && saknas(e.system) ? ['bara_system: kräver att system anges'] : []
}

/** Tändare och regulator finns bara på kök som går på gas, och ett stormkök eller systemkök har alltid kastruller. */
function brannarregler(e: Record<string, unknown>): string[] {
  const fel: string[] = []
  // Ett okänt bränsle ger redan ett fel för bransle, så reglerna gäller bara kända bränslen.
  const utanGas = e.bransle === 'sprit' || e.bransle === 'ved' || e.bransle === 'fast_bransle'
  if (utanGas) {
    if (e.regulator === true) fel.push('regulator: anges bara när bransle är gas eller multibransle')
    if (e.tandare === true) fel.push('tandare: anges bara när bransle är gas eller multibransle')
  }
  if ((e.typ === 'stormkok' || e.typ === 'systemkok') && saknas(e.kokkarl_l)) fel.push(`kokkarl_l: ska anges när typ är ${e.typ}`)
  return fel
}

/** En brännare säljs utan kokkärl. Med kokkärl hör köket till komplett_kok. */
function brannarregler_utanKokkarl(e: Record<string, unknown>): string[] {
  const fel = brannarregler(e)
  if (!saknas(e.kokkarl_l)) fel.push('kokkarl_l: en brännare säljs utan kokkärl, lägg köket i komplett_kok')
  return fel
}

/** Ett komplett kök har alltid kokkärl. */
function kompletta_kokregler(e: Record<string, unknown>): string[] {
  const fel = brannarregler(e)
  if (saknas(e.kokkarl_l) && !fel.some((f) => f.startsWith('kokkarl_l'))) fel.push('kokkarl_l: ska anges för ett komplett kök')
  return fel
}

/** Den minsta rygglängden kan inte vara större än den största. */
function ryggsacksregler(e: Record<string, unknown>): string[] {
  return typeof e.torso_min_cm === 'number' && typeof e.torso_max_cm === 'number' && e.torso_min_cm > e.torso_max_cm
    ? ['torso_min_cm: får inte vara större än torso_max_cm']
    : []
}

/** Ett underlag av skum har ingen ventil. */
function liggunderlagsregler(e: Record<string, unknown>): string[] {
  return e.typ === 'skum' && !saknas(e.ventil) && e.ventil !== 'ingen' ? ['ventil: ska vara ingen när typ är skum'] : []
}

/** Regler som gäller flera egenskaper på en gång. Ett brott mot en regel är ett fel och stoppar raden. */
function sovsacksregler(e: Record<string, unknown>): string[] {
  const fel: string[] = []
  const tal = (nyckel: string) => (typeof e[nyckel] === 'number' ? (e[nyckel] as number) : null)
  const komfort = tal('komfort_temp_c')
  const limit = tal('limit_temp_c')
  const extrem = tal('extrem_temp_c')
  if (komfort !== null && limit !== null && limit > komfort) fel.push('limit_temp_c: får inte vara högre än komfort_temp_c')
  if (limit !== null && extrem !== null && extrem > limit) fel.push('extrem_temp_c: får inte vara högre än limit_temp_c')
  if (!saknas(e.fillpower_cuin) && e.fyllning !== 'dun' && e.fyllning !== 'blandning') fel.push('fillpower_cuin: anges bara när fyllning är dun eller blandning')
  return fel
}

// Sorter som katalogen inte har än, men som man kan lägga in själv i förrådet. Bara det som hjälper när man packar.
const VOLYM: Egenskap = { nyckel: 'volym_l', etikett: 'Volym', sort: 'decimal', min: 0.05, max: 150, enhet: 'l', viktig: true }
const LANGD: Egenskap = { nyckel: 'langd_cm', etikett: 'Längd', sort: 'heltal', min: 5, max: 400, enhet: 'cm', viktig: true }
const MAXLAST: Egenskap = { nyckel: 'max_last_kg', etikett: 'Maxlast', sort: 'heltal', min: 1, max: 300, enhet: 'kg', viktig: true }
const EFFEKT: Egenskap = { nyckel: 'max_effekt_w', etikett: 'Högsta effekt', sort: 'decimal', min: 1, max: 300, enhet: 'W', viktig: true }
const BATTERITID: Egenskap = { nyckel: 'batteritid_h', etikett: 'Batteritid', sort: 'heltal', min: 1, max: 10_000, enhet: 'h', viktig: true }
const PORT: Egenskap = { nyckel: 'laddport', etikett: 'Laddport', sort: 'val', val: LADDPORTAR }
/**
 * En satellitkommunikator skickar meddelanden men kräver abonnemang. En personlig nödsändare (PLB) skickar bara larm,
 * utan abonnemang, men ska registreras.
 */
const KOMMUNIKATION: Egenskap[] = [
  { nyckel: 'sos', etikett: 'SOS-knapp', sort: 'janej', viktig: true },
  { nyckel: 'meddelanden', etikett: 'Skickar meddelanden', sort: 'janej', viktig: true },
  { nyckel: 'abonnemang', etikett: 'Kräver abonnemang', sort: 'janej', viktig: true },
  { nyckel: 'registreras', etikett: 'Ska registreras före användning', sort: 'janej' },
  BATTERITID,
  PORT,
]
const VATTENTAT: Egenskap = { nyckel: 'vattentat', etikett: 'Vattentät', sort: 'janej' }

/** Plagget måste höra till underkategorin, så att en bh inte hamnar bland kalsongerna i katalogen. */
function plaggregel(...tillatna: (typeof UNDERKLADESPLAGG)[number][]) {
  return ({ plagg }: Record<string, unknown>): string[] =>
    saknas(plagg) || (tillatna as unknown[]).includes(plagg) ? [] : [`plagg: ska vara ${tillatna.join(' eller ')} i den här underkategorin`]
}

/** Typen måste höra till underkategorin, så att en keps inte hamnar bland mössorna i katalogen. */
function typregel(...typer: (typeof HUVUDBONADER)[number][]) {
  return ({ typ }: Record<string, unknown>): string[] =>
    saknas(typ) || (typer as unknown[]).includes(typ) ? [] : [`typ: ska vara ${typer.join(' eller ')} i den här underkategorin`]
}

/**
 * Underkategorierna som har egna egenskaper. Övriga har inga än.
 * Nyckeln är underkategorin, inte huvudkategorin: en tarp eller en hängmatta har inte tältets egenskaper.
 */
export const EGENSKAPER: Partial<Record<UnderkategoriNyckel, Egenskap[]>> = {
  talt: TALT,
  tarp: SKYDD,
  vindsack: SKYDD,
  sovsack: SOVSACK,
  quilt: SOVSACK,
  liggunderlag: LIGGUNDERLAG,
  ryggsack: RYGGSACK,
  dagsryggsack: RYGGSACK,
  brannare: BRANNARE,
  komplett_kok: BRANNARE,
  kastrull: KASTRULL,
  kasa: KASA,
  bestick: BESTICK,
  bransle: BRANSLE,
  filter: VATTENRENING,
  rening: VATTENRENING,
  stavar: STAVAR,
  pannlampa: PANNLAMPA,
  understall: UNDERSTALL,
  mellanlager: MELLANLAGER,
  isolering: ISOLERING,
  vindklader: VINDKLADER,
  regnklader: REGNKLADER,
  byxor: BYXOR,
  trojor: TROJOR,
  underklader: UNDERKLADER,
  trosor: UNDERKLADER,
  bh: UNDERKLADER,
  strumpor: STRUMPOR,
  huvudbonad: HUVUDBONAD,
  keps: HUVUDBONAD,
  buff: HUVUDBONAD,
  pannband: HUVUDBONAD,
  handskar: HANDSKAR,
  kangor: KANGOR,
  lagerskor: LAGERSKOR,
  powerbank: POWERBANK,
  flaska: FLASKA,
  dricksystem: FLASKA,
  kudde: KUDDE,
  sittunderlag: SITTUNDERLAG,
  packpasar: [VOLYM, VATTENTAT],
  regnskydd: [{ ...VOLYM, etikett: 'Passar ryggsäck på' }],
  hangmatta: [LANGD, MAXLAST, { nyckel: 'myggnat', etikett: 'Myggnät ingår', sort: 'janej' }],
  lakan: [{ nyckel: 'material', etikett: 'Material', sort: 'val', val: ['silke', 'bomull', 'ull', 'syntet', 'annat'], viktig: true }],
  matforvaring: [VOLYM, VATTENTAT],
  vattendunk: [VOLYM],
  laddning: [EFFEKT, PORT],
  solpanel: [EFFEKT, PORT],
  kommunikation: KOMMUNIKATION,
  klocka: [BATTERITID, { nyckel: 'gps', etikett: 'GPS', sort: 'janej', viktig: true }],
  ljud: [BATTERITID, PORT],
  yxa: [LANGD],
  skidor: [LANGD],
  pulka: [LANGD, MAXLAST],
  snoskor: [LANGD, MAXLAST],
  snospade: [LANGD],
}

const REGLER: Partial<Record<UnderkategoriNyckel, (egenskaper: Record<string, unknown>) => string[]>> = {
  sovsack: sovsacksregler,
  quilt: sovsacksregler,
  liggunderlag: liggunderlagsregler,
  ryggsack: ryggsacksregler,
  dagsryggsack: ryggsacksregler,
  brannare: brannarregler_utanKokkarl,
  komplett_kok: kompletta_kokregler,
  kastrull: kastrullregler,
  bransle: bransleregler,
  stavar: stavregler,
  pannlampa: lampregler,
  isolering: isoleringsregler,
  underklader: plaggregel('kalsonger', 'annat'),
  trosor: plaggregel('trosor'),
  bh: plaggregel('bh'),
  huvudbonad: typregel('mossa', 'annat'),
  keps: typregel('keps', 'hatt'),
  buff: typregel('buff'),
  pannband: typregel('pannband'),
}

/** Alla nycklar som finns som egenskap i någon underkategori. */
export const ALLA_EGENSKAPSNYCKLAR: ReadonlySet<string> = new Set(
  Object.values(EGENSKAPER).flatMap((lista) => lista.map((e) => e.nyckel)),
)

export type Egenskapsvarde = string | number | boolean

/**
 * Gör om text, till exempel en cell i en CSV, till egenskapens värde.
 * Tal får ha punkt eller komma som decimaltecken och ett minustecken först, och val och ja/nej får skrivas
 * med stora bokstäver ("DCF").
 */
export function tolkaEgenskap(e: Egenskap, text: string): { varde: Egenskapsvarde } | { fel: string } {
  // Ett typografiskt minus (−) räknas som ett vanligt.
  const t = text.trim().replace('\u2212', '-')
  switch (e.sort) {
    case 'heltal':
      return /^-?\d+$/.test(t) ? { varde: Number(t) } : { fel: 'ska vara ett heltal' }
    case 'decimal':
      return /^-?\d+([.,]\d+)?$/.test(t) ? { varde: Number(t.replace(',', '.')) } : { fel: 'ska vara ett tal' }
    case 'janej': {
      const v = t.toLowerCase()
      return v === 'ja' ? { varde: true } : v === 'nej' ? { varde: false } : { fel: 'ska vara ja eller nej' }
    }
    case 'val': {
      const v = t.toLowerCase()
      return e.val.includes(v) ? { varde: v } : { fel: `ska vara något av: ${e.val.join(', ')}` }
    }
    case 'text':
      return { varde: t }
  }
}

export function egenskaperFor(underkategori: string): Egenskap[] {
  return Object.hasOwn(EGENSKAPER, underkategori) ? (EGENSKAPER[underkategori as UnderkategoriNyckel] ?? []) : []
}

export interface Validering {
  /** Värden som är fel och måste rättas. */
  fel: string[]
  /** Sådant som saknas för jämförelser. Produkten går att spara ändå. */
  varningar: string[]
}

/** Vad som är fel med värdet, eller null om det stämmer. */
function felIVarde(e: Egenskap, varde: unknown): string | null {
  switch (e.sort) {
    case 'heltal':
    case 'decimal': {
      if (typeof varde !== 'number' || !Number.isFinite(varde)) return 'ska vara ett tal'
      if (e.sort === 'heltal' && !Number.isInteger(varde)) return 'ska vara ett heltal'
      if (varde < e.min || varde > e.max) return `ska vara mellan ${e.min} och ${e.max}`
      return null
    }
    case 'janej':
      return typeof varde === 'boolean' ? null : 'ska vara ja eller nej'
    case 'text':
      return typeof varde === 'string' && varde.trim() ? null : 'ska vara text'
    case 'val':
      return typeof varde === 'string' && e.val.includes(varde) ? null : `ska vara något av: ${e.val.join(', ')}`
  }
}

/**
 * Kontrollerar egenskaperna för en produkt i en underkategori.
 * Fel värden, okända nycklar och brott mot underkategorins regler blir fel.
 * En egenskap som behövs för jämförelser men saknas blir en varning.
 */
export function valideraEgenskaper(underkategori: string, egenskaper: Record<string, unknown>): Validering {
  const definitioner = egenskaperFor(underkategori)
  const fel: string[] = []
  const varningar: string[] = []

  for (const nyckel of Object.keys(egenskaper)) {
    if (!definitioner.some((e) => e.nyckel === nyckel)) fel.push(`${nyckel}: okänd egenskap för underkategorin`)
  }
  for (const e of definitioner) {
    const varde = egenskaper[e.nyckel]
    if (saknas(varde)) {
      if (e.forJamforelse) varningar.push(`${e.nyckel}: saknas, behövs för jämförelser`)
      continue
    }
    const problem = felIVarde(e, varde)
    if (problem) fel.push(`${e.nyckel}: ${problem}`)
  }
  const regler = Object.hasOwn(REGLER, underkategori) ? REGLER[underkategori as UnderkategoriNyckel] : undefined
  if (regler) fel.push(...regler(egenskaper))
  return { fel, varningar }
}

/** Hur värdena i ett val visas. Det som inte står här visas med stor första bokstav. */
const VALNAMN: Record<string, string> = {
  viskos: 'Viskos, bambu eller modal',
  troja: 'Tröja',
  langarmad: 'Långärmad',
  kortarmad: 'Kortärmad',
  vast: 'Väst',
  zipoff: 'Avtagbara ben',
  tshirt: 'T-shirt',
  kasa: 'Kåsa',
  bh: 'Bh',
  lag: 'Låg',
  kna: 'Knähög',
  mossa: 'Mössa',
  overdrag: 'Överdrag',
  lagersko: 'Lägersko',
  hopfallbar: 'Hopfällbar mugg',
  tra: 'Trä',
  uppblasbar: 'Uppblåsbar',
  fylld: 'Uppblåsbar med fyllning',
  kanga: 'Känga',
  lader: 'Läder',
  mjuk: 'Mjuk flaska',
  vattensack: 'Vattensäck',
  rostfritt: 'Rostfritt stål',
  geodetiskt: 'Geodetiskt',
  stavtalt: 'Stavtält',
  halvt: 'Halvt',
  dcf: 'DCF',
  rektangular: 'Rektangulär',
  vanster: 'Vänster',
  hoger: 'Höger',
  iso: 'ISO',
  ej_angiven: 'Inte angiven',
  sjalvuppblasande: 'Självuppblåsande',
  astm: 'ASTM',
  topp_och_front: 'Topp och front',
  topp_och_sida: 'Topp och sida',
  slangkok: 'Slangkök',
  systemkok: 'Systemkök',
  stormkok: 'Stormkök',
  multibransle: 'Multibränsle',
  fast_bransle: 'Fast bränsle',
  skruvpatron: 'Skruvpatron (EN 417)',
  jetboil_fluxring: 'Jetboil FluxRing',
  msr_windburner: 'MSR WindBurner',
  msr_reactor: 'MSR Reactor',
  primus_lite: 'Primus Lite',
  primus_primetech: 'Primus PrimeTech',
  trangia_25: 'Trangia 25',
  trangia_27: 'Trangia 27',
  trangia_28: 'Trangia 28 (Mini)',
  hardanodiserad_aluminium: 'Hårdanodiserad aluminium',
  rostfritt_stal: 'Rostfritt stål',
  flaskfilter: 'Flaskfilter',
  gravitationsfilter: 'Gravitationsfilter',
  ej_angivet: 'Inte angivet',
  klamlas: 'Klämlås',
  vridlas: 'Vridlås',
  fallbar: 'Fällbar',
  fallbart: 'Fällbart',
  kork_och_skum: 'Kork och skum',
  aaa: 'AAA',
  aa: 'AA',
  cr2032: 'CR2032',
  'usb-c': 'USB-C',
  'micro-usb': 'Micro-USB',
  ...Object.fromEntries(LAMPTALIGHET.map((t) => [t, t.toUpperCase()])),
}

/** Tal med decimalkomma och ett riktigt minustecken. */
function visaTal(varde: number): string {
  return String(varde).replace('.', ',').replace('-', '\u2212')
}

/** Hur ett värde i ett val visas, till exempel "USB-C" eller "Tunnel". */
export function valnamn(varde: string): string {
  return VALNAMN[varde] ?? varde[0].toUpperCase() + varde.slice(1)
}

/** Värdet som text, till exempel "2,6 m²", "Ja" eller "Tunnel". null om värdet inte går att visa. */
function visaVarde(e: Egenskap, varde: unknown): string | null {
  switch (e.sort) {
    case 'heltal':
    case 'decimal':
      return typeof varde === 'number' ? `${visaTal(varde)}${e.enhet ? ` ${e.enhet}` : ''}` : null
    case 'janej':
      return typeof varde === 'boolean' ? (varde ? 'Ja' : 'Nej') : null
    case 'val':
      return typeof varde === 'string' && varde ? valnamn(varde) : null
    case 'text':
      return typeof varde === 'string' && varde.trim() ? varde.trim() : null
  }
}

export interface Egenskapsrad {
  nyckel: string
  etikett: string
  varde: string
  /** Hör till de viktigaste för underkategorin och visas utan att man fäller ut alla specifikationer. */
  viktig: boolean
}

/**
 * Egenskaperna som ska visas för en produkt, i den ordning de står för underkategorin.
 * Bara de som har ett värde tas med, så ett tält visar personer och säsonger medan en sovsäck visar temperaturer och fyllning.
 */
export function visaEgenskaper(underkategori: string, egenskaper: Record<string, unknown> | null | undefined): Egenskapsrad[] {
  if (!egenskaper) return []
  return egenskaperFor(underkategori).flatMap((e) => {
    const viktig = e.viktig === true
    // En egenskap utan eget värde visas aldrig, inte heller ihop med en annan.
    if (saknas(egenskaper[e.nyckel])) return []
    if (e.ingarI && !saknas(egenskaper[e.ingarI])) return []
    const ihop = e.visaIhop?.(egenskaper)
    if (ihop) return [{ nyckel: e.nyckel, etikett: ihop.etikett, varde: ihop.varde, viktig }]
    const varde = visaVarde(e, egenskaper[e.nyckel])
    if (varde === null) return []
    const tillagg = e.tillagg?.(egenskaper)
    return [{ nyckel: e.nyckel, etikett: e.etikett, varde: tillagg ? `${varde} (${tillagg})` : varde, viktig }]
  })
}
