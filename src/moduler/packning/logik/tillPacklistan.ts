// Saker ur mitt förråd till en turs packlista: fyller saken en öppen rad, blir den en ny rad eller är den redan med? Allt
// räknas ut och visas innan något sparas. En rad som redan har en sak skrivs aldrig över. Rena funktioner utan databas.
import { nyaRader, type NyaRader } from '@/moduler/packning/logik/behov'
import { arGasforslag, harSak, type Modell } from '@/moduler/packning/logik/byt'
import { likaNamn, plagg } from '@/moduler/packning/logik/minLista'
import { FORSLAG_GEMENSAMT, iPacklistan, sammaSort, statusnyckel, vantarPaMig, viktrader, type Bars } from '@/moduler/packning/logik/packlista'
import { ALLA, INGEN, MAX_PACKANTAL, type Vem } from '@/moduler/packning/logik/radandring'
import type { Koppling } from '@/moduler/packning/logik/sakensTurer'
import { STARTMALLAR } from '@/moduler/packning/logik/startmallar'
import { packvikter } from '@/moduler/packning/logik/vikt'
import { formateraVikt, KATEGORIER } from '@/moduler/utrustning'
import { uppraknade } from '@/lib/texter'
import type { DeltagareRad, Forradssak, PackradRad, PackstatusRad } from '@/lib/typer'

/** Turens packlista som den är nu, sedd av mig. */
export interface Turlista {
  turId: string
  /** Min egen rad i turen. */
  mittId: string
  deltagare: readonly DeltagareRad[]
  rader: readonly PackradRad[]
  status: readonly PackstatusRad[]
  /** Mina kopplingar i turen (packrad_sak): radens id och min sak. Bara jag ser dem. */
  kopplingar: ReadonlyMap<string, string>
}

/** Hur säkert en öppen rad passar saken. Bara det säkraste väljs åt en, och ett kanske får man alltid svara på själv. */
type Passning = 'vald' | 'samma-namn' | 'samma-sort' | 'kanske'

export interface Traff {
  rad: PackradRad
  passning: Passning
}

/** En sak och raderna den har något med att göra. */
export interface Sakforslag {
  sak: Forradssak
  /** Raden där just min sak redan ligger. */
  finns: PackradRad | null
  /** Så många av saken som redan är med, på alla rader den ligger på. */
  antalMed: number
  /** Öppna rader som saken kan fylla, den säkraste först. */
  passar: Traff[]
  /** Någon annans rad med samma sak. Den är inte min, så den räknas inte som att saken är med. */
  hosAndra: PackradRad | null
  /** Antalet man redan har valt att ta med, eller null när man har valt saken utan antal. */
  valtAntal: number | null
}

/** Det man har valt innan förslagen räknas ut. */
export interface Forhandsval {
  /** Antalet per sak, från Lägg till utrustning i packlistan. */
  antal?: ReadonlyMap<string, number>
  /** Raden man valde saken till, från raden i packlistan. Den går före alla andra, om den fortfarande är öppen. */
  radId?: string
}

/** Vart saken ska: till en öppen rad, till en egen rad, eller kvar där den redan ligger. */
export type Mal = { typ: 'fyll' | 'finns'; radId: string } | { typ: 'ny' }

export interface Val {
  /** null när flera rader passar och man inte har valt än. */
  mal: Mal | null
  antal: number
  vem: Vem
  /** Saken bärs åt hela gruppen. */
  gemensam: boolean
}

export type Valen = ReadonlyMap<string, Val>

// ─── Vilka rader som passar ───────────────────────────────────────────────────

/**
 * Sorter som rymmer helt olika saker, till exempel toapapper och tandborste. Där räcker inte sorten, utan namnen måste
 * ha något ord gemensamt.
 */
export const BLANDADE_SORTER: readonly string[] = [
  'packpasar', 'ryggsackstillbehor', 'talttillbehor', 'kaffe', 'disk', 'matforvaring', 'laddning', 'kommunikation', 'ljud', 'kamera', 'eld',
  'nodutrustning', 'mediciner', 'salvor', 'skidor', 'pulka', 'lavin', 'toalett', 'tvatt', 'personlig', 'hundsele', 'tassvard', 'hundmat', 'fiske', 'bocker', 'ovrigt',
]

