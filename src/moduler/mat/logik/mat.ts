// Matplanen: dagar, energi och vikt per portion och dag, och inköpslistan. Rena funktioner utan databas.
//
// Varje person äter en portion av varje rad hen äter (maltid_atare, inga rader betyder alla). Hundar äter egen mat,
// som räknas i vikt.ts (hundmat_per_dag_g).
import { allergenetikett, filterText, type Kostfilter } from './kost'
import { formateraVikt } from '@/lib/viktformat'
import { arEnhet, type Enhet } from './handla'
import type { Ingrediens, Katalogmaltid, Maltid, Maltidsrad, Matatare, Matprodukt, Ratt, Turmatrad, Vara } from '@/lib/typer'
import { uppraknade } from '@/lib/texter'
import { allaOrdFinns } from '@/lib/sok'

export const MALTIDER: readonly { nyckel: Maltid; etikett: string }[] = [
  { nyckel: 'frukost', etikett: 'Frukost' },
  { nyckel: 'lunch', etikett: 'Lunch' },
  { nyckel: 'middag', etikett: 'Middag' },
  { nyckel: 'mellanmal', etikett: 'Mellanmål' },
]

/** Måltiderna som räknas som saknade när de är tomma. Mellanmål är frivilliga. */
export const HUVUDMALTIDER: readonly Maltid[] = ['frukost', 'lunch', 'middag']

export interface Matdag {
  /** Dagens nyckel i appen (se dagnyckel): 3 för Dag 3 och -1 för Reservdag 1. */
  dag: number
  reserv: boolean
  /** "Dag 3" eller "Reservdag 1". */
  namn: string
}

/**
 * Dagens nyckel i appen. I databasen är maltider.dag numret inom sin sort och maltider.reservdag säger vilken sort,
 * så att en måltid stannar på sin dag när turens dagar ändras. I appen blir Dag 3 nyckeln 3 och Reservdag 1 nyckeln -1.
 */
export function dagnyckel(dag: number, reservdag: boolean): number {
  return reservdag ? -dag : dag
}

/** Nyckeln som den sparas i maltider: dag och reservdag. */
export function dagIDatabasen(nyckel: number): { dag: number; reservdag: boolean } {
  return { dag: Math.abs(nyckel), reservdag: nyckel < 0 }
}

/** En rad ur maltider som databasen ger den. Hela turen har maltid 'turen' och ingen dag. */
type Databasrad = { dag: number | null; reservdag: boolean; maltid: string }

/**
 * Raderna ur maltider som hör till en dag, med appens nyckel i dag. Hela turen hör inte till någon dag och kommer inte
 * med, så att den aldrig räknas som en måltid eller som mat utanför turens dagar. Alla som läser maltider går igenom den.
 */
export function paDagar<T extends Databasrad>(rader: readonly T[]): (Omit<T, 'dag' | 'reservdag' | 'maltid'> & { dag: number; maltid: Maltid })[] {
  return rader.flatMap((rad) => {
    if (rad.dag === null || rad.maltid === 'turen') return []
    const { dag, reservdag, maltid, ...rest } = rad
    return [{ ...rest, dag: dagnyckel(dag, reservdag), maltid: maltid as Maltid }]
  })
}

/** Raderna ur maltider som hör till Hela turen. */
export function iHelaTuren<T extends Databasrad>(rader: readonly T[]): Omit<T, 'dag' | 'reservdag' | 'maltid'>[] {
  return rader.flatMap((rad) => {
    if (rad.maltid !== 'turen') return []
    const { dag: _d, reservdag: _r, maltid: _m, ...rest } = rad
    return [rest]
  })
}

/** Måltiderna med en rätt per tur, för Mina matplaner: bara dag och måltid, och inget ur Hela turen. */
export function maltiderPerTur(rader: readonly (Databasrad & { tur_id: string })[]): Map<string, { dag: number; maltid: Maltid }[]> {
  const perTur = new Map<string, { dag: number; maltid: Maltid }[]>()
  for (const r of paDagar(rader)) perTur.set(r.tur_id, [...(perTur.get(r.tur_id) ?? []), { dag: r.dag, maltid: r.maltid }])
  return perTur
}

function matdag(nyckel: number): Matdag {
  return nyckel < 0 ? { dag: nyckel, reserv: true, namn: `Reservdag ${-nyckel}` } : { dag: nyckel, reserv: false, namn: `Dag ${nyckel}` }
}

/** Turens dagar: vandringsdagarna och sedan reservdagarna. Tom lista tills antalet dagar är angivet. */
export function matdagar(dagar: number | null, reservdagar: number): Matdag[] {
  if (!dagar || dagar < 1) return []
  const ut: Matdag[] = []
  for (let d = 1; d <= dagar; d++) ut.push(matdag(d))
  for (let r = 1; r <= Math.max(0, reservdagar); r++) ut.push(matdag(-r))
  return ut
}

/**
 * Dagarna med måltider som inte längre finns i turen, för att vandringsdagarna eller reservdagarna har blivit färre:
 * vandringsdagarna först och sedan reservdagarna, var för sig i ordning. Måltiderna där räknas inte i planen.
 */
export function dagarUtanforTuren(dagar: readonly Matdag[], maltider: readonly Pick<Maltidsrad, 'dag'>[]): Matdag[] {
  const finns = new Set(dagar.map((d) => d.dag))
  const utanfor = [...new Set(maltider.map((m) => m.dag).filter((d) => !finns.has(d)))]
  return utanfor.sort((a, b) => (a < 0 === b < 0 ? Math.abs(a) - Math.abs(b) : a < 0 ? 1 : -1)).map(matdag)
}

/** Hur många måltider som hamnar utanför turen med de nya dagarna, för en varning innan turen sparas. */
export function maltiderUtanforTuren(dagar: number | null, reservdagar: number, maltider: readonly Pick<Maltidsrad, 'dag'>[]): number {
  const finns = new Set(matdagar(dagar, reservdagar).map((d) => d.dag))
  return maltider.filter((m) => !finns.has(m.dag)).length
}

/** Energi som den visas: "1 250 kcal". */
export function formateraKcal(kcal: number): string {
  return `${Math.round(kcal).toLocaleString('sv-SE')} kcal`
}

/** En portion i listorna: "423 kcal per portion, 120 g", eller att energin saknas i stället för 0 kcal. */
export function portionText(n: Pick<Naring, 'kcal' | 'gram'>): string {
  if (n.kcal > 0) return `${formateraKcal(n.kcal)} per portion, ${formateraVikt(n.gram)}`
  return n.gram > 0 ? `Energi saknas, ${formateraVikt(n.gram)}` : 'Energi och vikt saknas'
}

/** Kcal per 100 g, avrundat till heltal. null när vikten saknas. */
export function kcalPer100g(kcal: number, gram: number): number | null {
  if (!(gram > 0)) return null
  return Math.round((kcal * 100) / gram)
}

