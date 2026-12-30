// Dagsetapperna i en tur: tolkning av formuläret, dagarna i ordning och summeringen. Rena funktioner utan databas.
import { MAX_DAGAR } from '@/moduler/turer/logik/nytur'
import type { Boende, Etapp } from '@/lib/typer'
import { utanBokning } from '@/moduler/turer/logik/ledfakta'

export const BOENDEN: readonly { nyckel: Boende; etikett: string }[] = [
  { nyckel: 'stuga', etikett: 'Stuga' },
  { nyckel: 'talt', etikett: 'Tält' },
  { nyckel: 'annat', etikett: 'Annat' },
  // Till exempel sista dagen när man åker hem. Kan aldrig vara bokad, så den ger ingen påminnelse om bokning.
  { nyckel: 'ingen', etikett: 'Ingen övernattning' },
]

export const MAX_TEXT = 80
export const MAX_NOTERING = 300
export const MAX_KM = 99.9

/** Kilometer som tal, från databasens numeric (text eller tal). null när det saknas eller inte är ett tal. */
export function kmFran(varde: number | string | null | undefined): number | null {
  if (varde === null || varde === undefined || varde === '') return null
  const n = typeof varde === 'number' ? varde : Number(varde)
  return Number.isFinite(n) ? n : null
}

/** "12,5 km", "15 km". */
export function kmText(km: number): string {
  return `${km.toLocaleString('sv-SE', { maximumFractionDigits: 1 })} km`
}

/** Bara stugor och annat boende bokas. */
export function kanBokas(boende: Boende | null): boolean {
  return boende === 'stuga' || boende === 'annat'
}

/** Hur det ligger till med natten: bokad, inte bokad, eller en stuga som inte går att boka i förväg. null när den inte bokas. */
export type Bokningslage = 'bokad' | 'inte-bokad' | 'gar-inte'

export function bokningslage(e: Pick<Etapp, 'boende' | 'bokad' | 'natt' | 'till'> | null): Bokningslage | null {
  if (!e || !kanBokas(e.boende)) return null
  if (e.bokad) return 'bokad'
  return e.boende === 'stuga' && utanBokning(e.natt ?? e.till) ? 'gar-inte' : 'inte-bokad'
}

export const BOKNINGSTEXT: Record<Bokningslage, string> = {
  bokad: 'Bokad',
  'inte-bokad': 'Inte bokad',
  'gar-inte': 'Går inte att boka i förväg',
}

/**
 * Hur man bor, kort till listan med alla dagar: "Stuga, bokad", "Tält" eller namnet på ett annat boende. Utan val står
 * det att det saknas, utom sista dagen då man åker hem. null när det inte finns något att säga.
 */
export function boenderad(e: Pick<Etapp, 'boende' | 'bokad' | 'natt' | 'till'> | null, sista: boolean): string | null {
  if (!e || e.boende === 'ingen') return null
  if (!e.boende) return sista ? null : 'Boende inte valt'
  const namn = e.boende === 'annat' ? (e.natt ?? 'Annat boende') : e.boende === 'talt' ? 'Tält' : 'Stuga'
  const lage = bokningslage(e)
  return lage ? `${namn}, ${lage === 'gar-inte' ? 'går inte att boka' : BOKNINGSTEXT[lage].toLowerCase()}` : namn
}

export interface Etappfalt {
  fran: string
  till: string
  km: string
  natt: string
  boende: Boende | ''
  bokad: boolean
  notering: string
}

export type Etappvarden = Pick<Etapp, 'fran' | 'till' | 'natt' | 'boende' | 'bokad' | 'notering'> & { km: number | null }

function text(varde: string): string | null {
  const t = varde.trim()
  return t === '' ? null : t
}

/**
 * Formulärets fält som värden att spara, med samma gränser som databasen. Tomma fält blir tomma i databasen.
 * Kilometer får skrivas med komma eller punkt och avrundas till en decimal.
 */