/** Räknas ut första gången den behövs, eftersom utrustning och packning använder varandra och kategorierna laddas sist. */
function enGang<T>(rakna: () => T): () => T {
  let svar: { varde: T } | null = null
  return () => (svar ??= { varde: rakna() }).varde
}

/** Namn som bara säger vad gruppen behöver, som "Brännare" och "Kök", och inte vilken modell det är. */
const behovsnamnen = enGang(
  () =>
    new Set(
      [
        ...STARTMALLAR.flatMap((m) => m.rader.map((r) => r.namn)),
        ...FORSLAG_GEMENSAMT.map((f) => f.namn),
        ...KATEGORIER.flatMap((k) => k.under.flatMap((u) => [u.etikett, ...u.etikett.replace(/\s*\(.*\)$/, '').split(/,\s*|\s+och\s+/)])),
      ].map(likaNamn),
    ),
)

/** Sorter som en person brukar bära åt gruppen i MinVandrings packlistor, till exempel brännare och tält. */
const deladeSorter = enGang(() => new Set(STARTMALLAR.flatMap((m) => m.rader.filter((r) => r.vem === 'gemensam').map((r): string => r.underkategori))))

const ordI = (namn: string) => likaNamn(namn).split(/[^\p{L}\p{N}]+/u).filter((o) => o.length >= 4)

/** Har namnen något ord gemensamt, som "Tandborste" och "Tandborste och tandkräm"? */
function delarOrd(a: string, b: string): boolean {
  const ord = ordI(b)
  return ordI(a).some((o) => ord.includes(o))
}

/**
 * Är raden öppen för mig: gruppens rad som väntar på min sak, en gemensam rad som ingen bär, eller min egen rad där jag
 * inte har valt någon sak? Har raden redan en sak, eller bär någon annan den, är den aldrig öppen.
 */
function arOppen(r: PackradRad, lista: Turlista, status: ReadonlyMap<string, PackstatusRad>): boolean {
  if (!r.med || lista.kopplingar.has(r.id)) return false
  if (r.alla) return vantarPaMig(r, status, lista.mittId)
  if (r.bars_av !== null && r.bars_av !== lista.mittId) return false
  // Det jag redan har packat är en riktig sak, även utan vikt.
  return !harSak(r, undefined) && !(r.bars_av === lista.mittId && status.get(statusnyckel(r.id, lista.mittId))?.packad)
}

/** Hur saken passar på en öppen rad, eller null. Det räcker aldrig att båda ligger i samma kategori, som Kök. */
function passningFor(sak: Forradssak, rad: PackradRad): Passning | null {
  if (likaNamn(sak.namn) === likaNamn(rad.namn)) return 'samma-namn'
  const [a, b] = [sak.underkategori, rad.underkategori]
  if (!a || !b || !sammaSort(a, b)) return null
  if (BLANDADE_SORTER.includes(a)) return delarOrd(sak.namn, rad.namn) ? 'kanske' : null
  if (sak.kategori === 'klader') {
    const [mitt, radens] = [plagg(sak.namn, sak.produkter?.egenskaper ?? sak.egenskaper), plagg(rad.namn)]
    // En regnjacka hamnar aldrig på raden Regnbyxor, och vet appen inte vilket plagg det är får man svara själv.
    if (radens !== null && mitt !== radens) return mitt === null ? 'kanske' : null
  }
  // På en rad alla har var sin av står radens namn kvar. Annars byts det, så ett eget namn som "Farfars kök" byts inte utan svar.
  return rad.alla || (behovsnamnen().has(likaNamn(rad.namn)) && !arGasforslag(rad)) ? 'samma-sort' : 'kanske'
}

const SAKERHET: Record<Passning, number> = { vald: 0, 'samma-namn': 1, 'samma-sort': 2, kanske: 3 }

/** Raderna där min sak redan ligger: kopplingen säger det säkert. Äldre rader saknar den, och då räcker samma sak hos mig eller ingen. */
function raderMedSaken(sak: Forradssak, lista: Turlista, rader: readonly PackradRad[], status: ReadonlyMap<string, PackstatusRad>): PackradRad[] {
  const kopplade = rader.filter((r) => lista.kopplingar.get(r.id) === sak.id)
  if (kopplade.length > 0) return kopplade
  return rader.filter((r) => {
    // Kommer raden från en annan av mina saker är det inte den här, även om namnen är lika.
    if (lista.kopplingar.has(r.id)) return false
    const min = status.get(statusnyckel(r.id, lista.mittId))
    if (r.alla) return !!min?.namn && iPacklistan([sak], [], [min]).size > 0
    return harSak(r, undefined) && (r.bars_av === null || r.bars_av === lista.mittId) && iPacklistan([sak], [r]).size > 0
  })
}