/** Energi, protein och vikt. ofullstandig när en ingrediens saknar kcal eller protein, så att summan är för låg. */
export interface Naring {
  kcal: number
  proteinG: number
  gram: number
  ofullstandig: boolean
}

const NOLL: Naring = { kcal: 0, proteinG: 0, gram: 0, ofullstandig: false }

function plus(a: Naring, b: Naring, ganger = 1): Naring {
  return {
    kcal: a.kcal + b.kcal * ganger,
    proteinG: a.proteinG + b.proteinG * ganger,
    gram: a.gram + b.gram * ganger,
    ofullstandig: a.ofullstandig || b.ofullstandig,
  }
}

export type Pase = Pick<Matprodukt, 'id' | 'vikt_torr_g' | 'portioner' | 'kcal' | 'protein_g'> & Partial<Pick<Matprodukt, 'marke' | 'namn' | 'svenskt_namn'>>

/** En portion ur en påse. */
export function pasePerPortion(p: Pase): Naring {
  const portioner = Math.max(1, p.portioner)
  return {
    kcal: p.kcal / portioner,
    proteinG: (p.protein_g ?? 0) / portioner,
    gram: p.vikt_torr_g / portioner,
    ofullstandig: p.protein_g === null,
  }
}

/** Allt som behövs för att räkna på en matplan. */
export interface Matdata {
  ratter: readonly Ratt[]
  ingredienser: readonly Ingrediens[]
  varor: readonly Vara[]
  /** Påsarna som rätterna pekar på, med id som nyckel. */
  pasar: ReadonlyMap<string, Pase>
  maltider: readonly Maltidsrad[]
  /** Vem som äter raderna. Saknas eller tom: alla äter allt. */
  atare?: readonly Matatare[]
  /** Hela turen: det som inte hör till en måltid. Räknas i inköpslistan och vikten, men inte på någon dag. */
  turmat?: readonly Turmatrad[]
}

/** En portion av en rätt: påsens värden, eller summan av ingredienserna. */
export function rattPerPortion(ratt: Ratt, data: Matdata): Naring {
  if (ratt.matprodukt_id) {
    const pase = data.pasar.get(ratt.matprodukt_id)
    return pase ? pasePerPortion(pase) : { ...NOLL, ofullstandig: true }
  }
  const varor = new Map(data.varor.map((v) => [v.id, v]))
  let summa = NOLL
  for (const ing of data.ingredienser) {
    if (ing.ratt_id !== ratt.id) continue
    const vara = varor.get(ing.vara_id)
    // Utan vikt går energin inte att räkna, och summan blir ofullständig.
    const g = ing.gram_per_portion ?? 0
    summa = plus(summa, {
      kcal: ((vara?.kcal_per_100g ?? 0) * g) / 100,
      proteinG: ((vara?.protein_per_100g ?? 0) * g) / 100,
      gram: g,
      ofullstandig: ing.gram_per_portion === null || vara?.kcal_per_100g == null || vara?.protein_per_100g == null,
    })
  }
  return summa
}

/**
 * Måltiden äts någon annanstans, till exempel frukosten hemma innan man åker eller middagen på en stuga med servering.
 * Den sparas som en egen rätt med ett av namnen och utan ingredienser, så att måltiden inte längre är tom men inget
 * köps, bärs eller räknas.
 */
export const ATS_ANNANSTANS = ['Äter hemma', 'Äter ute'] as const

/** Sant för en rätt som betyder att måltiden äts någon annanstans. */
export function atsAnnanstans(ratt: Pick<Ratt, 'namn' | 'matprodukt_id'> | undefined): boolean {
  return !!ratt && !ratt.matprodukt_id && ATS_ANNANSTANS.some((n) => n.toLowerCase() === ratt.namn.trim().toLowerCase())
}

/** Måltiderna som ligger inom turens dagar. Rader på dagar som har tagits bort räknas inte. */
function inomTuren(data: Matdata, dagar: readonly Matdag[]): Maltidsrad[] {
  const finns = new Set(dagar.map((d) => d.dag))
  return data.maltider.filter((m) => finns.has(m.dag))
}

/** En måltid i planen: dag och måltid. */
export interface Plats {
  dag: Matdag
  maltid: Maltid
}

/**
 * Huvudmåltiderna (frukost, lunch och middag) som saknar en rätt, i ordning: dag för dag, och inom dagen frukost, lunch
 * och middag. Mellanmål är frivilliga och räknas inte, och inte heller reservdagarna. En rad räknas bara på en dag som
 * finns i turen. Samma regel används överallt där saknade måltider visas.
 */
export function saknadeMaltider(dagar: readonly Matdag[], maltider: readonly Pick<Maltidsrad, 'dag' | 'maltid'>[]): Plats[] {
  const har = new Set(maltider.map((m) => `${m.dag}:${m.maltid}`))
  return dagar.filter((d) => !d.reserv).flatMap((dag) => HUVUDMALTIDER.filter((maltid) => !har.has(`${dag.dag}:${maltid}`)).map((maltid) => ({ dag, maltid })))
}

export interface Matstatus {
  /** Huvudmåltider i turen: tre per vandringsdag. Reservdagarna räknas inte. */
  totalt: number
  /** Huvudmåltider som har minst en rätt, eller med vemAter där alla som deltar har mat. */
  planerade: number
  saknas: number
  /** Den första måltiden som saknas, eller null när planen är klar. */
  forsta: Plats | null
}

/**
 * Hur långt matplanen har kommit, för Mina matplaner och turens flik Mat. Med vemAter räknas en måltid som planerad
 * först när alla som deltar har mat i den, som i turens huvud på fliken Mat.
 */
export function matstatus(
  dagar: readonly Matdag[],
  maltider: readonly (Pick<Maltidsrad, 'dag' | 'maltid'> & { id?: string })[],
  vemAter?: { atare: readonly Matatare[]; personer: readonly string[] },
): Matstatus {
  const tomma = saknadeMaltider(dagar, maltider)
  const saknas = vemAter
    ? dagar
        .filter((d) => !d.reserv)
        .flatMap((dag) => HUVUDMALTIDER.map((maltid) => ({ dag, maltid })))
        .filter(({ dag, maltid }) => {
          const har = new Set(maltider.filter((m) => m.dag === dag.dag && m.maltid === maltid).flatMap((m) => atareFor(m.id ?? '', vemAter.atare, vemAter.personer)))
          return vemAter.personer.some((p) => !har.has(p)) || tomma.some((t) => t.dag.dag === dag.dag && t.maltid === maltid)
        })
    : tomma
  const totalt = dagar.filter((d) => !d.reserv).length * HUVUDMALTIDER.length
  return { totalt, planerade: totalt - saknas.length, saknas: saknas.length, forsta: saknas[0] ?? null }
}

/** Adressen till en måltid på turens flik Mat, till exempel /tur/abc/mat?dag=2&maltid=lunch. */
export function maltidsAdress(turId: string, dag: number, maltid: Maltid): string {
  return `/tur/${turId}/mat?dag=${dag}&maltid=${maltid}`
}

