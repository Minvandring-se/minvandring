// Det vi vet om stugor nära varandra som saknar led på kartan: om det går en omärkt väg, eller om det finns en led som
// bara saknas i kartdatan. Skrivet av oss efter källan, aldrig kopierat. Kontrollerat 2027-01-01 (Naturkartans sidor
// för STF:s stugor och Länsstyrelsens leder). Uppgifterna gäller sommaren.

export interface UtanLedFakta {
  stugor: [string, string]
  /** Källan beskriver en led hela vägen, som saknas på vår karta. */
  led?: true
  text: string
  lasMer: string
}

const NATURKARTAN = 'https://www.naturkartan.se/sv/norrbottens-lan/'
const VAIMOK = `${NATURKARTAN}stf-vaimok-fjallstuga`
const NALLO = `${NATURKARTAN}stf-nallo-fjallstuga`

export const UTAN_LED_FAKTA: readonly UtanLedFakta[] = [
  {
    stugor: ['Vaimok', 'Såmmarlappa'],
    text: 'En omärkt genväg går genom dalen Fierrovagge. Den är lättgången men svår att hitta i skogen före Tarraälven, så ta med karta och kompass. Över till Såmmarlappa behöver ni båt.',
    lasMer: VAIMOK,
  },
  {
    stugor: ['Vaimok', 'Darreluoppal'],
    text: 'En omärkt genväg går genom dalen Fierrovagge till Såmmarlappa, som ligger på vägen. Den är svår att hitta i skogen före Tarraälven, så ta med karta och kompass. Över till Såmmarlappa behöver ni båt.',
    lasMer: VAIMOK,
  },
  { stugor: ['Nallo', 'Vistas'], text: 'Ungefär 9 km. Ingen led är markerad till Nallo, men på sommaren finns en väl upptrampad stig.', lasMer: NALLO },
  { stugor: ['Nallo', 'Sälka'], text: 'Ungefär 10 km. Ingen led är markerad till Nallo, men det här är en av de lättaste vägarna dit.', lasMer: NALLO },
  { stugor: ['Nallo', 'Tjäktja'], text: 'Det går att gå genom dalen Sielmmávággi, men bara på sommaren. På vintern är det lavinfara där.', lasMer: NALLO },
  {
    stugor: ['Kårsavagge', 'Låktatjåkko'],
    text: 'Ungefär 10 km. Det finns flera vägar men ingen är markerad. Turen är krävande och går mycket uppför.',
    lasMer: 'https://www.naturkartan.se/en/norrbottens-lan/stf-karsavagge-fjallstuga',
  },
  {
    stugor: ['Låktatjåkko', 'Abisko'],
    text: 'Leden BD18 är 19 km och bara delvis markerad. Det kan ligga snö kvar, och i dålig sikt är den svår att hitta. Ta med karta och kompass.',
    lasMer: `${NATURKARTAN}vandringsled-bd18-fran-laktatjakka-via-mandalen-till-abisko`,
  },
  {
    stugor: ['Kebnekaise', 'Tarfala'],
    led: true,
    text: 'Leden är markerad och 8 km. Den har branta och steniga partier, och är skadad av högt vatten nära Tarfala.',
    lasMer: `${NATURKARTAN}vandringsled-bd35a-mellan-tarfala-och-kebnekaise-fjallstation`,
  },
  { stugor: ['Alesjaure', 'Vistas'], led: true, text: 'Leden är 19 km. Vid högt vatten kan ni behöva vada en kort bit.', lasMer: `${NATURKARTAN}vandringsled-bd32-mellan-alesjaure-och-vistas` },
  { stugor: ['Vistas', 'Nikkaluokta'], led: true, text: 'Leden är 32 km, så det är mer än en vanlig dag.', lasMer: `${NATURKARTAN}vandringsled-bd36-mellan-vistas-och-nikkaluokta` },
  {
    stugor: ['Vistas', 'Tarfala'],
    text: 'En led på 12 km går från Vistas till Kaskavagge, och därifrån går det att fortsätta till Tarfala. Det är högalpint och stigen kan vara otydlig.',
    lasMer: 'https://www.naturkartan.se/fi/norrbottens-lan/vandringsled-bd35-mellan-vistas-och-kaskavagge',
  },
]

/** Stugan heter så, oavsett ändelse: Vistas är Vistasstuga på kartan. Men Abisko är inte Abiskojaure. */
function heter(namn: string, plats: string): boolean {
  const efter = plats.trim().toLowerCase().replace(/^låktatjåkka/, 'låktatjåkko')
  return efter.startsWith(namn.toLowerCase()) && /^($|[^\p{L}]|s?stuga)/u.test(efter.slice(namn.length))
}

/** Det vi vet om vägen mellan två platser, åt vilket håll man än går. */
export function utanLedFakta(a: string | null | undefined, b: string | null | undefined): UtanLedFakta | null {
  if (!a || !b) return null
  return UTAN_LED_FAKTA.find(({ stugor: [x, y] }) => (heter(x, a) && heter(y, b)) || (heter(x, b) && heter(y, a))) ?? null
}

/** Runt Tarfala ligger glaciärer. Dit föreslås bara vägar som en källa beskriver. */
export const farUtanLed = (a: string, b: string) => !(heter('Tarfala', a) || heter('Tarfala', b)) || utanLedFakta(a, b) !== null
