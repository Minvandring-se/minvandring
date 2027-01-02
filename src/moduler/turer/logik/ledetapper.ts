// Ledens etapper i Ny tur och i planeringen: de riktiga ur public/osm/etapper.json, eller vårt eget förslag när leden
// inte har några som vi kan visa. Rena funktioner utan nät.
import type { Etappdag } from '@/moduler/turer/logik/etapper'
import type { Dagslinje } from '@/moduler/turer/logik/karta'
import { LEDFORSLAG } from '@/moduler/turer/logik/ledforslag'
import { bitAvPlan, egetTaltstalle, foreslaNatter, forvaldaDagar, helaLeden, MAX_DAGAR, plandagar, strackKm, type Ledplan, type Ledstalle, type Plandag, type Sovval, type Stracka } from '@/moduler/turer/logik/ledplan'

/** [från, till, km, läget där den börjar, läget där den slutar, nummer]. Lägena saknas när vi inte vet var på vägen den ligger. */
export type Filetapp = [fran: string | null, till: string | null, km: number, franPos: number | null, tillPos: number | null, nr: number | string | null]

export interface Kalla {
  namn: string
  adress: string
}

export interface Ledetapper {
  etapper: Filetapp[]
  /** Den som sköter leden, när etapperna inte kommer från OpenStreetMap. */
  kalla?: Kalla
  /** Hur lång vägen var när lägena räknades. Har kartan ändrats gäller de inte. */
  langd?: number
}

export interface Etappfil {
  leder: Record<string, Ledetapper>
  /** Leder som har egna etapper som vi inte har fått tag i alla av. */
  finns: Record<string, Kalla & { antal?: number }>
}

export function arEtappfil(v: unknown): v is Etappfil {
  const f = v as Etappfil | null
  return typeof f === 'object' && f !== null && typeof f.leder === 'object' && f.leder !== null && typeof f.finns === 'object' && f.finns !== null
}

/** Har kartan ändrats så här mycket sedan etapperna räknades gäller inte lägena, i km. */
const MAX_SKILLNAD = 1
/** Så nära slutet av en etapp ska ett ställe ligga för att man ska sova där, i km. */
const VID_SLUTET = 1

const medLagen = (e: Ledetapper, plan: Ledplan) => e.langd !== undefined && Math.abs(e.langd - plan.slut) <= MAX_SKILLNAD

/** Slutet på en etapp där kartan inte har något ställe att sova på. */
export const utanSovplats = (s: Ledstalle) => s.id.startsWith('etapp-')

/** Stugor först när leden har några, annars tält och vindskydd. */
export const vanligSovval = (plan: Ledplan): Sovval => (plan.stallen.some((s) => s.sort === 'stuga' || s.sort === 'annat') ? 'stuga' : 'blandat')

/** Dagarna vi föreslår för hela leden: samma som i Hitta. */
export const dagarForHela = (led: string, km: number): number => LEDFORSLAG.find((l) => l.led === led)?.dagar ?? forvaldaDagar(km, null)

export interface Listrad {
  /** Siffran på kartan och i listan. */
  nr: string
  namn: string
  /** Dit man kommer, för kartan. */
  till: string | null
  km: number
  /** Stugorna, tältplatserna och vindskydden på vägen, i den ordning man kommer till dem. */
  stopp: Ledstalle[]
  /** Båtar och bussar. */
  hinder: string[]
}

export interface Etapplista {
  /** ledens: de riktiga. forslag: våra. stopp: leden går på en dag, och raderna är tomma. */
  sort: 'ledens' | 'forslag' | 'stopp'
  rader: Listrad[]
  /** Linjen för varje rad. Tomt när vi inte vet var etapperna ligger. */
  linjer: Dagslinje[]
  /** Platsen där den första raden börjar. */
  start: string | null
  /** Ställena att sova på längs hela leden, när de inte står på raderna. */
  stopp: Ledstalle[]
  kalla: Kalla | null
  /** Leden har egna etapper hos någon annan, men vi har bara ett eget förslag. */
  finns: (Kalla & { antal?: number }) | null
}

/** Ställena mellan två lägen, i den riktning man går. Det som ligger intill där man börjar hör till raden före. */
function stoppMellan(plan: Ledplan, fran: number, till: number, medStarten: boolean): Ledstalle[] {
  const riktning = till >= fran ? 1 : -1
  return plan.stallen
    .filter((s) => s.sort !== 'ande' && (s.pos - fran) * riktning > (medStarten ? -0.1 : VID_SLUTET) && (till - s.pos) * riktning >= -VID_SLUTET)
    .map((s) => (s.namn.includes(`${plan.led}, `) ? { ...s, namn: s.namn.replace(`${plan.led}, `, '') } : s))
    .sort((a, b) => (a.pos - b.pos) * riktning)
}

const hinderMellan = (plan: Ledplan, a: number, b: number) =>
  plan.hinder.filter((h) => h.pos > Math.min(a, b) && h.pos <= Math.max(a, b) && !h.text.startsWith('Kartan saknar')).map((h) => h.text)