/** Adressen till inköpslistan på turens flik Mat. Utskriften ligger på /tur/abc/mat/inkopslista. */
export function inkopsadress(turId: string): string {
  return `/tur/${turId}/mat?del=inkop`
}

/** Id:t på en måltidsruta på fliken Mat, så att sidan kan skrolla och flytta fokus dit. */
export function maltidsrutaId(dag: number, maltid: Maltid): string {
  return `maltid-${dag}-${maltid}`
}

/**
 * Vad en tur visar om matplanen. En avslutad tur visar bara att planen är klar, aldrig hur många måltider som saknas
 * eller att vandringsdagar saknas, eftersom det inte går att göra något åt längre.
 */
export function matplanstext(status: Matstatus, avslutad: boolean): 'klar' | 'saknas' | 'inga-dagar' | null {
  if (status.totalt === 0) return avslutad ? null : 'inga-dagar'
  if (status.saknas === 0) return 'klar'
  return avslutad ? null : 'saknas'
}

/** "1 måltid saknas" eller "12 måltider saknas". */
export function saknasText(antal: number): string {
  return `${antal} ${antal === 1 ? 'måltid' : 'måltider'} saknas`
}

/** Måltidens namn med liten bokstav, till exempel "lunch". */
export function maltidsord(maltid: Maltid): string {
  return MALTIDER.find((m) => m.nyckel === maltid)!.etikett.toLowerCase()
}

const BESTAMD: Record<Maltid, string> = { frukost: 'frukosten', lunch: 'lunchen', middag: 'middagen', mellanmal: 'mellanmålet' }

/** Var man börjar: "Börja med frukosten fredag 4 december.", eller "dag 2" och "reservdag 1" när datumet saknas. */
export function borjaMed(plats: Plats, datum: string | null): string {
  const nar = !plats.dag.reserv && datum ? datum : plats.dag.namn.toLowerCase()
  return `Börja med ${BESTAMD[plats.maltid]} ${nar}.`
}

export interface Dagssumma {
  dag: Matdag
  /** Varje persons energi, protein och vikt den dagen: en portion av varje rad personen äter. */
  perPerson: Map<string, Naring>
  /** Snittet för personerna. */
  naring: Naring
  /** Huvudmåltider utan någon rätt. */
  saknas: Maltid[]
  /** Någon huvudmåltid äts bara någon annanstans, så att energin inte är hela dagens. */
  annanstans: boolean
}

/** Nyckeln när turen saknar personer: då räknas dagen som för en person som äter allt. */
const ALLA = ''

/**
 * Energi, protein och vikt per person för varje dag, efter vem som äter raderna (maltid_atare), och vilka
 * huvudmåltider som saknas. En rad utan ätare äts av alla.
 */
export function dagssummor(data: Matdata, dagar: readonly Matdag[], personer: readonly string[]): Dagssumma[] {
  const folk = personer.length > 0 ? personer : [ALLA]
  const ratter = new Map(data.ratter.map((r) => [r.id, r]))
  const perPortion = new Map(data.ratter.map((r) => [r.id, rattPerPortion(r, data)]))
  const har = new Set(data.maltider.filter((m) => ratter.has(m.ratt_id)).map((m) => `${m.dag}:${m.maltid}`))
  return dagar.map((dag) => {
    const perPerson = new Map(folk.map((p) => [p, NOLL]))
    for (const m of data.maltider) {
      if (m.dag !== dag.dag || !ratter.has(m.ratt_id)) continue
      for (const p of atareFor(m.id, data.atare, folk)) {
        const forut = perPerson.get(p)
        if (forut) perPerson.set(p, plus(forut, perPortion.get(m.ratt_id)!))
      }
    }
    const annanstans = HUVUDMALTIDER.some((maltid) => {
      const rader = data.maltider.filter((m) => m.dag === dag.dag && m.maltid === maltid && ratter.has(m.ratt_id))
      return rader.length > 0 && rader.every((m) => atsAnnanstans(ratter.get(m.ratt_id)))
    })
    return { dag, perPerson, naring: snitt([...perPerson.values()]), saknas: HUVUDMALTIDER.filter((maltid) => !har.has(`${dag.dag}:${maltid}`)), annanstans }
  })
}

function snitt(lista: readonly Naring[]): Naring {
  if (lista.length === 0) return NOLL
  const summa = lista.reduce((s, n) => plus(s, n), NOLL)
  return { kcal: summa.kcal / lista.length, proteinG: summa.proteinG / lista.length, gram: summa.gram / lista.length, ofullstandig: summa.ofullstandig }
}

/**
 * Ett värde, eller ett spann när det lägsta och högsta skiljer sig som de visas: "700 kcal", "423–700 kcal" eller
 * "640 g–1,2 kg". Enheten skrivs en gång när båda har samma.
 */
function spann(varden: readonly number[], text: (n: number) => string): string {
  const min = text(Math.min(...varden))
  const max = text(Math.max(...varden))
  if (min === max) return max
  const enhet = (t: string) => t.slice(t.lastIndexOf(' '))
  return enhet(min) === enhet(max) ? `${min.slice(0, min.lastIndexOf(' '))}–${max}` : `${min}–${max}`
}

/**
 * Dagens rad under rubriken: "1 250 kcal och 1,1 kg per person", eller ett spann när personerna äter olika mycket:
 * "423–700 kcal och 120–150 g per person". null en dag utan mat.
 */
export function dagensText(summa: Pick<Dagssumma, 'perPerson'>): string | null {
  const varden = [...summa.perPerson.values()]
  if (!varden.some((n) => n.gram > 0)) return null
  // Saknar en rätt energi eller vikt är summan för låg. Då står det "minst", så att den inte läses som hela dagen.
  const minst = varden.some((n) => n.ofullstandig) ? 'minst ' : ''
  return `${minst}${spann(
    varden.map((n) => n.kcal),
    formateraKcal,
  )} och ${spann(
    varden.map((n) => n.gram),
    formateraVikt,
  )} per person`
}

/** Hela påsar för en rätt som äts ett antal gånger av ett antal personer. */
export function antalPasar(ganger: number, personer: number, portioner: number): number {
  return Math.ceil((ganger * personer) / Math.max(1, portioner))
}

/**
 * Varningen innan en deltagare tas bort ur turen: på rader där personen är den enda som äter betyder inga ätare
 * efteråt att alla äter. Namnet skrivs ut i stället för ett pronomen. null när personen inte är ensam ätare någonstans.
 */
export function ensamAtareText(atare: readonly Matatare[], deltagareId: string, namn: string): string | null {
  const perRad = new Map<string, string[]>()
  for (const a of atare) perRad.set(a.maltid_id, [...(perRad.get(a.maltid_id) ?? []), a.deltagare_id])
  const antal = [...perRad.values()].filter((d) => d.length === 1 && d[0] === deltagareId).length
  if (antal === 0) return null
  return `${namn} är den enda som äter ${antal} ${antal === 1 ? 'rätt' : 'rätter'}. Tas ${namn} bort äter alla ${antal === 1 ? 'den' : 'dem'}.`
}