export function tolkaEtapp(falt: Etappfalt): { ok: true; varden: Etappvarden } | { ok: false; fel: string } {
  const fran = text(falt.fran)
  const till = text(falt.till)
  // Med Ingen övernattning finns ingen plats att sova på, så fältet töms.
  const natt = falt.boende === 'ingen' ? null : text(falt.natt)
  const notering = text(falt.notering)
  if ([fran, till, natt].some((t) => t !== null && t.length > MAX_TEXT)) return { ok: false, fel: `Platserna får vara högst ${MAX_TEXT} tecken.` }
  if (notering !== null && notering.length > MAX_NOTERING) return { ok: false, fel: `Anteckningen får vara högst ${MAX_NOTERING} tecken.` }
  let km: number | null = null
  const kmFalt = falt.km.trim().replace(',', '.')
  if (kmFalt !== '') {
    const n = Number(kmFalt)
    if (!/^\d+(\.\d+)?$/.test(kmFalt) || n <= 0) return { ok: false, fel: 'Skriv sträckan som ett tal större än noll, till exempel 12,5.' }
    km = Math.round(n * 10) / 10
    if (km > MAX_KM) return { ok: false, fel: `Sträckan får vara högst ${MAX_KM.toLocaleString('sv-SE')} km.` }
    if (km === 0) return { ok: false, fel: 'Skriv sträckan som ett tal större än noll, till exempel 12,5.' }
  }
  const boende = falt.boende === '' ? null : falt.boende
  return { ok: true, varden: { fran, till, km, natt, boende, bokad: kanBokas(boende) && falt.bokad, notering } }
}

/**
 * Det som ska sparas på en dag: bara det som skiljer sig från etappen, så att man inte skriver över det någon annan i
 * turen har ändrat. Bokad och boende följs åt, eftersom bara vissa boenden går att boka (check i databasen).
 */
export function etappandring(varden: Etappvarden, etapp: Etapp | null): Partial<Etappvarden> {
  const ut: Partial<Etappvarden> = {}
  if (varden.km !== kmFran(etapp?.km)) ut.km = varden.km
  for (const k of ['fran', 'till', 'natt', 'notering'] as const) if (varden[k] !== (etapp?.[k] ?? null)) ut[k] = varden[k]
  if (varden.boende !== (etapp?.boende ?? null) || varden.bokad !== (etapp?.bokad ?? false)) {
    ut.boende = varden.boende
    ut.bokad = varden.bokad
  }
  return ut
}

/**
 * Fälten i formuläret för en dag, från etappen om den finns. Från-fältet fylls med gårdagens mål, och på en dag som inte
 * är planerad med start, turens startpunkt på dag 1.
 */
export function etappfalt(etapp: Etapp | null, igar: Etapp | null, start: string | null = null): Etappfalt {
  const km = kmFran(etapp?.km)
  return {
    fran: etapp?.fran ?? igar?.till ?? (etapp ? '' : (start ?? '').trim().slice(0, MAX_TEXT)),
    till: etapp?.till ?? '',
    km: km === null ? '' : km.toLocaleString('sv-SE', { maximumFractionDigits: 1 }),
    natt: etapp?.natt ?? '',
    boende: etapp?.boende ?? '',
    bokad: etapp?.bokad ?? false,
    notering: etapp?.notering ?? '',
  }
}

export interface Etappdag {
  dag: number
  etapp: Etapp | null
  /** Dagen ligger efter turens sista vandringsdag, för att antalet dagar har minskats. */
  efterTuren: boolean
}

/** Turens vandringsdagar i ordning med sin etapp, och efter dem etapper för dagar som inte längre finns i turen. */
export function etappdagar(dagar: number | null, etapper: readonly Etapp[]): Etappdag[] {
  const antal = Math.max(0, dagar ?? 0)
  const perDag = new Map(etapper.map((e) => [e.dag, e]))
  const ut: Etappdag[] = []
  for (let d = 1; d <= antal; d++) ut.push({ dag: d, etapp: perDag.get(d) ?? null, efterTuren: false })
  for (const e of [...etapper].filter((e) => e.dag > antal).sort((a, b) => a.dag - b.dag)) ut.push({ dag: e.dag, etapp: e, efterTuren: true })
  return ut
}

/** Turens vandringsdagar. Är antalet inte bestämt följer det etapperna, och turen börjar med en dag. */
export function antalDagar(turensDagar: number | null, etapper: readonly Pick<Etapp, 'dag'>[]): number {
  return turensDagar ?? Math.max(1, ...etapper.map((e) => e.dag))
}

/** Turens dagar när en dag sparas. En ny dag efter den sista gör turen längre, men en dag som redan låg utanför gör det inte. */
export function dagarMedNyDag(turensDagar: number | null, etapper: readonly Pick<Etapp, 'dag'>[], dag: number): number {
  const nu = antalDagar(turensDagar, etapper)
  return etapper.some((e) => e.dag === dag) ? nu : Math.max(nu, dag)
}

