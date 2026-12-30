// Matsedeln på turens flik Mat: vad som står i en ruta, vem som saknar mat, kostvarningarna för dem som äter och
// statusen per dag. Rena funktioner utan databas.
import { varningar, varningarForRatt, type Behov, type Kostinfo, type Varning } from './kost'
import { atareFor, atsAnnanstans, bararval, HUVUDMALTIDER, maltidsord, vemBarVad, type Barrad, type Matdag, type Matdata } from './mat'
import { SNACKS_OCH_FIKA } from './helaTuren'
import { KORTA_MANADER, MANADER } from '@/lib/datum'
import { uppraknade } from '@/lib/texter'
import type { Maltid, Maltidsrad, Matatare, Matprodukt, Ratt, Turmatrad } from '@/lib/typer'

export interface Person {
  id: string
  namn: string
}

/** Kostbehovet med deltagaren det gäller, så att bara den som äter raden får en varning. */
export type Personbehov = Behov & { deltagare_id: string }

export interface Rattuppslag {
  ratter: ReadonlyMap<string, Ratt>
  pasar: ReadonlyMap<string, Matprodukt>
  /** Det som är känt om varje ingrediens i en egen rätt. null är okänt. */
  kost?: ReadonlyMap<string, readonly (Kostinfo | null)[]>
}

// ─── Adressen ────────────────────────────────────────────────────────────────

/**
 * Personen i personfiltret: ?visa= med deltagarens id, eller den inloggade med gamla ?min=1. null (Hela gruppen) när
 * ingen är vald eller personen inte finns i turen.
 */
export function tolkaVisa(visa: string | null, min: string | null, personer: readonly Person[], jag: string | null): string | null {
  const id = visa ?? (min === '1' ? jag : null)
  return id && personer.some((p) => p.id === id) ? id : null
}

/** Dagen i adressen: ?dagen=2, och ?dagen=r1 för Reservdag 1. */
export function dagtext(dag: number): string {
  return dag < 0 ? `r${-dag}` : String(dag)
}

export function rutnyckel(dag: number, maltid: Maltid): string {
  return `${dagtext(dag)}-${maltid}`
}

/**
 * Dagvyn ur adressen: ?dagen=2 öppnar dagen, och ?dagen=2-lunch öppnar den med lunchen markerad. null när dagen inte
 * finns i turen.
 */
export function tolkaDagvy(text: string | null, dagar: readonly Matdag[]): { dag: Matdag; maltid: Maltid | null } | null {
  const ruta = tolkaRutnyckel(text, dagar)
  if (ruta) return ruta
  const dag = tolkaDagtext(text, dagar)
  return dag ? { dag, maltid: null } : null
}

/** Nyckeln för den utfällda rätten i dagvyn: dag, måltid och rätt, så att den står kvar efter en ändring. */
export const utfallningsnyckel = (dag: number, maltid: Maltid, rattId: string) => `${dag}:${maltid}:${rattId}`

/** "lördag 5 december" blir "Lördag 5 dec", för knapparna som byter dag. */
export function knappdatum(datum: string): string {
  const [veckodag, nummer, manad] = datum.split(' ')
  const kort = KORTA_MANADER[MANADER.findIndex((m) => m === manad)] ?? manad
  return `${veckodag.charAt(0).toUpperCase()}${veckodag.slice(1)} ${nummer} ${kort}`
}

/**
 * De korta namnen på personerna i högerkanten av rutorna: första bokstaven, och när flera har samma första bokstav så
 * många bokstäver att de går att skilja åt ("Ad" och "An").
 */
export function kortaNamn(personer: readonly Person[]): Map<string, string> {
  const grupper = new Map<string, Person[]>()
  for (const p of personer) {
    const forsta = p.namn.trim().charAt(0).toLowerCase()
    grupper.set(forsta, [...(grupper.get(forsta) ?? []), p])
  }
  const kort = new Map<string, string>()
  for (const grupp of grupper.values()) {
    const namn = grupp.map((p) => p.namn.trim())
    const langst = Math.max(...namn.map((n) => n.length))
    let k = 1
    while (k < langst && new Set(namn.map((n) => n.slice(0, k).toLowerCase())).size < namn.length) k++
    grupp.forEach((p, i) => kort.set(p.id, namn[i].charAt(0).toUpperCase() + namn[i].slice(1, k)))
  }
  // I turens ordning.
  return new Map(personer.map((p) => [p.id, kort.get(p.id)!]))
}