/** De som äter en rad i matplanen: raderna i maltid_atare, eller alla personer när det inte finns några. */
export function atareFor(maltidId: string, atare: readonly Matatare[] | undefined, personer: readonly string[]): string[] {
  const egna = (atare ?? []).filter((a) => a.maltid_id === maltidId).map((a) => a.deltagare_id)
  return egna.length > 0 ? egna : [...personer]
}

/** Valet Alla delar under Vem bär: var och en som äter raden bär sin egen del. Inget deltagar-id. */
export const ALLA_DELAR = 'alla-delar'

/** Vem som bär en rad, som ett val: en deltagare, ALLA_DELAR, eller null när ingen bär. */
export function bararval(rad: { bars_av?: string | null; alla_delar?: boolean }): string | null {
  return rad.alla_delar ? ALLA_DELAR : (rad.bars_av ?? null)
}

/**
 * Bärarna i text, för skärmläsare och hovring: "Adde bär", "var och en bär sin del" eller "Adde bär, var och en bär sin
 * del". null när ingen bär.
 */
export function bararText(barare: readonly string[], namnFor: (id: string) => string): string | null {
  const personer = barare.filter((b) => b !== ALLA_DELAR)
  const delar = [...(personer.length > 0 ? [`${uppraknade(personer.map(namnFor))} bär`] : []), ...(barare.includes(ALLA_DELAR) ? ['var och en bär sin del'] : [])]
  return delar.length > 0 ? delar.join(', ') : null
}

/** Ett val under Vem bär som kolumnerna i maltider. */
export function barkolumner(val: string | null): { bars_av: string | null; alla_delar: boolean } {
  return val === ALLA_DELAR ? { bars_av: null, alla_delar: true } : { bars_av: val, alla_delar: false }
}

/**
 * Vem som bär en rad och på hur många den delas: hela raden av bäraren (null när ingen bär, delas på 1), eller med
 * Alla delar varje ätare lika stor del (delas på antalet ätare). I en måltid är det ens portion och i Snacks och basvaror
 * ens egen mängd per person och dag.
 */
export function barandelar(rad: { bars_av?: string | null; alla_delar?: boolean }, atare: readonly string[]): { barare: string | null; delasPa: number }[] {
  if (rad.alla_delar && atare.length > 0) return atare.map((barare) => ({ barare, delasPa: atare.length }))
  return [{ barare: rad.bars_av ?? null, delasPa: 1 }]
}

/** En rätt som samma deltagare bär, eller som ingen bär, med måltiderna i ordning. */
export interface Barrad {
  /** Rättens id och bäraren, så att samma rätt med två bärare blir två rader. */
  nyckel: string
  rattId: string
  namn: string
  typ: 'pase' | 'egen'
  barsAv: string | null
  /** Raderna i maltider, i samma ordning som platserna. */
  maltidIds: string[]
  /** Måltiderna. Tom för Hela turen. */
  platser: Plats[]
  /** Raden hör till Hela turen och inte till någon måltid. */
  helaTuren: boolean
  /** Alla delar: barsAv bär bara sin egen del av raderna. */
  del?: boolean
  /** Hela turen för hela gruppen (delas). Den delas aldrig upp, så Alla delar går inte att välja. */
  delas?: boolean
}

/**
 * Vad mängden för en sak i Hela turen gäller: per person och vandringsdag (dag), per person för hela turen (tur, som en
 * påse nötter) eller för hela gruppen (grupp, som kaffe). I databasen delas och per_tur.
 */
export type Turlage = 'dag' | 'tur' | 'grupp'

export function turlage(rad: { delas: boolean; per_tur?: boolean }): Turlage {
  return rad.delas ? 'grupp' : rad.per_tur ? 'tur' : 'dag'
}

/** Läget som kolumnerna i maltider. */
export function turkolumner(lage: Turlage): { delas: boolean; per_tur: boolean } {
  return { delas: lage === 'grupp', per_tur: lage === 'tur' }
}

/**
 * Portionerna för en sak i Hela turen: per person och vandringsdag gånger ätarna och dagarna, per person för hela
 * turen gånger ätarna, eller en enda mängd för hela gruppen. En tur utan vandringsdagar räknas som en dag.
 */
export function turportioner(rad: { delas: boolean; per_tur?: boolean }, atare: number, vandringsdagar: number): number {
  if (atare <= 0) return 0
  const lage = turlage(rad)
  return lage === 'grupp' ? 1 : lage === 'tur' ? atare : atare * Math.max(1, vandringsdagar)
}

/**
 * Vem bär vad: varje rad i matplanen inom turens dagar, ihopslagen per rätt och bärare, också egna rätter
 * utan ingredienser. Ordningen är den ordning rätterna äts första gången. Hela turen kommer sist, för sig. En rad där
 * alla bär sin del blir en rad (del) för varje person som äter den, bland personer.
 */
export function vemBarVad(
  data: Pick<Matdata, 'ratter' | 'ingredienser' | 'maltider' | 'turmat'> & { atare?: readonly Matatare[] },
  dagar: readonly Matdag[],
  personer: readonly string[] = [],
): Barrad[] {
  const ordning = new Map(dagar.map((d, i) => [d.dag, i]))
  const malOrdning = (m: Maltid) => MALTIDER.findIndex((x) => x.nyckel === m)
  const ratter = new Map(data.ratter.map((r) => [r.id, r]))
  const rader = data.maltider
    .filter((m) => ordning.has(m.dag))
    .sort((a, b) => ordning.get(a.dag)! - ordning.get(b.dag)! || malOrdning(a.maltid) - malOrdning(b.maltid))
  const barare = (m: { id: string; bars_av?: string | null; alla_delar?: boolean }) =>
    m.alla_delar ? atareFor(m.id, data.atare, personer).map((p) => ({ barsAv: p, del: true })) : [{ barsAv: m.bars_av ?? null, del: false }]
  const ut = new Map<string, Barrad>()
  for (const m of rader) {
    const ratt = ratter.get(m.ratt_id)
    if (!ratt) continue
    for (const { barsAv, del } of barare(m)) {
      const nyckel = `${ratt.id}:${barsAv ?? ''}${del ? ':del' : ''}`
      const rad = ut.get(nyckel) ?? { nyckel, rattId: ratt.id, namn: ratt.namn, typ: ratt.matprodukt_id ? 'pase' : 'egen', barsAv, maltidIds: [], platser: [], helaTuren: false, del }
      rad.maltidIds.push(m.id)
      rad.platser.push({ dag: dagar[ordning.get(m.dag)!], maltid: m.maltid })
      ut.set(nyckel, rad)
    }
  }
  for (const m of [...(data.turmat ?? [])].sort((a, b) => a.sortering - b.sortering)) {
    const ratt = ratter.get(m.ratt_id)
    if (!ratt) continue
    for (const { barsAv, del } of barare(m)) {
      const nyckel = `turen:${ratt.id}:${barsAv ?? ''}${del ? ':del' : ''}`
      const rad = ut.get(nyckel) ?? { nyckel, rattId: ratt.id, namn: ratt.namn, typ: ratt.matprodukt_id ? 'pase' : 'egen', barsAv, maltidIds: [], platser: [], helaTuren: true, del, delas: m.delas }
      rad.maltidIds.push(m.id)
      ut.set(nyckel, rad)
    }
  }
  return [...ut.values()]
}

