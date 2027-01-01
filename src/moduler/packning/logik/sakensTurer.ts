// Turen minns saken: vilka turer en sak i förrådet ligger i, och vad som skiljer när saken har ändrats. Rena funktioner.
import { lage, lokaltDatum } from '@/moduler/turer'
import { formateraVikt, kategoriFor, TYPNAMN, underkategoriFor } from '@/moduler/utrustning'
import type { Forradssak } from '@/lib/typer'

/** Vilken av mina saker en rad i turens packlista kommer från. Bara jag ser det (packrad_sak). */
export interface Koppling {
  packrad_id: string
  tur_id: string
  sak_id: string
  /** Vad saken hade när den sparade listans rad gjordes. Utan det minns databasen vad saken har nu. */
  kopierad?: Kopierad
}

/** Det raden fick från saken. Har raden kvar ett värde är det orört, annars är det ens eget. */
export interface Kopierad extends Partial<Sort> {
  vikt_g: number | null
  storlek: string | null
}

/** Det som bara följer med när raden har kvar det den fick från saken, eftersom man ofta tar med färre än man har. */
type Sort = Pick<Forradssak, 'antal' | 'typ' | 'kategori' | 'underkategori'>

/** Det som turerna kopierar från saken. */
export type Turuppgift = Pick<Forradssak, 'id' | 'namn' | 'vikt_g' | 'storlek'> & Sort

interface Turuppgifter {
  id: string
  namn: string
  avresa: string | null
  hemkomst: string | null
  dagar: number | null
}

/** Det som en rad i turen har kopierat från saken. */
interface Uppgifter {
  namn: string
  vikt_g: number | null
  storlek: string | null
}

/** En sak i en turs packlista, som det står där nu. */
export interface SakITur extends Uppgifter, Sort {
  sakId: string
  kopierad: Kopierad | null
  tur: Turuppgifter
  /** Min egen modell på en rad alla har var sin av. Den har ingen storlek. */
  alla: boolean
  /** Får jag ändra det? Sin egen modell får man alltid ändra, gruppens rader bara som ägare eller redigerare. */
  farAndra: boolean
}

/** Raden som den hämtas: kopplingen med packraden, turen, min roll och modellerna på raden. */
export interface HamtadKoppling {
  sak_id: string
  kopierad: Kopierad | null
  deltagare: { id: string; roll: string } | null
  packrader: (Uppgifter & Sort & { alla: boolean; turer: Turuppgifter | null; packstatus: { deltagare_id: string; namn: string | null; vikt_g: number | null }[] }) | null
}

export function tolkaKopplingar(rader: readonly HamtadKoppling[]): SakITur[] {
  return rader.flatMap(({ sak_id, kopierad, deltagare, packrader: r }): SakITur[] => {
    if (!r?.turer || !deltagare) return []
    const bas = { sakId: sak_id, kopierad, tur: r.turer, alla: r.alla, antal: r.antal, typ: r.typ, kategori: r.kategori, underkategori: r.underkategori }
    if (!r.alla) return [{ ...bas, namn: r.namn, vikt_g: r.vikt_g, storlek: r.storlek, farAndra: deltagare.roll !== 'viewer' }]
    const min = r.packstatus.find((p) => p.deltagare_id === deltagare.id)
    return min?.namn ? [{ ...bas, namn: min.namn, vikt_g: min.vikt_g, storlek: null, farAndra: true }] : []
  })
}

const storlekPa = (s: { storlek?: string | null }) => s.storlek?.trim() || null

const sammaSort = (a: Partial<Sort>, b: Partial<Sort>) => a.kategori === b.kategori && (a.underkategori ?? null) === (b.underkategori ?? null)
const sortnamn = (s: Sort) => underkategoriFor(s.kategori, s.underkategori)?.etikett ?? kategoriFor(s.kategori).etikett
const medLiten = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

/** Har det som turerna kopierar ändrats? Anteckningen kopieras inte. */
export function andradForTurer(fore: Turuppgift, efter: Turuppgift): boolean {
  return fore.namn !== efter.namn || fore.vikt_g !== efter.vikt_g || storlekPa(fore) !== storlekPa(efter) || fore.antal !== efter.antal || fore.typ !== efter.typ || !sammaSort(fore, efter)
}