/**
 * Vilka som äter en rätt, som det visas till vänster i varje rad: alla (en liten etikett "Alla"), en eller två
 * personer (deras initialer i personfärgen) eller hur många av alla ("3 av 4"). per är "3 var" när var och en äter
 * flera av samma rätt, och "3 st" för en person.
 */
export interface Atarvisning {
  typ: 'alla' | 'personer' | 'antal' | 'ingen'
  /** De som äter, i turens ordning. */
  personer: string[]
  /** "3 av 4" för typen antal. */
  antal: string | null
  per: string | null
}

export function atarvisning(atare: readonly string[], personer: readonly string[], perPerson = 1): Atarvisning {
  const vilka = personer.filter((p) => atare.includes(p))
  const typ = vilka.length === 0 ? 'ingen' : vilka.length === personer.length ? 'alla' : vilka.length <= 2 ? 'personer' : 'antal'
  return {
    typ,
    personer: vilka,
    antal: typ === 'antal' ? `${vilka.length} av ${personer.length}` : null,
    per: perPerson > 1 && vilka.length > 0 ? `${perPerson} ${vilka.length === 1 ? 'st' : 'var'}` : null,
  }
}

/**
 * Vilka som äter en rätt i text, för hovringen och listan i en ruta: "Alla" när alla som deltar äter, initialerna för
 * en eller två ("O, E") och annars "3 av 4". Äter var och en flera av samma rätt läggs antalet till: "Alla, 3 var",
 * och för en person "O, 3 st".
 */
export function atartext(atare: readonly string[], personer: readonly string[], korta: ReadonlyMap<string, string>, perPerson = 1): string {
  const vilka = personer.filter((p) => atare.includes(p))
  const bas =
    vilka.length === 0 ? 'Ingen' : vilka.length === personer.length ? 'Alla' : vilka.length <= 2 ? vilka.map((p) => korta.get(p) ?? '?').join(', ') : `${vilka.length} av ${personer.length}`
  if (perPerson <= 1 || vilka.length === 0) return bas
  return `${bas}, ${perPerson} ${vilka.length === 1 ? 'st' : 'var'}`
}

/** Dagen ur adressen, eller null när den inte finns i turen. */
export function tolkaDagtext(text: string | null, dagar: readonly Matdag[]): Matdag | null {
  return dagar.find((d) => dagtext(d.dag) === text) ?? null
}

const MALTIDSNYCKLAR: readonly Maltid[] = ['frukost', 'lunch', 'middag', 'mellanmal']

/** Måltiden ur adressen, eller null när den inte finns i turen. */
export function tolkaRutnyckel(text: string | null, dagar: readonly Matdag[]): { dag: Matdag; maltid: Maltid } | null {
  const m = /^(r?)(\d{1,2})-([a-z]+)$/.exec(text ?? '')
  if (!m) return null
  const nyckel = m[1] ? -Number(m[2]) : Number(m[2])
  const dag = dagar.find((d) => d.dag === nyckel)
  const maltid = MALTIDSNYCKLAR.find((x) => x === m[3])
  return dag && maltid ? { dag, maltid } : null
}

/** Måltiden före eller efter, över dagsgränsen. null i början och slutet av turen. */
export function grannmaltid(dagar: readonly Matdag[], dag: number, maltid: Maltid, steg: 1 | -1): { dag: Matdag; maltid: Maltid } | null {
  const n = dagar.findIndex((d) => d.dag === dag) * MALTIDSNYCKLAR.length + MALTIDSNYCKLAR.indexOf(maltid) + steg
  const d = dagar[Math.floor(n / MALTIDSNYCKLAR.length)]
  return n >= 0 && d ? { dag: d, maltid: MALTIDSNYCKLAR[n % MALTIDSNYCKLAR.length] } : null
}