/**
 * Huvudmåltiderna varje person saknar: frukost, lunch och middag där ingen rad är till personen. En rad utan ätare
 * är till alla. Personer utan något som saknas kommer inte med.
 */
export function saknasPerPerson(data: Pick<Matdata, 'maltider' | 'atare'>, dagar: readonly Matdag[], personer: readonly string[]): Map<string, Plats[]> {
  const har = new Set<string>()
  for (const m of data.maltider) for (const p of atareFor(m.id, data.atare, personer)) har.add(`${p}:${m.dag}:${m.maltid}`)
  const ut = new Map<string, Plats[]>()
  for (const p of personer) {
    const saknas = dagar.filter((d) => !d.reserv).flatMap((dag) => HUVUDMALTIDER.filter((maltid) => !har.has(`${p}:${dag.dag}:${maltid}`)).map((maltid) => ({ dag, maltid })))
    if (saknas.length > 0) ut.set(p, saknas)
  }
  return ut
}

/** Om någon reservdag i turen har mat. Den köps och bärs, så vikten säger att reservmaten ingår. */
export function harReservmat(data: Pick<Matdata, 'maltider'>, dagar: readonly Matdag[]): boolean {
  const reserv = new Set(dagar.filter((d) => d.reserv).map((d) => d.dag))
  return data.maltider.some((m) => reserv.has(m.dag))
}

/** Portionerna en deltagare bär av en rätt inom turens dagar: antalet som äter, för varje rad hen bär. */
export function portionerSomBars(data: Pick<Matdata, 'maltider' | 'atare'>, dagar: readonly Matdag[], personer: readonly string[], barare: string, rattId: string): number {
  const finns = new Set(dagar.map((d) => d.dag))
  return data.maltider
    .filter((m) => m.bars_av === barare && m.ratt_id === rattId && finns.has(m.dag))
    .reduce((s, m) => s + atareFor(m.id, data.atare, personer).length, 0)
}

/**
 * Fördelar raderna som ingen bär så att vikten blir så jämn som möjligt: den tyngsta raden först, till den som bär
 * minst just då. Vid lika vikt går raden till den som står först. Svarar med bäraren för varje rad.
 */
export function fordela(rader: readonly { id: string; gram: number }[], personer: readonly string[], redan: ReadonlyMap<string, number>): Map<string, string> {
  const ut = new Map<string, string>()
  if (personer.length === 0) return ut
  const last = new Map(personer.map((p) => [p, redan.get(p) ?? 0]))
  for (const r of [...rader].sort((a, b) => b.gram - a.gram)) {
    const minst = personer.reduce((a, b) => (last.get(b)! < last.get(a)! ? b : a))
    ut.set(r.id, minst)
    last.set(minst, last.get(minst)! + r.gram)
  }
  return ut
}

/** "Middag dag 1" eller "Lunch reservdag 1". */
export function platsText(p: Plats): string {
  return `${MALTIDER.find((m) => m.nyckel === p.maltid)!.etikett} ${p.dag.namn.toLowerCase()}`
}

/** Måltiderna en rätt ligger i inom turens dagar, i ordning: dag för dag och inom dagen frukost, lunch, middag, mellanmål. */
export function rattPlatser(maltider: readonly Pick<Maltidsrad, 'dag' | 'maltid' | 'ratt_id'>[], dagar: readonly Matdag[], rattId: string): Plats[] {
  const ordning = new Map(dagar.map((d, i) => [d.dag, i]))
  const malOrdning = (m: Maltid) => MALTIDER.findIndex((x) => x.nyckel === m)
  return maltider
    .filter((m) => m.ratt_id === rattId && ordning.has(m.dag))
    .map((m) => ({ dag: dagar[ordning.get(m.dag)!], maltid: m.maltid }))
    .sort((a, b) => ordning.get(a.dag.dag)! - ordning.get(b.dag.dag)! || malOrdning(a.maltid) - malOrdning(b.maltid))
}

/**
 * Måltiderna bland de valda dagarna där rätten redan ligger i just den här måltiden, alltså där den skulle få en extra
 * kopia. Samma rätt en annan dag eller i en annan måltid räknas inte, för det är vanligt att upprepa en frukost.
 */
export function dubbletterPaDagar(
  maltider: readonly Pick<Maltidsrad, 'dag' | 'maltid' | 'ratt_id'>[],
  dagar: readonly Matdag[],
  rattId: string,
  maltid: Maltid,
  valda: readonly number[],
): Plats[] {
  const vald = new Set(valda)
  return rattPlatser(maltider, dagar, rattId).filter((p) => p.maltid === maltid && vald.has(p.dag.dag))
}

/** Frågan när en rätt redan ligger i planen: "Finns redan på lunch dag 1. Lägg till ändå?" null när den inte gör det. */
export function dubblettText(platser: readonly Plats[]): string | null {
  if (platser.length === 0) return null
  const text = platserText(platser)
  return `Finns redan på ${text.charAt(0).toLowerCase()}${text.slice(1)}. Lägg till ändå?`
}

/** Samma måltid flera gånger blir en med antal: lunch dag 1 två gånger blir { lunch dag 1, antal: 2 }. Ordningen behålls. */
export function platserMedAntal(platser: readonly Plats[]): { plats: Plats; antal: number }[] {
  const ut: { plats: Plats; antal: number }[] = []
  for (const p of platser) {
    const finns = ut.find((x) => x.plats.dag.dag === p.dag.dag && x.plats.maltid === p.maltid)
    if (finns) finns.antal++
    else ut.push({ plats: p, antal: 1 })
  }
  return ut
}

/** "Lunch dag 1, mellanmål dag 3 (6 st)": måltiderna med antal när samma rätt ligger flera gånger i samma måltid. */
export function platserText(platser: readonly Plats[]): string {
  return platserMedAntal(platser)
    .map(({ plats, antal }, i) => {
      const text = i === 0 ? platsText(plats) : platsText(plats).toLowerCase()
      return antal > 1 ? `${text} (${antal} st)` : text
    })
    .join(', ')
}

/**
 * Raderna i en måltid med samma rätt flera gånger ihopslagna till en rad med antal, i den ordning rätten kom in
 * första gången. Raderna finns kvar, så att Ta bort kan ta bort en av dem.
 */