/** En etapp som en dag på kartan, med läget på leden så att den får sin höjdkurva. */
function somLinje(plan: Ledplan, i: number, fran: number, till: number): Dagslinje {
  const { linje, km } = bitAvPlan(plan, fran, till)
  const vagKm = (pos: number) => (plan.vand ? plan.slut - pos : pos)
  return { dag: { dag: i + 1, etapp: null, efterTuren: false }, linje, efterLed: true, lage: { led: plan.led, langd: plan.slut, fran: vagKm(fran), till: vagKm(till), km, texter: [] } }
}

function radnamn(fran: string | null, till: string | null, nr: string): string {
  // "Stentjärnarna till tältplats vid Stora Härsjön".
  if (fran && till) return `${fran} till ${till.replace(/^(Tältplats|Tält|Vindskydd) /, (t) => t.toLowerCase())}`
  return fran ? `Etapp ${nr} från ${fran}` : till ? `Etapp ${nr} till ${till}` : `Etapp ${nr}`
}

/** Siffrorna på etapperna: ledens egna när de går från 1 och uppåt utan hopp, annars ordningen i listan. */
function nummer(etapper: readonly Filetapp[]): string[] {
  const egna = etapper.every((e, i) => typeof e[5] === 'string' || e[5] === i + 1)
  const delade = etapper.some((e) => typeof e[5] === 'string')
  return etapper.map((e, i) => (egna || delade ? String(e[5]) : String(i + 1)))
}

/**
 * Det som visas om en vald led: dess etapper med ställena att sova på, eller vårt förslag. namn är ledens ändar, som de
 * heter på kartan. null när vi inte har något att visa.
 */
export function etapplista(led: string, plan: Ledplan | null, fil: Etappfil | null, namn: readonly (string | null)[] = []): Etapplista | null {
  const egna = fil && Object.hasOwn(fil.leder, led) ? fil.leder[led] : null
  const finns = fil && Object.hasOwn(fil.finns, led) ? fil.finns[led] : null
  const alla = plan ? stoppMellan(plan, 0, plan.varv ? plan.varv - 0.2 : plan.slut, true) : []
  if (egna) {
    const nr = nummer(egna.etapper)
    const lagda = plan && medLagen(egna, plan)
    return {
      sort: 'ledens',
      rader: egna.etapper.map(([fran, till, km, a, b], i) => ({
        nr: nr[i],
        namn: radnamn(fran, till, nr[i]),
        till,
        km: egna.kalla && !lagda ? km : Math.round(km),
        stopp: lagda ? stoppMellan(plan, a!, b!, i === 0) : [],
        hinder: lagda ? hinderMellan(plan, a!, b!) : [],
      })),
      linjer: lagda ? egna.etapper.map((e, i) => somLinje(plan, i, e[3]!, e[4]!)) : [],
      start: egna.etapper[0][0],
      stopp: lagda ? [] : alla,
      kalla: egna.kalla ?? null,
      finns: null,
    }
  }
  if (!plan) return finns ? { sort: 'stopp', rader: [], linjer: [], start: null, stopp: [], kalla: null, finns } : null
  const stracka = helaLeden(plan)
  const dagar = dagarForHela(led, strackKm(stracka))
  const delar = dagar > 1 ? plandagar(plan, stracka, foreslaNatter(plan, stracka, dagar, vanligSovval(plan))) : []
  if (delar.length < 2) return alla.length > 0 || finns ? { sort: 'stopp', rader: [], linjer: [], start: null, stopp: alla, kalla: null, finns } : null
  const ort = (s: Ledstalle) => (s === stracka.start ? (namn[0] ?? s.ort) : s === stracka.slut ? (namn[1] ?? s.ort) : s.ort)
  return { sort: 'forslag', ...dagslista(plan, delar, ort), stopp: [], kalla: null, finns }
}

/** Dagarna som rader med stoppen på vägen, och linjerna på kartan. */
function dagslista(plan: Ledplan, delar: readonly Plandag[], ort: (s: Ledstalle) => string = (s) => s.ort): Pick<Etapplista, 'rader' | 'linjer' | 'start'> {
  return {
    rader: delar.map((d, i) => ({
      nr: String(d.dag),
      namn: radnamn(ort(d.fran), ort(d.till), String(d.dag)),
      till: ort(d.till),
      km: Math.round(d.km),
      stopp: stoppMellan(plan, d.fran.pos, d.till.pos, i === 0),
      hinder: hinderMellan(plan, d.fran.pos, d.till.pos),
    })),
    linjer: delar.map((d, i) => somLinje(plan, i, d.fran.pos, d.till.pos)),
    start: ort(delar[0].fran),
  }
}

/** Det som visas om en del av en led: ledens egna etapper när delen börjar och slutar vid dem, annars vårt förslag på dagar. */
export function etapperForDel(plan: Ledplan, stracka: Stracka, fil: Etappfil | null): Etapplista {
  const egna = fil && Object.hasOwn(fil.leder, plan.led) ? fil.leder[plan.led] : null
  const ledens = natterUrEtapper(plan, stracka, egna)
  const natter = ledens ?? foreslaNatter(plan, stracka, forvaldaDagar(strackKm(stracka), null), vanligSovval(plan))
  return { sort: ledens ? 'ledens' : 'forslag', ...dagslista(plan, plandagar(plan, stracka, natter)), stopp: [], kalla: ledens ? (egna?.kalla ?? null) : null, finns: null }
}