/** Vad som gäller för reservdagarna, i matsedeln. */
export const RESERVTEXT = 'Maten behövs bara om turen drar ut. Den räknas inte i energin per dag, men ingår i inköpslistan och vikten.'

/** "fredag 4 december" blir "fre 4 dec", och utan månad "fre 4". */
export function kortDatum(datum: string, medManad = true): string {
  const [veckodag, nummer, manad] = datum.split(' ')
  const kort = KORTA_MANADER[MANADER.findIndex((m) => m === manad)] ?? manad
  return [veckodag.slice(0, 3), nummer, medManad && kort].filter(Boolean).join(' ')
}

// ─── Rutan ───────────────────────────────────────────────────────────────────

/**
 * Namnet som det står i en ruta: en påse med sitt svenska namn, annars originalnamnet utan förpackningen inom parentes
 * sist, och utan märke. En egen rätt som den är.
 */
export function kortnamn(ratt: Ratt, pasar: ReadonlyMap<string, Matprodukt>): string {
  const pase = ratt.matprodukt_id ? pasar.get(ratt.matprodukt_id) : undefined
  if (!pase) return ratt.namn
  if (pase.svenskt_namn) return pase.svenskt_namn
  return pase.namn.replace(/\s*\([^()]*\)$/, '') || pase.namn
}

export interface Rutrad {
  rattId: string
  text: string
  /** Vilka som äter: "Alla", "O, E", "3 av 4" eller "Alla, 3 var" (atartext). */
  atare: string
  /** De som äter rätten i måltiden, i turens ordning. */
  atareIds: string[]
  /** Hur vilka som äter visas till vänster i raden. */
  visning: Atarvisning
  portioner: number
  /** Den valda personen i personfiltret äter inte rätten. Raden tonas ner men syns. */
  nedtonad: boolean
  /** Påsens märke när en annan rad i måltiden har samma namn, så att de går att skilja åt. Annars null. */
  marke: string | null
  /** Måltidens rader med rätten, för kostvarningen. */
  maltider: Maltidsrad[]
  /** De som bär rätten, i turens ordning, och sist ALLA_DELAR när var och en bär sin del av en rad. */
  barare: string[]
  /** Någon rad med rätten har ingen som bär den. */
  utanBarare: boolean
  /** Måltiden äts någon annanstans, så att det inte finns något att bära. */
  annanstans: boolean
}

export interface Ruta {
  /** Upp till fyra rader, en per rätt, flest portioner först. Med fem eller fler visas tre, se fler. */
  rader: Rutrad[]
  /** Hur många rätter som inte visas ("och 2 till"), annars 0. */
  fler: number
  /** Alla rätter med antal, för hela listan vid hovring. */
  alla: string[]
}

/**
 * Det som står i en ruta: en rad per rätt med vilka som äter och bäraren, flest portioner först. Med en vald person i
 * personfiltret (visa) står rätterna personen äter först, och de andra är nedtonade.
 */