export function grupperaMaltid<T extends Pick<Maltidsrad, 'ratt_id' | 'bars_av' | 'alla_delar'>>(rader: readonly T[], extra: (r: T) => string = () => ''): { rattId: string; rader: T[] }[] {
  const ut: { rattId: string; nyckel: string; rader: T[] }[] = []
  for (const r of rader) {
    // Samma rätt med olika bärare (eller Alla delar) eller olika ätare blir egna rader.
    const nyckel = `${r.ratt_id}:${bararval(r) ?? ''}:${extra(r)}`
    const finns = ut.find((g) => g.nyckel === nyckel)
    if (finns) finns.rader.push(r)
    else ut.push({ rattId: r.ratt_id, nyckel, rader: [r] })
  }
  return ut.map(({ rattId, rader }) => ({ rattId, rader }))
}

/** Gränserna för när en portion verkar orimlig, så att man kontrollerar mängderna. Ingen portion på tur är så stor. */
export const ORIMLIG_PORTION = { kcal: 2000, gram: 1500 } as const

/** Sant när en portion verkar orimlig: mer än 2 000 kcal eller 1,5 kg. Ofta ett skrivfel i gram eller kcal. */
export function orimligPortion(n: Pick<Naring, 'kcal' | 'gram'>): boolean {
  return n.kcal > ORIMLIG_PORTION.kcal || n.gram > ORIMLIG_PORTION.gram
}

export interface Saknade {
  /** Rätter där energin saknas: en vara utan kcal, eller noll kcal. */
  energi: string[]
  /** Rätter där proteinet saknas för någon vara eller påse. */
  protein: string[]
  /** Rätter utan vikt: inga ingredienser med gram. */
  vikt: string[]
}

/**
 * Meningarna om det som saknas, med varje rätt en gång: "Bullens pilsnerkorv saknar energi och protein.
 * Mormors smörgås och Test saknar vikt." Rätter som saknar samma saker står i samma mening.
 */
export function saknasMeningar(s: Saknade): string[] {
  const vad = new Map<string, string[]>()
  for (const [nyckel, ord] of [
    ['vikt', 'vikt'],
    ['energi', 'energi'],
    ['protein', 'protein'],
  ] as const) {
    for (const namn of s[nyckel]) vad.set(namn, [...(vad.get(namn) ?? []), ord])
  }
  const perText = new Map<string, string[]>()
  for (const [namn, saker] of vad) {
    const text = uppraknade(saker)
    perText.set(text, [...(perText.get(text) ?? []), namn])
  }
  return [...perText].map(([text, namn]) => `${uppraknade([...namn].sort((a, b) => a.localeCompare(b, 'sv')))} saknar ${text}.`)
}

/** Vilka rätter i planen (inom turens dagar) som saknar energi, protein eller vikt, i bokstavsordning. */
/** Hur många olika rätter som saknar vikt eller energi, så att matplanens summor kan vara för låga. */
export function ratterMedLuckor(s: Pick<Saknade, 'vikt' | 'energi'>): number {
  return new Set([...s.vikt, ...s.energi]).size
}

export function ratterSomSaknar(data: Matdata, dagar: readonly Matdag[]): Saknade {
  const anvanda = new Set(inomTuren(data, dagar).map((m) => m.ratt_id))
  const varor = new Map(data.varor.map((v) => [v.id, v]))
  const ut: Saknade = { energi: [], protein: [], vikt: [] }
  for (const ratt of data.ratter) {
    if (!anvanda.has(ratt.id) || atsAnnanstans(ratt)) continue
    const portion = rattPerPortion(ratt, data)
    if (ratt.matprodukt_id) {
      const pase = data.pasar.get(ratt.matprodukt_id)
      if (!pase) ut.energi.push(ratt.namn)
      else if (pase.protein_g === null) ut.protein.push(ratt.namn)
      continue
    }
    const rattens = data.ingredienser.filter((i) => i.ratt_id === ratt.id)
    const rattensVaror = rattens.map((i) => varor.get(i.vara_id))
    if (portion.gram <= 0 || rattens.some((i) => i.gram_per_portion === null)) ut.vikt.push(ratt.namn)
    if (portion.kcal <= 0 || rattensVaror.some((v) => v?.kcal_per_100g == null)) ut.energi.push(ratt.namn)
    if (rattensVaror.some((v) => v?.protein_per_100g == null)) ut.protein.push(ratt.namn)
  }
  const ordning = (a: string, b: string) => a.localeCompare(b, 'sv')
  return { energi: ut.energi.sort(ordning), protein: ut.protein.sort(ordning), vikt: ut.vikt.sort(ordning) }
}

export interface Matsummering {
  /** Snittet per person och dag, för de hela dagarna, eller för alla dagar med mat när ingen dag är hel. */
  snittKcal: number
  /** Hur många dagar som har både frukost, lunch och middag. En halv dag skulle dra ner snittet. */
  helaDagar: number
  /**
   * Den person och dag som får minst energi, bland dagar med mat. olika är sant när personerna den dagen äter olika
   * mycket, så att det är värt att visa vem. null utan mat.
   */
  lagsta: { kcal: number; person: string; dag: Matdag; olika: boolean } | null
  snittProteinG: number
  saknadeMaltider: number
  ofullstandig: boolean
}

/**
 * Översikten i matplanen. Snittet och den lägsta dagen räknas per person, efter vem som äter raderna, och på de hela
 * dagarna så länge det finns någon. Reservdagarna
 * räknas inte, eftersom maten där bara äts om turen drar ut.
 */
export function matsummering(alla: readonly Dagssumma[]): Matsummering {
  const summor = alla.filter((s) => !s.dag.reserv)
  const nagonMat = summor.filter((s) => [...s.perPerson.values()].some((n) => n.gram > 0))
  const hela = nagonMat.filter((s) => s.saknas.length === 0 && !s.annanstans)
  const medMat = hela.length > 0 ? hela : nagonMat
  const varden = medMat.flatMap((s) => [...s.perPerson.values()])
  const medel = (f: (n: Naring) => number) => (varden.length ? varden.reduce((t, n) => t + f(n), 0) / varden.length : 0)
  let lagsta: Matsummering['lagsta'] = null
  for (const s of medMat) {
    const kcal = [...s.perPerson.values()].map((n) => Math.round(n.kcal))
    const olika = Math.min(...kcal) < Math.max(...kcal)
    for (const [person, n] of s.perPerson) if (!lagsta || n.kcal < lagsta.kcal) lagsta = { kcal: n.kcal, person, dag: s.dag, olika }
  }
  return {
    snittKcal: medel((n) => n.kcal),
    helaDagar: hela.length,
    lagsta,
    snittProteinG: medel((n) => n.proteinG),
    saknadeMaltider: summor.reduce((t, s) => t + s.saknas.length, 0),
    ofullstandig: medMat.some((s) => s.naring.ofullstandig),
  }
}

/** Vilka slags påsar i katalogen som visas först för en måltid i planen. */
export const PASAR_TILL: Record<Maltid, readonly Katalogmaltid[]> = {
  frukost: ['frukost'],
  lunch: ['lunch_middag'],
  middag: ['lunch_middag', 'dessert'],
  mellanmal: ['mellanmal', 'dessert'],
}