/** Leden som dagarna i en tur. */
export interface Leddagar {
  /** Dagarna är vårt förslag och inte ledens egna etapper. */
  forslag: boolean
  dagar: Etappdag[]
  linjer: Dagslinje[]
}

/** Etapperna som dagar i en tur, så att leden går att visa över hela skärmen innan turen finns. */
export function somDagar(lista: Etapplista, led: string): Leddagar {
  const dagar = lista.rader.map(({ till, km }, i): Etappdag => {
    const etapp = { id: `etapp-${i + 1}`, tur_id: '', dag: i + 1, fran: i ? lista.rader[i - 1].till : lista.start, till, km, natt: null, boende: null, bokad: false, notering: null, linje: null, led }
    return { dag: i + 1, etapp, efterTuren: false }
  })
  return { forslag: lista.sort !== 'ledens', dagar, linjer: lista.linjer.map((l, i) => ({ ...l, dag: dagar[i] })) }
}

/** Leden, eller en del av den, som dagar. En led utan etapper på kartan är en enda dag från början till slut. */
export function dagarForLeden(plan: Ledplan, lista: Etapplista | null, del: Stracka | null, namn: readonly (string | null)[] = []): Leddagar {
  if (lista && lista.linjer.length > 0 && lista.linjer.length === lista.rader.length) return somDagar(lista, plan.led)
  const stracka = del ?? helaLeden(plan)
  const [fran, till] = del ? [del.start.ort, del.slut.ort] : plan.varv ? [namn[0] ?? null, namn[0] ?? null] : [namn[0] ?? null, namn[1] ?? null]
  const km = Math.round(strackKm(stracka) * 10) / 10
  const dag: Etappdag = { dag: 1, etapp: { id: 'etapp-1', tur_id: '', dag: 1, fran, till, km, natt: null, boende: null, bokad: false, notering: null, linje: null, led: plan.led }, efterTuren: false }
  return { forslag: true, dagar: [dag], linjer: [{ ...somLinje(plan, 0, stracka.start.pos, stracka.slut.pos), dag }] }
}

/** De viktigaste ställena när alla inte får plats: stugorna först och de namnlösa sist, i ledens ordning. En för mycket visas hellre än "1 till". */
export function viktigast(stopp: readonly Ledstalle[], max: number): Ledstalle[] {
  if (stopp.length <= max + 1) return [...stopp]
  const vikt = (s: Ledstalle) => (/^(Vindskydd|Tältplats) /.test(s.namn) ? 3 : s.sort === 'stuga' || s.sort === 'annat' ? 0 : s.sort === 'talt' ? 1 : 2)
  const med = new Set(stopp.toSorted((a, b) => vikt(a) - vikt(b)).slice(0, max))
  return stopp.filter((s) => med.has(s))
}

/**
 * Nätterna som följer ledens etapper, när man går hela leden eller en del som börjar och slutar vid etapper. Där ett
 * ställe att sova på ligger vid etappens slut är natten där, och annars på orten. null när etapperna inte går att följa.
 */
export function natterUrEtapper(plan: Ledplan, stracka: Stracka, etapper: Ledetapper | null): Ledstalle[] | null {
  if (!etapper || plan.varv || !medLagen(etapper, plan)) return null
  const [fran, till] = [Math.min(stracka.start.pos, stracka.slut.pos), Math.max(stracka.start.pos, stracka.slut.pos)]
  const hela = strackKm(stracka) >= plan.gangKm(plan.slut) - 0.1
  const granser = etapper.etapper.flatMap((e) => [e[3]!, e[4]!])
  if (!hela && [fran, till].some((pos) => !granser.some((g) => Math.abs(g - pos) <= VID_SLUTET))) return null
  const riktning = stracka.slut.pos > stracka.start.pos ? 1 : -1
  const ordning = { stuga: 0, annat: 1, talt: 2, vindskydd: 3, ande: 9, fri: 9 }
  const natter = etapper.etapper
    .slice(0, -1)
    .filter((e) => hela || (e[4]! > fran + VID_SLUTET && e[4]! < till - VID_SLUTET))
    .map(([, till, , , pos], i): Ledstalle => {
      const nara = plan.stallen.filter((s) => s.sort !== 'ande' && Math.abs(s.pos - pos!) <= VID_SLUTET).sort((a, b) => ordning[a.sort] - ordning[b.sort] || Math.abs(a.pos - pos!) - Math.abs(b.pos - pos!))[0]
      // Dagen heter som etappen, och natten är på stället.
      if (nara) return till ? { ...nara, ort: till } : nara
      return till ? { id: `etapp-${i + 1}`, ort: till, namn: till, sort: 'annat', pos: pos!, km: plan.gangKm(pos!) } : egetTaltstalle(plan, stracka, pos!)
    })
    .sort((a, b) => (a.pos - b.pos) * riktning)
  return natter.length < MAX_DAGAR ? natter : null
}