/** Vad som kan hända med varje sak i turens packlista. */
export function sakforslag(saker: readonly Forradssak[], lista: Turlista, { antal, radId }: Forhandsval = {}): Sakforslag[] {
  const status = new Map(lista.status.map((s) => [statusnyckel(s.packrad_id, s.deltagare_id), s]))
  const rader = [...lista.rader].sort((a, b) => a.sortering - b.sortering || a.namn.localeCompare(b.namn, 'sv') || a.id.localeCompare(b.id))
  const oppna = rader.filter((r) => arOppen(r, lista, status))
  return saker.map((sak) => {
    const mina = raderMedSaken(sak, lista, rader, status)
    const finns = mina[0] ?? null
    const passar = oppna
      .flatMap((rad): Traff[] => {
        const passning = rad.id === radId ? 'vald' : passningFor(sak, rad)
        return passning ? [{ rad, passning }] : []
      })
      .sort((a, b) => SAKERHET[a.passning] - SAKERHET[b.passning])
    const hosAndra = rader.find((r) => !r.alla && !mina.includes(r) && r.bars_av !== null && r.bars_av !== lista.mittId && harSak(r, undefined) && iPacklistan([sak], [r]).size > 0)
    return { sak, finns, antalMed: mina.reduce((n, r) => n + r.antal, 0), passar, hosAndra: hosAndra ?? null, valtAntal: antal?.get(sak.id) ?? null }
  })
}

// ─── Valen ────────────────────────────────────────────────────────────────────

const rimligt = (antal: number) => Math.min(MAX_PACKANTAL, Math.max(1, Math.round(antal)))

/** Radens antal, vem som bär den och om den är gemensam när saken får ett nytt mål. Man kan ändra allt efteråt. */
export function valFor({ sak, finns, antalMed, passar, valtAntal }: Sakforslag, mal: Mal | null, lista: Turlista): Val {
  const rad = mal?.typ === 'finns' ? finns : mal?.typ === 'fyll' ? (passar.find((t) => t.rad.id === mal.radId)?.rad ?? null) : null
  if (mal?.typ === 'finns' && rad) return { mal, antal: rimligt(rad.antal), vem: rad.alla ? ALLA : (rad.bars_av ?? INGEN), gemensam: rad.gemensam }
  // Har man valt ett antal gäller det. Annars kan gruppens rad be om färre än jag har, till exempel två par strumpor, och
  // ligger några redan med tar en ny rad resten.
  const antal = rimligt(valtAntal !== null ? valtAntal : rad && rad.antal > 1 ? Math.min(rad.antal, sak.antal) : finns && !rad ? sak.antal - antalMed : sak.antal)
  if (rad?.alla) return { mal, antal: rimligt(rad.antal), vem: ALLA, gemensam: false }
  const ensam = lista.deltagare.length <= 1
  return { mal, antal, vem: lista.mittId, gemensam: rad ? rad.gemensam : !ensam && sak.underkategori !== null && deladeSorter().has(sak.underkategori) }
}

/** Raderna som en annan av sakerna fyller. */
function tagna(valen: Valen, utom: string): Set<string> {
  return new Set([...valen].flatMap(([id, v]) => (id !== utom && v.mal?.typ === 'fyll' ? [v.mal.radId] : [])))
}

/** De öppna raderna som går att välja för en sak nu. Två saker fyller aldrig samma rad. */
export function ledigaRader(f: Sakforslag, valen: Valen): Traff[] {
  const upptagna = tagna(valen, f.sak.id)
  return f.passar.filter((t) => !upptagna.has(t.rad.id))
}