export function rutinnehall(
  rader: readonly Maltidsrad[],
  uppslag: Rattuppslag,
  atare: readonly Matatare[],
  personer: readonly string[],
  val: { korta?: ReadonlyMap<string, string>; visa?: string | null } = {},
): Ruta {
  const perRatt = new Map<string, Maltidsrad[]>()
  for (const r of rader) {
    if (!uppslag.ratter.has(r.ratt_id)) continue
    perRatt.set(r.ratt_id, [...(perRatt.get(r.ratt_id) ?? []), r])
  }
  const delar: Rutrad[] = [...perRatt].map(([rattId, rs]) => {
    // Hur många av rätten varje person äter i måltiden.
    const perPerson = new Map<string, number>()
    for (const r of rs) for (const p of atareFor(r.id, atare, personer)) perPerson.set(p, (perPerson.get(p) ?? 0) + 1)
    const antal = [...perPerson.values()]
    const portioner = antal.reduce((a, b) => a + b, 0)
    const atareIds = personer.filter((p) => perPerson.has(p))
    const lika = antal.every((x) => x === antal[0])
    // Bärarna, och ALLA_DELAR för rader där var och en bär sin del.
    const bar = new Set(rs.map(bararval).filter((b): b is string => !!b))
    return {
      rattId,
      text: kortnamn(uppslag.ratter.get(rattId)!, uppslag.pasar),
      atare: atartext(atareIds, personer, val.korta ?? new Map(), lika ? (antal[0] ?? 1) : 1),
      atareIds,
      visning: atarvisning(atareIds, personer, lika ? (antal[0] ?? 1) : 1),
      portioner,
      nedtonad: !!val.visa && !perPerson.has(val.visa),
      marke: null,
      maltider: rs,
      barare: [...personer.filter((p) => bar.has(p)), ...[...bar].filter((b) => !personer.includes(b))],
      utanBarare: rs.some((r) => !bararval(r)),
      annanstans: atsAnnanstans(uppslag.ratter.get(rattId)),
    }
  })
  // Två rader med samma namn (till exempel två påsar Kyckling tikka masala) får sitt märke under namnet.
  for (const d of delar) {
    if (delar.filter((x) => x.text.toLowerCase() === d.text.toLowerCase()).length < 2) continue
    const ratt = uppslag.ratter.get(d.rattId)
    d.marke = ratt?.matprodukt_id ? (uppslag.pasar.get(ratt.matprodukt_id)?.marke ?? null) : null
  }
  delar.sort((a, b) => Number(a.nedtonad) - Number(b.nedtonad) || b.portioner - a.portioner)
  const visas = delar.length > 4 ? 3 : delar.length
  return { rader: delar.slice(0, visas), fler: delar.length - visas, alla: delar.map((d) => `${d.text}, ${d.atare}`) }
}

/** Vilka som äter en rätt, för skärmläsare: "äts av alla" eller "äts av Oscar och Ebba". */
export function atesAv(atare: readonly string[], personer: readonly string[], namnFor: (id: string) => string): string {
  return atare.length === personer.length ? 'äts av alla' : `äts av ${uppraknade(atare.map(namnFor))}`
}

/** Raderna som personen äter. */
export function raderForPerson(rader: readonly Maltidsrad[], atare: readonly Matatare[], personer: readonly string[], person: string): Maltidsrad[] {
  return rader.filter((r) => atareFor(r.id, atare, personer).includes(person))
}

/**
 * De som inte har någon rad i en huvudmåltid där andra har det. Tom när måltiden är tom (då är den tom för alla) och
 * för mellanmål och reservdagar, som är frivilliga.
 */
export function saknarMat(maltid: Maltid, rader: readonly Maltidsrad[], atare: readonly Matatare[], personer: readonly string[]): string[] {
  if (rader.length === 0 || rader[0].dag < 0 || !HUVUDMALTIDER.includes(maltid)) return []
  const har = new Set(rader.flatMap((r) => atareFor(r.id, atare, personer)))
  return personer.filter((p) => !har.has(p))
}

// ─── Kosten ──────────────────────────────────────────────────────────────────

/** Det som behövs av en rad för kosten: en rad i en måltid eller en sak i Snacks och basvaror. */
type Kostunderrad = Pick<Maltidsrad, 'id' | 'ratt_id'>

/**
 * Kostvarningarna för en rad, bara för dem som äter den. Vem som bär spelar ingen roll, och varningarna är desamma när
 * bara en person äter raden.
 */
export function varningarForRad(rad: Kostunderrad, uppslag: Rattuppslag, behov: readonly Personbehov[], atare: readonly Matatare[], personer: readonly string[]): Varning[] {
  const ratt = uppslag.ratter.get(rad.ratt_id)
  if (!ratt) return []
  const vilka = atareFor(rad.id, atare, personer)
  const deras = behov.filter((b) => vilka.includes(b.deltagare_id))
  const pase = ratt.matprodukt_id ? uppslag.pasar.get(ratt.matprodukt_id) : undefined
  return pase ? varningar(pase, deras) : varningarForRatt(uppslag.kost?.get(ratt.id) ?? [], deras)
}