/**
 * Filterknappen i påslistan på sidan Skafferi: "Filter: mellanmål, glutenfri". Måltiden står med när påsarna filtreras på den, så att
 * det syns varför en påse inte kommer med i sökningen.
 */
export function filterknappText(maltid: Maltid | null, allaMaltider: boolean, filter: Kostfilter): string {
  const delar = [maltid && !allaMaltider ? maltidsord(maltid) : null, filterText(filter)?.toLowerCase() ?? null].filter(Boolean)
  return `Filter: ${delar.length ? delar.join(', ') : 'Inga'}`
}

/** Namnet på en påse som det visas och som rätten i turen heter: märke och namn. */
export function pasnamn(p: Pick<Matprodukt, 'marke' | 'namn'>): string {
  return `${p.marke} ${p.namn}`
}

/** Påsens namn i matsedeln, dagvyn och utskriften: det svenska, annars originalnamnet. Utan märke. */
export function svensktNamn(p: Pick<Matprodukt, 'namn'> & { svenskt_namn?: string | null }): string {
  return p.svenskt_namn || p.namn
}

/**
 * Namnet som står under påsens namn i katalogen och Lägg till: originalnamnet när påsen har ett svenskt namn (som då
 * står överst), annars det första andra namnet.
 */
export function namnUnder(p: Pick<Matprodukt, 'namn'> & { svenskt_namn?: string | null; andra_namn?: readonly string[] }): string | null {
  if (!p.svenskt_namn) return forstaAndraNamn(p)
  // Blå Bands svenska namn är originalnamnet. Då står inget under.
  return p.svenskt_namn.trim().toLowerCase() === p.namn.trim().toLowerCase() ? null : p.namn
}

/**
 * Passar påsen det man har skrivit? Varje ord måste finnas i märket, namnet eller ett av de andra namnen, utan hänsyn
 * till stora och små bokstäver. "viltgryta" hittar Real Turmat Reindeer Stew, som också heter Viltgryta.
 */
export function paseMatchar(p: Pick<Matprodukt, 'marke' | 'namn'> & { andra_namn?: readonly string[]; svenskt_namn?: string | null }, sok: string): boolean {
  return allaOrdFinns([pasnamn(p), p.svenskt_namn ?? '', ...(p.andra_namn ?? [])].join(' '), sok)
}

/** Det andra namnet som visas under påsens namn, till exempel "Viltgryta". null när påsen inte har något. */
export function forstaAndraNamn(p: { andra_namn?: readonly string[] }): string | null {
  return p.andra_namn?.[0] ?? null
}

export const TILLAGNING: Record<NonNullable<Matprodukt['tillagning_vatten']>, string> = {
  varmt: 'Varmt vatten',
  kallt: 'Kallt vatten',
  varmt_eller_kallt: 'Varmt eller kallt vatten',
  inget: 'Inget vatten',
}

/** Detaljerna om en påse som visas i listan: torkning, tillagning, allergener och spår. */
export function pasdetaljer(p: Matprodukt): string[] {
  const ut: string[] = []
  if (p.torkning) ut.push(p.torkning === 'frystorkad' ? 'Frystorkad' : 'Lufttorkad')
  if (p.tillagning_vatten) {
    const delar = [TILLAGNING[p.tillagning_vatten]]
    if (p.vatten_ml && p.tillagning_vatten !== 'inget') delar.push(`${p.vatten_ml} ml`)
    if (p.tillagning_min) delar.push(`${p.tillagning_min} min`)
    ut.push(delar.join(', '))
  }
  const kanda = [...(p.allergener ?? []), ...(p.fler_allergener ?? [])]
  if (kanda.length) ut.push(`Innehåller ${uppraknade(kanda.map((a) => allergenetikett(a).toLowerCase()))}`)
  if (p.allergener === null) ut.push('Allergenerna är okända')
  else if (kanda.length === 0) ut.push('Ingen av de 14 allergenerna')
  if (p.spar === null) ut.push('Spår: okänt')
  else if (p.spar.length) ut.push(`Kan innehålla spår av ${uppraknade(p.spar.map((a) => allergenetikett(a).toLowerCase()))}`)
  return ut
}

/** "1.200" kan vara både tusentvåhundra och 1,2, så man får skriva det på ett annat sätt. */
export function arTvetydigt(text: string): boolean {
  return /^[1-9]\d{0,2}(\.\d{3})+$/.test(text.trim())
}

/** Ett tal från ett formulärfält. Komma och punkt går båda. Tomt blir null, och det som inte är ett tal NaN. */
export function tolkaTal(text: string): number | null {
  if (arTvetydigt(text)) return NaN
  const t = text.trim().replace(/(\d)\s(?=\d{3}(?!\d))/g, '$1').replace(',', '.')
  if (t === '') return null
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN
}

/** En rad i formuläret för en egen rätt, som den står i fälten. */
export interface Ingrediensfalt {
  vara: string
  mangd: string
  /** En av ENHETER i handla.ts. */
  enhet: string
  /** Vikten per portion, för energin. Används inte för g och kg, där mängden är vikten. */
  gram: string
  kcal: string
  protein: string
  /** Varan i varukatalogen som raden valdes från. Försvinner när namnet ändras. */
  varukatalogId?: string | null
  /**
   * Vikten per st och dl för en vanlig ingrediens som raden valdes från, så att vikten räknas från mängden. Försvinner
   * när namnet ändras eller när man skriver vikten själv. Sparas inte.
   */
  vikter?: { gPerSt: number | null; gPerDl: number | null } | null
}

export interface TolkadIngrediens {
  vara: string
  /** Mängd och enhet per portion. Tomma för det som bara ska med, till exempel salt. */
  mangd: number | null
  enhet: Enhet | null
  /** Vikten per portion. Räknas ut för g och kg, och är frivillig för övriga enheter. */
  gram: number | null
  kcalPer100g: number | null
  proteinPer100g: number | null
  /** Varan i varukatalogen som raden valdes från. */
  varukatalogId?: string | null
}

/** Vikten för en mängd i g eller kg. null för övriga enheter, där vikten skrivs för sig. */
export function gramFor(mangd: number | null, enhet: Enhet | null): number | null {
  if (mangd === null || enhet === null) return null
  if (enhet === 'g') return Math.round(mangd)
  if (enhet === 'kg') return Math.round(mangd * 1000)
  return null
}

export type Rattformular = { ok: true; namn: string; rader: TolkadIngrediens[] } | { ok: false; fel: string }

export const MAX_RATTNAMN = 80
/** Samma gräns som receptrader.vara i databasen, så att en egen rätt alltid går att spara som recept. */
export const MAX_VARUNAMN = 80

/**
 * Kontrollerar formuläret för en egen rätt. Helt tomma rader hoppas över, och en rätt får sakna ingredienser. Med
 * portioner är mängderna och vikterna skrivna för så många portioner, och de delas till per portion, som de sparas.
 */