/** Målet som är givet utan att fråga, 'valj' när man måste svara själv. */
function givetMal(traffar: readonly Traff[]): Mal | 'valj' {
  if (traffar.length === 0) return { typ: 'ny' }
  const basta = traffar.filter((t) => t.passning === traffar[0].passning)
  // Två rader med samma namn går inte att skilja åt, så då är den första lika bra.
  const lika = basta.every((t) => likaNamn(t.rad.namn) === likaNamn(basta[0].rad.namn) && t.rad.alla === basta[0].rad.alla)
  return basta[0].passning !== 'kanske' && lika ? { typ: 'fyll', radId: basta[0].rad.id } : 'valj'
}

/**
 * Valen man börjar med. Det som redan är med står kvar. En rad som bara kan vara en viss saks tas först, så att frågan om
 * vilken rad det ska bli bara ställs när det verkligen går att välja.
 */
export function forstaValen(forslag: readonly Sakforslag[], lista: Turlista): Valen {
  const valen = new Map<string, Val>()
  for (const f of forslag) if (f.finns) valen.set(f.sak.id, valFor(f, { typ: 'finns', radId: f.finns.id }, lista))
  let kvar = forslag.filter((f) => !f.finns)
  for (const bara of ['samma-namn', null] as const) {
    for (let nagotHande = true; nagotHande; ) {
      nagotHande = false
      for (const f of kvar) {
        const lediga = ledigaRader(f, valen)
        const mal = givetMal(lediga)
        if (mal === 'valj' || mal.typ !== 'fyll' || (bara && lediga[0].passning !== bara)) continue
        valen.set(f.sak.id, valFor(f, mal, lista))
        nagotHande = true
      }
      kvar = kvar.filter((f) => !valen.has(f.sak.id))
    }
  }
  for (const f of kvar) {
    const mal = givetMal(ledigaRader(f, valen))
    valen.set(f.sak.id, valFor(f, mal === 'valj' ? null : mal, lista))
  }
  return new Map(forslag.map((f) => [f.sak.id, valen.get(f.sak.id)!]))
}

/** Ett nytt mål för en sak. Antalet och bäraren man har valt följer med när de går att använda. */
export function medMal(valen: Valen, f: Sakforslag, mal: Mal, lista: Turlista): Valen {
  return new Map(valen).set(f.sak.id, valFor(f, mal, lista))
}

/**
 * Ändrar antalet, vem som bär eller om saken är gemensam. Bär någon annan min sak är det för gruppens skull tills man säger
 * något annat, och något som ingen bär är alltid gemensamt, annars syns det inte för någon.
 */
export function medVal(valen: Valen, f: Sakforslag, andring: Partial<Omit<Val, 'mal'>>, lista: Turlista): Valen {
  const fore = valen.get(f.sak.id)
  if (!fore) return valen
  const v = { ...fore, ...andring, antal: rimligt(andring.antal ?? fore.antal) }
  if (andring.vem !== undefined) {
    const start = valFor(f, fore.mal, lista)
    v.gemensam = v.vem === ALLA ? false : v.vem === start.vem || v.vem === lista.mittId ? start.gemensam : true
  }
  if (v.vem === INGEN) v.gemensam = true
  return new Map(valen).set(f.sak.id, v)
}

// ─── Det som sparas ───────────────────────────────────────────────────────────

/** Det en öppen rad får av saken. */
type Fyllning = Pick<PackradRad, 'namn' | 'underkategori' | 'produkt_id' | 'vikt_g' | 'antal' | 'typ' | 'bars_av' | 'gemensam'> & { storlek: string | null }
export type Bararandring = Partial<Pick<PackradRad, 'antal' | 'bars_av' | 'gemensam'>>

/** En rad som ändras, med raden som den var. Har någon annan ändrat den sedan dess ändras den inte. */
export type Andring = { fore: PackradRad } & ({ typ: 'fyll'; sakId: string; till: Fyllning } | { typ: 'andra'; till: Bararandring })

export interface Sparplan {
  andringar: Andring[]
  /** Min sak på raderna alla har var sin av, med kopplingen till min sak. */
  modeller: { modell: Modell; sakId: string; radnamn: string }[]
  nya: NyaRader
}

/** Har valet något att spara? Det som redan är med och inte har ändrats behöver inget. */
export function harAndring(f: Sakforslag, v: Val): boolean {
  if (!v.mal) return false
  if (v.mal.typ !== 'finns') return true
  return f.finns !== null && Object.keys(bararandring(f.finns, v)).length > 0
}