/** Det viktigaste i varningarna: rätten passar inte någon som äter, det är okänt, den kan innehålla spår, eller spåren är okända. */
export type Kostlage = 'passar-inte' | 'gluten' | 'okand' | 'spar' | 'okant-spar' | null

/** Det allvarligaste först. */
const KOSTORDNING = ['passar-inte', 'gluten', 'okand', 'spar', 'okant-spar'] as const

export function kostlage(lista: readonly Varning[]): Kostlage {
  return samstaKost(
    lista.map((v) => (!v.okand ? 'passar-inte' : v.spar ? (v.spar === 'finns' ? 'spar' : 'okant-spar') : /gluten/i.test(v.text) ? 'gluten' : 'okand')),
  )
}

/** Den korta texten i en ruta och vid en dag. Hela varningen står i den öppnade måltiden. */
const STATUSKOST: Record<Exclude<Kostlage, null | 'passar-inte'>, (ratter: string) => string> = {
  gluten: (r) => `${r} med okänt gluten`,
  okand: (r) => `${r} med okänd kost`,
  spar: (r) => `${r} kan ha spår`,
  'okant-spar': (r) => `${r} med okända spår`,
}

/** "Oscar" när det gäller en person, annars "2 personer". */
const vilkaText = (namn: readonly string[]) => (namn.length === 1 ? namn[0] : `${namn.length} personer`)

/** Namnen på dem som äter någon av raderna och som rätten säkert inte passar, i turens ordning. */
export function passarInte(rader: readonly Kostunderrad[], u: Pick<Underlag, 'uppslag' | 'behov' | 'atare' | 'personer'>): string[] {
  const ids = u.personer.map((p) => p.id)
  return u.personer
    .filter((p) => {
      const mina = u.behov.filter((b) => b.deltagare_id === p.id)
      return mina.length > 0 && rader.some((r) => varningarForRad(r, u.uppslag, mina, u.atare, ids).some((v) => !v.okand))
    })
    .map((p) => p.namn)
}

/**
 * Den korta kosttexten för en ruta eller en dag: "Passar inte Oscar" eller "Passar inte 2". Okänt innehåll står bara i
 * den öppnade rätten och samlat i statusraden.
 */
export function korttext(rader: readonly Maltidsrad[], u: Pick<Underlag, 'uppslag' | 'behov' | 'atare' | 'personer'>): string | null {
  const ids = u.personer.map((p) => p.id)
  const lage = kostlage(rader.flatMap((r) => varningarForRad(r, u.uppslag, u.behov, u.atare, ids)))
  return lage === 'passar-inte' ? `Passar inte ${vilkaText(passarInte(rader, u))}` : null
}

/**
 * Den korta kostraden för en rätt i dagvyn: "Passar inte Oscar", "Gluten okänt", "Kost okänd", "Kan ha spår",
 * "Spår okända" eller null. Okända spår är vanliga, så de står dämpat och tävlar inte med det som säkert inte passar.
 */
export function radkost(rader: readonly Kostunderrad[], u: Pick<Underlag, 'uppslag' | 'behov' | 'atare' | 'personer'>): { text: string; dampad: boolean } | null {
  const ids = u.personer.map((p) => p.id)
  const lage = kostlage(rader.flatMap((r) => varningarForRad(r, u.uppslag, u.behov, u.atare, ids)))
  if (lage === null) return null
  const text = lage === 'passar-inte' ? `Passar inte ${vilkaText(passarInte(rader, u))}` : { gluten: 'Gluten okänt', okand: 'Kost okänd', spar: 'Kan ha spår', 'okant-spar': 'Spår okända' }[lage]
  return { text, dampad: lage === 'okant-spar' }
}

/**
 * Kosten för en sak i Snacks och basvaror: den korta raden och hela varningarna, för dem som äter saken eller bara den
 * valda i personfiltret (visa). Bara det som säkert inte passar står i rost. Kaffe, kryddor och olja har sällan känt
 * innehåll, så det okända är dämpat för att inte dränka en riktig varning.
 */