/**
 * Vad som blir annorlunda i turen, till exempel ["1,4 kg blir 1,2 kg"]. Saknar saken vikt eller storlek behåller turen sin.
 * Ett antal, en sort eller en plats man har valt själv i turen lämnas, precis som i databasen (uppdatera_turer_fran_sak).
 */
function skillnader(sak: Turuppgift, i: SakITur): string[] {
  const ut: string[] = []
  if (sak.namn !== i.namn) ut.push(`${i.namn} blir ${sak.namn}`)
  if (sak.vikt_g !== null && sak.vikt_g !== i.vikt_g) ut.push(i.vikt_g === null ? `får vikten ${formateraVikt(sak.vikt_g)}` : `${formateraVikt(i.vikt_g)} blir ${formateraVikt(sak.vikt_g)}`)
  const storlek = storlekPa(sak)
  if (!i.alla && storlek && storlek !== i.storlek) ut.push(i.storlek ? `storlek ${i.storlek} blir ${storlek}` : `får storlek ${storlek}`)
  if (i.alla || !i.kopierad) return ut
  if (i.antal === i.kopierad.antal && sak.antal !== i.antal) ut.push(`${i.antal} st blir ${sak.antal} st`)
  if (i.typ === i.kopierad.typ && sak.typ !== i.typ) ut.push(`${medLiten(TYPNAMN[i.typ])} blir ${medLiten(TYPNAMN[sak.typ])}`)
  if (sammaSort(i, i.kopierad) && !sammaSort(i, sak)) ut.push(`flyttas till ${sortnamn(sak)}`)
  return ut
}

/** Frågan om mina turer: sakerna som har ändrats, var och en med turerna där något skiljer. */
export type Turfraga = { sak: Pick<Forradssak, 'id' | 'namn'>; turer: TurAttUppdatera[] }[]

/** Turerna i frågan, var och en en gång. Gäller frågan flera saker står sakens namn före det som ändras: "Kåsa: får vikten 90 g". */
export function samlaTurer(fraga: Turfraga): TurAttUppdatera[] {
  const turer = new Map<string, TurAttUppdatera>()
  for (const { sak, turer: sakens } of fraga)
    for (const { tur, andringar } of sakens) {
      const nya = andringar.map((a) => (fraga.length > 1 ? `${sak.namn}: ${a}` : a.charAt(0).toUpperCase() + a.slice(1)))
      turer.set(tur.id, { tur, andringar: [...(turer.get(tur.id)?.andringar ?? []), ...nya] })
    }
  return [...turer.values()].sort((a, b) => iOrdning(a.tur, b.tur))
}

/** Kvittot: "Nallo är uppdaterad i 2 turer." eller "3 saker är uppdaterade i 1 tur.", bara det som ligger i de valda turerna. */
export function uppdateradText(fraga: Turfraga, valda: ReadonlySet<string>): string {
  const saker = fraga.filter((f) => f.turer.some((t) => valda.has(t.tur.id)))
  const i = valda.size === 1 ? '1 tur' : `${valda.size} turer`
  return saker.length === 1 ? `${saker[0].sak.namn} är uppdaterad i ${i}.` : `${saker.length} saker är uppdaterade i ${i}.`
}

export interface TurAttUppdatera {
  tur: Turuppgifter
  andringar: string[]
}

/** Turerna i ordning: närmast avresa först, sedan de utan datum. */
const iOrdning = (a: Turuppgifter, b: Turuppgifter) => (a.avresa ?? '9999').localeCompare(b.avresa ?? '9999') || a.namn.localeCompare(b.namn, 'sv')

/**
 * Turerna att fråga om när en sak har ändrats: de som inte är slut, där jag får ändra raden och där något skiljer.
 * Ligger saken på flera rader i turen är det en fråga om turen.
 */