function bararandring(rad: PackradRad, v: Val): Bararandring {
  if (rad.alla) return {}
  const ut: Bararandring = {}
  const bars = v.vem === INGEN ? null : v.vem
  if (v.antal !== rimligt(rad.antal)) ut.antal = v.antal
  if (bars !== rad.bars_av) ut.bars_av = bars
  if (v.gemensam !== rad.gemensam) ut.gemensam = v.gemensam
  return ut
}

/**
 * Det som ska sparas. nyaId ger den nya radens id för en sak. Samma id varje gång gör att en bekräftelse som skickas två
 * gånger inte ger två rader.
 */
export function attSpara(forslag: readonly Sakforslag[], valen: Valen, lista: Turlista, nyaId: (sakId: string) => string): Sparplan {
  const plan: Sparplan = { andringar: [], modeller: [], nya: { rader: [], modeller: [], kopplingar: [] } }
  const varSin: Forradssak[] = []
  const laggTill = (saker: readonly Forradssak[], bars: Bars) => {
    const ider = saker.map((s) => nyaId(s.id))
    const nya = nyaRader(saker, lista.turId, bars, lista.mittId, () => ider.shift()!)
    plan.nya.rader.push(...nya.rader)
    plan.nya.modeller.push(...nya.modeller)
    plan.nya.kopplingar.push(...nya.kopplingar)
  }
  for (const f of forslag) {
    const v = valen.get(f.sak.id)
    if (!v?.mal || !harAndring(f, v)) continue
    const { sak } = f
    if (v.mal.typ === 'ny') {
      const med = { ...sak, antal: v.antal }
      if (v.vem === ALLA) varSin.push(med)
      else laggTill([med], v.vem === INGEN ? { som: 'gemensam', id: null } : { som: v.gemensam ? 'gemensam' : 'jag', id: v.vem })
      continue
    }
    if (v.mal.typ === 'finns') {
      plan.andringar.push({ typ: 'andra', fore: f.finns!, till: bararandring(f.finns!, v) })
      continue
    }
    const radId = v.mal.radId
    const rad = f.passar.find((t) => t.rad.id === radId)?.rad
    if (!rad) continue
    if (rad.alla) {
      const packad = lista.status.find((s) => s.packrad_id === rad.id && s.deltagare_id === lista.mittId)?.packad ?? false
      plan.modeller.push({ sakId: sak.id, radnamn: rad.namn, modell: { packrad_id: rad.id, deltagare_id: lista.mittId, tur_id: lista.turId, packad, namn: sak.namn, vikt_g: sak.vikt_g, produkt_id: sak.produkt_id } })
      continue
    }
    plan.andringar.push({
      typ: 'fyll',
      sakId: sak.id,
      fore: rad,
      till: {
        namn: sak.namn,
        // Raden stannar i sin kategori, så en sak ur en annan kategori lämnar inte sin sort.
        underkategori: sak.kategori === rad.kategori ? sak.underkategori : rad.underkategori,
        produkt_id: sak.produkt_id,
        vikt_g: sak.vikt_g,
        antal: v.antal,
        typ: sak.typ,
        storlek: sak.storlek?.trim() || null,
        bars_av: v.vem === INGEN ? null : v.vem,
        gemensam: v.vem === INGEN || v.gemensam,
      },
    })
  }
  if (varSin.length > 0) laggTill(varSin, { som: 'alla' })
  return plan
}

/** Mina kopplingar för det som fyllde en rad. De nya raderna har sina i nya. */
export function kopplingarFor(plan: Pick<Sparplan, 'andringar' | 'modeller'>, turId: string): Koppling[] {
  return [
    ...plan.andringar.flatMap((a) => (a.typ === 'fyll' ? [{ packrad_id: a.fore.id, tur_id: turId, sak_id: a.sakId }] : [])),
    ...plan.modeller.map((m) => ({ packrad_id: m.modell.packrad_id, tur_id: turId, sak_id: m.sakId })),
  ]
}