export function turkost(rad: Kostunderrad, u: Pick<Underlag, 'uppslag' | 'behov' | 'atare' | 'personer'>, visa: string | null): { kort: { text: string; dampad: boolean } | null; varningar: Varning[] } {
  const sina = { ...u, behov: visa ? u.behov.filter((b) => b.deltagare_id === visa) : u.behov }
  const varningar = varningarForRad(rad, u.uppslag, sina.behov, u.atare, u.personer.map((p) => p.id))
  const kort = radkost([rad], sina)
  return { kort: kort && { ...kort, dampad: varningar.every((v) => v.okand) }, varningar }
}

/**
 * Etiketten överst i en måltid i dagvyn. Ett problem står alltid som det är: "Tom" för en tom frukost, lunch eller
 * middag, "3 saknar mat" eller "Passar inte Oscar". Annars "Alla har mat", eller för mellanmål och reservdagar, som är
 * frivilliga, hur många rätter måltiden har. Med en vald person i personfiltret (visa) gäller det personen: "Mammuri
 * saknar mat", "Passar inte Oscar" bara för den valda, och "Har mat".
 */
export function kolumnstatus(
  dag: Matdag,
  maltid: Maltid,
  visa: string | null,
  u: Pick<Underlag, 'maltider' | 'atare' | 'uppslag' | 'personer' | 'behov'>,
): { ton: 'klar' | 'problem' | 'info'; text: string } {
  const ids = u.personer.map((p) => p.id)
  const rader = u.maltider.filter((m) => m.dag === dag.dag && m.maltid === maltid && u.uppslag.ratter.has(m.ratt_id))
  const viktig = HUVUDMALTIDER.includes(maltid) && !dag.reserv
  // Reservdagen visar aldrig något i rost: bara hur många rätter den har.
  if (dag.reserv) {
    const antal = new Set(rader.map((r) => r.ratt_id)).size
    return { ton: 'info', text: antal === 0 ? 'Frivilligt' : antal === 1 ? '1 rätt' : `${antal} rätter` }
  }
  if (rader.length === 0) return viktig && !tomTur(u) ? { ton: 'problem', text: 'Tom' } : { ton: 'info', text: viktig ? 'Tom' : 'Frivilligt' }
  const saknar = saknarMat(maltid, rader, u.atare, ids).filter((p) => !visa || p === visa)
  if (saknar.length > 0) return { ton: 'problem', text: visa ? `${u.personer.find((p) => p.id === visa)?.namn ?? 'Personen'} saknar mat` : `${saknar.length} saknar mat` }
  const passar = passarInte(rader, visa ? { ...u, behov: u.behov.filter((b) => b.deltagare_id === visa) } : u)
  if (passar.length > 0) return { ton: 'problem', text: `Passar inte ${vilkaText(passar)}` }
  if (viktig) return { ton: 'klar', text: visa ? 'Har mat' : 'Alla har mat' }
  const ratter = new Set(rader.map((r) => r.ratt_id)).size
  return { ton: 'info', text: ratter === 1 ? '1 rätt' : `${ratter} rätter` }
}

function samstaKost(lagen: readonly Kostlage[]): Kostlage {
  return KOSTORDNING.find((k) => lagen.includes(k)) ?? null
}

// ─── Statusen ────────────────────────────────────────────────────────────────

export interface Underlag {
  maltider: readonly Maltidsrad[]
  atare: readonly Matatare[]
  uppslag: Rattuppslag
  behov: readonly Personbehov[]
  personer: readonly Person[]
}

interface Dagslage {
  dag: Matdag
  tomma: Maltid[]
  /** Personerna som saknar mat i en måltid där andra har det. */
  saknar: { person: Person; maltid: Maltid }[]
  /** "Passar inte Oscar", eller null. */
  kost: string | null
}

function dagslage(dag: Matdag, u: Underlag): Dagslage {
  const ids = u.personer.map((p) => p.id)
  const dagens = u.maltider.filter((m) => m.dag === dag.dag && u.uppslag.ratter.has(m.ratt_id))
  const rader = (maltid: Maltid) => dagens.filter((m) => m.maltid === maltid)
  return {
    dag,
    tomma: HUVUDMALTIDER.filter((m) => rader(m).length === 0),
    saknar: HUVUDMALTIDER.flatMap((maltid) => saknarMat(maltid, rader(maltid), u.atare, ids).map((id) => ({ person: u.personer.find((p) => p.id === id)!, maltid }))),
    kost: korttext(dagens, u),
  }
}