export function turerAttUppdatera(sak: Turuppgift, i: readonly SakITur[], idag: string = lokaltDatum()): TurAttUppdatera[] {
  const turer = new Map<string, TurAttUppdatera>()
  for (const s of i) {
    if (s.sakId !== sak.id || !s.farAndra || lage(s.tur, idag) === 'tidigare') continue
    const nya = skillnader(sak, s)
    if (nya.length === 0) continue
    const forut = turer.get(s.tur.id)?.andringar ?? []
    turer.set(s.tur.id, { tur: s.tur, andringar: [...new Set([...forut, ...nya])] })
  }
  return [...turer.values()].sort((a, b) => iOrdning(a.tur, b.tur))
}

/** Turerna saken ligger i, var och en en gång: först de som inte är slut, sedan de tidigare med den senaste först. */
export function liggerI(sakId: string, i: readonly SakITur[], idag: string = lokaltDatum()): Turuppgifter[] {
  const turer = [...new Map(i.filter((s) => s.sakId === sakId).map((s) => [s.tur.id, s.tur])).values()]
  const tidigare = (t: Turuppgifter) => lage(t, idag) === 'tidigare'
  return [...turer.filter((t) => !tidigare(t)).sort(iOrdning), ...turer.filter(tidigare).sort((a, b) => iOrdning(b, a))]
}

/** Texten med Ångra när saker tas bort: "1 sak borttagen. Ligger kvar i 2 turer." */
export function borttagenText(saker: readonly string[], i: readonly SakITur[]): string {
  const antal = new Set(i.filter((s) => saker.includes(s.sakId)).map((s) => s.tur.id)).size
  const text = saker.length === 1 ? '1 sak borttagen' : `${saker.length} saker borttagna`
  return antal === 0 ? text : `${text}. Ligger kvar i ${antal === 1 ? '1 tur' : `${antal} turer`}.`
}

/** Raden i sakens vy när kommande turer har kvar något gammalt: "Skiljer sig från 2 kommande turer." */
export function skiljerText(antal: number): string {
  return `Skiljer sig från ${antal === 1 ? '1 kommande tur' : `${antal} kommande turer`}.`
}

/** En av mina saker som fick förrådets uppgifter när turen kopierades eller listan lades in (packrad_sak.uppdaterad). */
export interface Uppdaterad {
  /** Packraden. */
  id: string
  fore: Uppgifter & Partial<Sort>
  efter: Uppgifter & Partial<Sort>
}

/** "1 sak uppdaterades från ditt förråd". */
export function uppdateratRubrik(antal: number): string {
  return antal === 1 ? '1 sak uppdaterades från ditt förråd' : `${antal} saker uppdaterades från ditt förråd`
}

/** Vad som ändrades på saken, till exempel "Tält: 2 kg blev 1,5 kg". */
export function andringstext({ fore, efter }: Pick<Uppdaterad, 'fore' | 'efter'>): string {
  const delar: string[] = []
  if (fore.namn !== efter.namn) delar.push(`hette ${fore.namn}`)
  if (efter.vikt_g !== null && fore.vikt_g !== efter.vikt_g) delar.push(fore.vikt_g === null ? `fick vikten ${formateraVikt(efter.vikt_g)}` : `${formateraVikt(fore.vikt_g)} blev ${formateraVikt(efter.vikt_g)}`)
  if (efter.storlek && fore.storlek !== efter.storlek) delar.push(fore.storlek ? `storlek ${fore.storlek} blev ${efter.storlek}` : `fick storlek ${efter.storlek}`)
  // Det som uppdaterades innan databasen mindes antalet och sorten saknar dem.
  if (fore.antal !== undefined && efter.antal !== undefined && fore.antal !== efter.antal) delar.push(`${fore.antal} st blev ${efter.antal} st`)
  if (fore.typ && efter.typ && fore.typ !== efter.typ) delar.push(`${medLiten(TYPNAMN[fore.typ])} blev ${medLiten(TYPNAMN[efter.typ])}`)
  if (efter.kategori && !sammaSort(fore, efter)) delar.push(`flyttades till ${sortnamn(efter as Sort)}`)
  return `${efter.namn}: ${delar.join(', ')}`
}