/** Dagen efter en vandringsdag. Efter den sista är det en ny dag. null när turen är full eller nästa dag ligger utanför turen. */
export function dagenEfter(dagar: readonly Etappdag[], dag: number): Etappdag | null {
  const nasta = dagar.find((d) => d.dag === dag + 1)
  if (nasta) return nasta.efterTuren ? null : nasta
  return dag >= MAX_DAGAR ? null : { dag: dag + 1, etapp: null, efterTuren: false }
}

/** Den nya dagen man kan lägga till sist i turen, eller null. */
export const nyDag = (dagar: readonly Etappdag[]) => dagenEfter(dagar, dagar.filter((d) => !d.efterTuren).length)

/** En etapp har något ifyllt. */
export function arPlanerad(e: Etapp | null): boolean {
  return !!e && !!(e.fran || e.till || kmFran(e.km) !== null || e.natt || e.boende || e.notering)
}

/** Man stannar kvar hela dagen: samma plats morgon och kväll, och ingen sträcka. */
export function arVila(e: Pick<Etapp, 'fran' | 'till' | 'km' | 'linje'> | null): boolean {
  return !!e?.fran && !!e.till && e.fran.trim().toLowerCase() === e.till.trim().toLowerCase() && !kmFran(e.km) && !e.linje
}

/** Man går ut och kommer tillbaka till samma plats: samma Från och Till, med en sträcka eller en ritad linje. */
export function arDagstur(e: Pick<Etapp, 'fran' | 'till' | 'km' | 'linje'> | null): boolean {
  return !!e && !arVila(e) && arVila({ ...e, km: null, linje: null })
}

/** Dagen har ingen egen väg på kartan och hör till stället där man sover: en vilodag, eller en dagstur som inte är ritad. */
export function stannarKvar(e: Pick<Etapp, 'fran' | 'till' | 'km' | 'linje'> | null): boolean {
  return arVila(e) || (arDagstur(e) && !e?.linje)
}

export interface Etappsumma {
  /** Kilometer för de dagar som har en sträcka. */
  km: number
  langsta: { dag: number; km: number } | null
  /** Vandringsdagar med något ifyllt. */
  planerade: number
  /** Vandringsdagar utan sträcka. */
  utanKm: number
  /** Dagar med stuga eller annat boende som går att boka men inte är bokat. */
  obokade: number[]
}

/** Summeringen överst: kilometer, längsta dagen, hur många dagar som är planerade och boenden som inte är bokade. */
export function etappsumma(dagar: readonly Etappdag[]): Etappsumma {
  const iTuren = dagar.filter((d) => !d.efterTuren)
  let km = 0
  let langsta: Etappsumma['langsta'] = null
  for (const d of iTuren) {
    const k = kmFran(d.etapp?.km)
    if (k === null) continue
    km += k
    if (!langsta || k > langsta.km) langsta = { dag: d.dag, km: k }
  }
  return {
    km: Math.round(km * 10) / 10,
    langsta,
    planerade: iTuren.filter((d) => arPlanerad(d.etapp)).length,
    utanKm: iTuren.filter((d) => kmFran(d.etapp?.km) === null && !arVila(d.etapp)).length,
    obokade: iTuren.filter((d) => bokningslage(d.etapp) === 'inte-bokad').map((d) => d.dag),
  }
}

/** Rubriken för en dag: "Abisko till Abiskojaure", bara ena platsen, eller null när ingen plats är ifylld. */
export function etapprubrik(e: Etapp | null): string | null {
  if (!e) return null
  if (arVila(e)) return `Stannar i ${e.till}`
  if (arDagstur(e)) return `Dagstur från ${e.till}`
  if (e.fran && e.till) return `${e.fran} till ${e.till}`
  return e.till ? `Till ${e.till}` : e.fran ? `Från ${e.fran}` : null
}

/** Övernattningen: "Natt: Alesjaure fjällstuga", eller boendet när platsen saknas, eller null. */
export function nattText(e: Etapp | null): string | null {
  if (!e) return null
  if (e.boende === 'ingen') return 'Ingen övernattning'
  if (e.natt) return `Natt: ${e.natt}${e.boende === 'talt' ? ' (tält)' : ''}`
  if (e.boende === 'annat') return 'Natt: annat boende'
  const boende = BOENDEN.find((b) => b.nyckel === e.boende)?.etikett.toLowerCase()
  return boende ? `Natt: ${boende}` : null
}