function etikett(maltid: Maltid): string {
  const ord = maltidsord(maltid)
  return ord.charAt(0).toUpperCase() + ord.slice(1)
}

/**
 * Sant när turen inte har någon rätt alls. Då är inget fel än: tomma måltider är neutrala, dagarna har ingen rost status
 * och statusraden säger hur många måltider det finns att planera.
 */
export function tomTur(u: Pick<Underlag, 'maltider' | 'uppslag'>): boolean {
  return !u.maltider.some((m) => u.uppslag.ratter.has(m.ratt_id))
}

/** Sant när dagen inte har någon rätt i någon måltid. Då är den inte påbörjad, och inget i den visas som ett fel. */
export function tomDag(dag: Matdag, u: Pick<Underlag, 'maltider' | 'uppslag'>): boolean {
  return !u.maltider.some((m) => m.dag === dag.dag && u.uppslag.ratter.has(m.ratt_id))
}

/** Raden under dagens namn: "Alla har mat", eller det viktigaste som saknas. */
export function dagsstatus(dag: Matdag, u: Underlag): { klar: boolean; text: string } {
  const l = dagslage(dag, u)
  if (l.tomma.length > 0) return { klar: false, text: l.tomma.length === 1 ? `${etikett(l.tomma[0])} tom` : `${l.tomma.length} måltider tomma` }
  const antal = new Set(l.saknar.map((s) => s.person.id)).size
  if (antal > 0) return { klar: false, text: `${antal} saknar mat` }
  if (l.kost) return { klar: false, text: l.kost }
  return { klar: true, text: 'Alla har mat' }
}

/** Var en del i statusraden leder. */
export type Statusmal = { typ: 'maltid'; dag: number; maltid: Maltid; rattId?: string } | { typ: 'turen' } | { typ: 'inkop' } | { typ: 'packning' } | { typ: 'kostbehov' }

export interface Statusdel {
  nyckel: string
  text: string
  mal: Statusmal
  /** Inget fel än, bara något att göra (en tur utan rätter). Pricken är grå. */
  neutral?: boolean
}

/**
 * Statusraden: det som behöver göras, det viktigaste först, där varje del leder dit det löses. Klara dagar står inte med.
 * Ordningen: någon saknar mat, rätten passar inte, okänt innehåll, rätter utan bärare, varor kvar att köpa. Reservdagarna
 * räknas inte. Snacks och basvaror (turmat) står med bara när något säkert inte passar.
 * veckodag ger dagens namn i text, till exempel "lördag", eller null när turen saknar datum.
 */