export function tolkaRattformular(namn: string, falt: readonly Ingrediensfalt[], portioner = 1): Rattformular {
  const antalPortioner = Math.max(1, Math.round(portioner))
  const n = namn.trim()
  if (!n) return { ok: false, fel: 'Skriv ett namn.' }
  if (n.length > MAX_RATTNAMN) return { ok: false, fel: `Namnet får vara högst ${MAX_RATTNAMN} tecken.` }
  const rader: TolkadIngrediens[] = []
  const varor = new Set<string>()
  for (const [i, f] of falt.entries()) {
    if (!f.vara.trim() && !f.mangd.trim() && !f.gram.trim() && !f.kcal.trim() && !f.protein.trim()) continue
    const rad = `Ingrediens ${i + 1}`
    const vara = f.vara.trim()
    if (!vara) return { ok: false, fel: `${rad}: skriv vad ingrediensen heter.` }
    if (vara.length > MAX_VARUNAMN) return { ok: false, fel: `${rad}: namnet får vara högst ${MAX_VARUNAMN} tecken.` }
    if (varor.has(vara.toLowerCase())) return { ok: false, fel: `${vara} står två gånger. Lägg ihop mängden på en rad.` }
    varor.add(vara.toLowerCase())
    const tvetydigt = [f.mangd, f.gram, f.kcal, f.protein].find(arTvetydigt)
    if (tvetydigt) return { ok: false, fel: `${rad}: skriv ${tvetydigt.trim()} utan punkt, till exempel ${tvetydigt.trim().replaceAll('.', '')} eller ${tvetydigt.trim().replace('.', ',')}.` }
    const skrivenMangd = tolkaTal(f.mangd)
    const tal = skrivenMangd === null ? null : skrivenMangd / antalPortioner
    if (tal !== null && !(tal > 0 && tal <= 10000))
      return { ok: false, fel: antalPortioner > 1 ? `${rad}: mängden per portion ska vara mellan 0,01 och 10 000.` : `${rad}: skriv mängden som ett tal mellan 0,01 och 10 000.` }
    // Mängden sparas med två decimaler, så vikten räknas från den avrundade mängden.
    const mangd = tal === null ? null : Math.round(tal * 100) / 100
    if (mangd === 0) return { ok: false, fel: antalPortioner > 1 ? `${rad}: mängden per portion är för liten.` : `${rad}: mängden är för liten.` }
    const enhet = mangd === null ? null : arEnhet(f.enhet) ? f.enhet : null
    if (mangd !== null && enhet === null) return { ok: false, fel: `${rad}: välj en enhet.` }
    const skrivenVikt = enhet === 'g' || enhet === 'kg' ? null : tolkaTal(f.gram)
    // Vikten för flera portioner delas och avrundas till hela gram per portion.
    const skriven = skrivenVikt === null || antalPortioner === 1 ? skrivenVikt : Number.isFinite(skrivenVikt) && skrivenVikt > 0 ? Math.max(1, Math.round(skrivenVikt / antalPortioner)) : NaN
    if (skriven !== null && !(Number.isInteger(skriven) && skriven >= 1 && skriven <= 5000))
      return { ok: false, fel: antalPortioner > 1 ? `${rad}: vikten per portion ska vara mellan 1 och 5 000 gram.` : `${rad}: skriv vikten som ett heltal mellan 1 och 5 000 gram.` }
    const gram = gramFor(mangd, enhet) ?? skriven
    if (gram !== null && (gram < 1 || gram > 5000)) return { ok: false, fel: `${rad}: mängden ska vara mellan 1 g och 5 kg per portion.` }
    const kcal = tolkaTal(f.kcal)
    if (kcal !== null && !(kcal <= 900)) return { ok: false, fel: `${rad}: skriv kcal per 100 g som ett tal mellan 0 och 900.` }
    const protein = tolkaTal(f.protein)
    if (protein !== null && !(protein <= 100)) return { ok: false, fel: `${rad}: skriv protein per 100 g som ett tal mellan 0 och 100.` }
    // En vikt utan mängd blir mängden i gram. Annars sparas vikten med en enhet som inte syns när rätten öppnas igen.
    const utanMangd = mangd === null && gram !== null
    rader.push({ vara, mangd: utanMangd ? gram : mangd, enhet: utanMangd ? 'g' : enhet, gram, kcalPer100g: kcal === null ? null : Math.round(kcal), proteinPer100g: protein, ...(f.varukatalogId ? { varukatalogId: f.varukatalogId } : {}) })
  }
  return { ok: true, namn: n, rader }
}

/** Ingredienserna som de skickas till spara_egen_ratt och spara_recept i databasen. */
export function ingredienserTillDatabasen(
  rader: readonly TolkadIngrediens[],
): { vara: string; mangd: number | null; enhet: Enhet | null; gram: number | null; kcal: number | null; protein: number | null; varukatalog: string | null }[] {
  // varukatalog skickas alltid, så att en koppling som har tagits bort i formuläret också tas bort i databasen.
  return rader.map((r) => ({ vara: r.vara.trim(), mangd: r.mangd, enhet: r.enhet, gram: r.gram, kcal: r.kcalPer100g, protein: r.proteinPer100g, varukatalog: r.varukatalogId ?? null }))
}

/** En portion av rätten i formuläret, för att visa medan man skriver. */
export function naringForRader(rader: readonly TolkadIngrediens[]): Naring {
  return rader.reduce<Naring>(
    (s, r) =>
      plus(s, {
        kcal: ((r.kcalPer100g ?? 0) * (r.gram ?? 0)) / 100,
        proteinG: ((r.proteinPer100g ?? 0) * (r.gram ?? 0)) / 100,
        gram: r.gram ?? 0,
        ofullstandig: r.gram === null || r.kcalPer100g === null || r.proteinPer100g === null,
      }),
    NOLL,
  )
}

/**
 * Näringen under en ingrediensrad i formuläret: "140 kcal och 13 g protein per 100 g", bara kcal eller bara protein
 * när det andra saknas, och null när båda saknas.
 */
export function naringstext(f: Pick<Ingrediensfalt, 'kcal' | 'protein'>): string | null {
  const kcal = f.kcal.trim()
  const protein = f.protein.trim()
  if (!kcal && !protein) return null
  const delar = [kcal && `${kcal} kcal`, protein && `${protein} g protein`].filter(Boolean)
  return `${delar.join(' och ')} per 100 g`
}

// Gram är förvalt, eftersom det är det vanligaste för friluftsmat och ger energin direkt.
export const TOM_INGREDIENS: Ingrediensfalt = { vara: '', mangd: '', enhet: 'g', gram: '', kcal: '', protein: '' }

/** Rubriken över ingredienserna: för hur många portioner mängderna skrivs, eller per portion. */
export function mangdrubrik(portioner: number | null): string {
  if (portioner === null || portioner < 1) return 'Mängder per portion'
  return portioner === 1 ? 'Mängder för 1 portion' : `Mängder för ${portioner} portioner`
}