/** Turens rader och mina modeller efter att planen har sparats. Samma plan två gånger ger samma lista. */
export function efterSparning(lista: Pick<Turlista, 'rader' | 'status'>, plan: Sparplan): { rader: PackradRad[]; status: PackstatusRad[] } {
  const andrade = new Map(plan.andringar.map((a) => [a.fore.id, a.till]))
  const finns = new Set(lista.rader.map((r) => r.id))
  const modeller = [...plan.modeller.map((m) => m.modell), ...plan.nya.modeller]
  const nyckel = (s: { packrad_id: string; deltagare_id: string }) => statusnyckel(s.packrad_id, s.deltagare_id)
  const bytta = new Set(modeller.map(nyckel))
  return {
    rader: [
      ...lista.rader.map((r) => ({ ...r, ...andrade.get(r.id) })),
      ...plan.nya.rader.filter((r) => !finns.has(r.id)).map((r): PackradRad => ({ med: true, dubblett_ok: false, sortering: 0, ...r })),
    ],
    status: [...lista.status.filter((s) => !bytta.has(nyckel(s))), ...modeller],
  }
}

// ─── Texter ───────────────────────────────────────────────────────────────────

/** Vad var och en bär av de valda sakerna efteråt: "Av det här bär du 178 g och Kompis 120 g." Tom när ingen bär något. */
export function vemBarText(forslag: readonly Sakforslag[], valen: Valen, lista: Turlista): string {
  const plan = attSpara(forslag, valen, lista, (sakId) => `ny:${sakId}`)
  const efter = efterSparning(lista, plan)
  const berorda = new Set(
    forslag.flatMap((f) => {
      const mal = valen.get(f.sak.id)?.mal
      return !mal ? [] : mal.typ === 'ny' ? [`ny:${f.sak.id}`] : [mal.radId]
    }),
  )
  const rader = viktrader(
    efter.rader.filter((r) => berorda.has(r.id)),
    efter.status,
  )
  const vikter = packvikter(rader, lista.deltagare.map((d) => ({ id: d.id, typ: d.typ, matandel: null })))
  const delar = [...lista.deltagare]
    .sort((a, b) => Number(b.id === lista.mittId) - Number(a.id === lista.mittId))
    .flatMap((d) => {
      // Det de andra har på rader alla har var sin av är inte mitt att visa här.
      const v = vikter.get(d.id)!
      const gram = v.bas + v.forbrukas
      const egna = efter.rader.some((r) => berorda.has(r.id) && !r.alla && r.bars_av === d.id)
      if ((d.id !== lista.mittId && !egna) || (gram === 0 && v.saknas === 0)) return []
      const vikt = gram === 0 ? 'något utan vikt' : `${v.saknas > 0 ? 'minst ' : ''}${formateraVikt(gram)}`
      return [`${d.id === lista.mittId ? 'du' : d.namn} ${vikt}`]
    })
  return delar.length === 0 ? '' : `Av det här bär ${uppraknade(delar)}.`
}

/** Det som hände: "Optimus Vega fyllde Brännare. 2 × Trangia-kastrull lades till." */
export function kvittotext(plan: Sparplan): string {
  const delar: string[] = []
  const antal = (r: { antal: number; namn: string }) => (r.antal > 1 ? `${r.antal} × ${r.namn}` : r.namn)
  const namnPaRad = new Map(plan.nya.modeller.map((m) => [m.packrad_id, m.namn]))
  const fyllda = plan.andringar.filter((a) => a.typ === 'fyll').length + plan.modeller.length
  if (fyllda === 1) {
    const a = plan.andringar.find((x) => x.typ === 'fyll')
    delar.push(a?.typ === 'fyll' ? `${antal(a.till)} fyllde ${a.fore.namn}.` : `${plan.modeller[0].modell.namn} fyllde ${plan.modeller[0].radnamn}.`)
  } else if (fyllda > 1) delar.push(`${fyllda} saker fyllde öppna rader.`)
  const nya = plan.nya.rader
  if (nya.length === 1) delar.push(`${antal({ ...nya[0], namn: namnPaRad.get(nya[0].id) ?? nya[0].namn })} lades till.`)
  else if (nya.length > 1) delar.push(`${nya.length} saker lades till.`)
  const andrade = plan.andringar.length - plan.andringar.filter((a) => a.typ === 'fyll').length
  if (andrade > 0) delar.push(andrade === 1 ? `${plan.andringar.find((a) => a.typ === 'andra')!.fore.namn} ändrades.` : `${andrade} saker som redan var med ändrades.`)
  return delar.join(' ')
}