export function statusdelar(
  dagar: readonly Matdag[],
  u: Underlag,
  ovrigt: { attKopa: number; utanBarare: number; egnaKostbehovSaknas: boolean; turmat?: readonly Turmatrad[] },
  veckodag: (dag: Matdag) => string | null,
): Statusdel[] {
  const vandring = dagar.filter((d) => !d.reserv)
  const lagen = vandring.map((d) => dagslage(d, u))
  const ut: Statusdel[] = []
  const tomma = lagen.flatMap((l) => l.tomma.map((maltid) => ({ dag: l.dag, maltid })))
  if (tomma.length > 0)
    ut.push(
      tomTur(u)
        ? { nyckel: 'tomma', text: tomma.length === 1 ? '1 måltid att planera' : `${tomma.length} måltider att planera`, mal: { typ: 'maltid', dag: tomma[0].dag.dag, maltid: tomma[0].maltid }, neutral: true }
        : { nyckel: 'tomma', text: `Planera ${maltidsord(tomma[0].maltid)} ${tomma[0].dag.namn.toLowerCase()}`, mal: { typ: 'maltid', dag: tomma[0].dag.dag, maltid: tomma[0].maltid } },
    )

  const saknar = lagen.flatMap((l) => l.saknar.map((s) => ({ ...s, dag: l.dag })))
  if (saknar.length > 0) {
    const [forst] = saknar
    const personer = new Set(saknar.map((s) => s.person.id)).size
    const dagText = veckodag(forst.dag) ?? forst.dag.namn.toLowerCase()
    const text =
      saknar.length === 1
        ? `${forst.person.namn} saknar ${maltidsord(forst.maltid)} ${dagText}`
        : personer === 1
          ? `${forst.person.namn} saknar ${saknar.length} måltider`
          : `${personer} personer saknar mat`
    ut.push({ nyckel: 'saknar', text, mal: { typ: 'maltid', dag: forst.dag.dag, maltid: forst.maltid } })
  }

  const ids = u.personer.map((p) => p.id)
  const finns = new Set(vandring.map((d) => d.dag))
  const kostrader = u.maltider.filter((m) => finns.has(m.dag)).map((rad) => ({ rad, lage: kostlage(varningarForRad(rad, u.uppslag, u.behov, u.atare, ids)) }))
  const snacks = (ovrigt.turmat ?? []).filter((rad) => varningarForRad(rad, u.uppslag, u.behov, u.atare, ids).some((v) => !v.okand))
  const snacksdel: Statusdel[] =
    snacks.length > 0
      ? [{ nyckel: 'snacks', text: `${snacks.length === 1 ? '1 sak' : `${snacks.length} saker`} i ${SNACKS_OCH_FIKA} passar inte ${vilkaText(passarInte(snacks, u))}`, mal: { typ: 'turen' } }]
      : []
  for (const lage of KOSTORDNING) {
    // Snacks som inte passar står efter rätterna som inte passar och före det okända.
    if (lage === 'gluten') ut.push(...snacksdel)
    const traffar = kostrader.filter((k) => k.lage === lage)
    if (traffar.length === 0) continue
    const forst = [...traffar].sort((a, b) => a.rad.dag - b.rad.dag || MALTIDSNYCKLAR.indexOf(a.rad.maltid) - MALTIDSNYCKLAR.indexOf(b.rad.maltid))[0].rad
    const antal = new Set(traffar.map((k) => k.rad.ratt_id)).size
    const ratter = antal === 1 ? '1 rätt' : `${antal} rätter`
    ut.push({ nyckel: lage, text: lage === 'passar-inte' ? `${ratter} passar inte ${vilkaText(passarInte(traffar.map((k) => k.rad), u))}` : STATUSKOST[lage](ratter), mal: { typ: 'maltid', dag: forst.dag, maltid: forst.maltid, rattId: forst.ratt_id } })
  }

  if (ovrigt.utanBarare > 0) ut.push({ nyckel: 'barare', text: ovrigt.utanBarare === 1 ? '1 rätt utan bärare' : `${ovrigt.utanBarare} rätter utan bärare`, mal: { typ: 'packning' } })
  if (ovrigt.attKopa > 0) ut.push({ nyckel: 'inkop', text: ovrigt.attKopa === 1 ? '1 vara kvar att köpa' : `${ovrigt.attKopa} varor kvar att köpa`, mal: { typ: 'inkop' } })
  if (ovrigt.egnaKostbehovSaknas) ut.push({ nyckel: 'kostbehov', text: 'Ange dina kostbehov', mal: { typ: 'kostbehov' } })
  return ut
}

/**
 * Rätterna i planen som ingen bär, i den ordning de äts, med platserna där man väljer vem som bär. Egna rätter utan
 * ingredienser har inget att köpa eller väga och räknas inte, och inte heller Hela turen, som inte har någon måltid
 * att leda till. Den syns under Ingen bär än i Vem bär maten och hos ingen i inköpslistan.
 */
export function barradUtanBarare(data: Pick<Matdata, 'ratter' | 'ingredienser' | 'maltider'>, dagar: readonly Matdag[]): Barrad[] {
  return vemBarVad({ ...data, turmat: [] }, dagar).filter((r) => r.barsAv === null && (r.typ === 'pase' || data.ingredienser.some((i) => i.ratt_id === r.rattId)))
}
