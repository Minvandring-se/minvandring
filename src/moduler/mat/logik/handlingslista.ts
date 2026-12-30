// Handlingslistan: det som ska köpas, per vara och person. Var och en köper det hen bär (maltider.bars_av), och med
// Alla delar (maltider.alla_delar) sin egen del.
// Rena funktioner utan databas.
import { arAvdelning, AVDELNINGAR, avdelningFor, type Avdelning, type Enhet } from './handla'
import { antalPasar, atareFor, barandelar, turportioner, vemBarVad, type Barrad, type Matdag, type Matdata } from './mat'
import { matandelar, matvikter } from './matvikt'
import { barradVikt, ingenBar } from './vemBar'
import type { Deltagare, InkopKlart, Inkopsvara } from '@/lib/typer'
import { hallIhop, uppraknade } from '@/lib/texter'

// ─── Mängder ─────────────────────────────────────────────────────────────────

export interface Mangd {
  mangd: number
  enhet: Enhet
}

/** Ett tal som det skrivs i appen: högst två decimaler, med komma. */
function tal(n: number): string {
  return String(Math.round(n * 100) / 100).replace('.', ',')
}

/**
 * Mängderna för en vara ihopslagna. Vikt räknas om mellan g och kg och volym mellan ml, dl och l. Msk, tsk, krm
 * och st lämnas som de är, eftersom de inte går att räkna om utan att veta vad det är. Till exempel "1,2 kg",
 * "6 dl och 2 msk" eller "4 st".
 */
export function summeraMangder(lista: readonly Mangd[]): string {
  let gram = 0
  let ml = 0
  const ovriga = new Map<Enhet, number>()
  for (const { mangd, enhet } of lista) {
    if (enhet === 'g') gram += mangd
    else if (enhet === 'kg') gram += mangd * 1000
    else if (enhet === 'ml') ml += mangd
    else if (enhet === 'dl') ml += mangd * 100
    else ovriga.set(enhet, (ovriga.get(enhet) ?? 0) + mangd)
  }
  const delar: string[] = []
  // Mängden avrundas innan enheten väljs, så att 999,6 g blir 1 kg och inte 1000 g. Det som är mindre än det som går
  // att visa blir den minsta mängden, aldrig 0.
  if (gram > 0) {
    const g = Math.round(gram)
    delar.push(g >= 1000 ? `${tal(gram / 1000)} kg` : `${Math.max(1, g)} g`)
  }
  if (ml > 0) {
    const m = Math.round(ml * 100) / 100
    delar.push(m >= 1000 ? `${tal(m / 1000)} l` : m >= 100 ? `${tal(m / 100)} dl` : `${tal(Math.max(0.01, m))} ml`)
  }
  for (const enhet of ['st', 'msk', 'tsk', 'krm'] as const) {
    const n = ovriga.get(enhet)
    if (n) delar.push(`${tal(Math.max(0.01, n))} ${enhet}`)
  }
  return uppraknade(delar)
}

// ─── Raderna ─────────────────────────────────────────────────────────────────

/**
 * En rad i handlingslistan: en vara eller en påse som en person köper, eller som ingen köper än. En vara för hand
 * (typ hand) är något som har lagts till direkt i listan, till exempel batterier.
 */
export interface Handlarad {
  /** Köparen, typen och varans eller rättens id. Unik i listan. */
  nyckel: string
  typ: 'vara' | 'pase' | 'hand'
  /** Varans id, rättens id för en påse, eller id:t i inkopsvaror. Bockarna i inkop_klart pekar på varor och påsar. */
  id: string
  namn: string
  /** Deltagaren som köper, eller null när ingen bär rätterna än. */
  kopare: string | null
  avdelning: Avdelning
  /** Avdelningen är vald för varan. Annars är den gissad utifrån namnet. */
  avdelningVald: boolean
  /** Mängden som den visas, till exempel "6 dl och 2 msk" eller "3 påsar". Tom när ingen mängd är angiven. */
  mangd: string
  /** Vikten i gram, när den är känd. */
  gram: number
  /** En butiksvara räknad i st, där 1 st är en förpackning: mängden står före namnet ("4 st Marabou Daim Mini 200 g"). */
  forpackningar?: boolean
  /** Antal påsar. Bara för påsar. */
  pasar?: number
  /** Påsens id i matkatalogen. Bara för påsar, för det man har hemma. */
  matproduktId?: string
  /** Påsens märke och namn, så att listan kan visa dem på två rader. Bara för påsar. */
  pase?: { marke: string; namn: string; svenskt_namn?: string | null }
  /** Varan tas hemifrån i stället för att köpas, av hemifranAv eller (äldre varor) av någon, och det räcker. */
  hemifran: boolean
  /**
   * Personen som tar med varan hemifrån. Raden räknas då som klar, utom när mängden har ökat sedan dess (då står
   * det som ska köpas till i kopTill).
   */
  hemifranAv: string | null
  /** Köparen har bockat av den, eller någon tar med den hemifrån, och mängden är densamma som då. Aldrig för det som ingen köper. */
  klart: boolean
  /**
   * Mängden när raden bockades av, när den har ändrats sedan dess och skillnaden inte går att räkna ut (till exempel
   * "6 dl och 2 msk"). Då är raden inte avbockad.
   */
  andradFran: string | null
  /** Det som behöver köpas till när mängden har ökat efter köpet, till exempel "2 påsar". Raden är då inte avbockad. */
  kopTill?: string | null
  /** Mängden som köptes, när kopTill finns. */
  kopt?: string | null
}

/** En mängd med en enhet som går att räkna med: gram, milliliter, styck eller påsar. */
interface Raknebar {
  tal: number
  enhet: 'g' | 'ml' | 'st' | 'pase'
}

const OMRAKNING: Record<string, { enhet: Raknebar['enhet']; faktor: number }> = {
  g: { enhet: 'g', faktor: 1 },
  kg: { enhet: 'g', faktor: 1000 },
  ml: { enhet: 'ml', faktor: 1 },
  dl: { enhet: 'ml', faktor: 100 },
  l: { enhet: 'ml', faktor: 1000 },
  st: { enhet: 'st', faktor: 1 },
  påse: { enhet: 'pase', faktor: 1 },
  påsar: { enhet: 'pase', faktor: 1 },
}

/** "3 påsar", "1,2 kg" eller "6 dl" som ett tal i en enhet. null för det som inte går att räkna med, som "6 dl och 2 msk". */
export function tolkaMangd(text: string): Raknebar | null {
  const m = /^(\d+(?:,\d+)?) (\S+)$/.exec(text.trim())
  const om = m && OMRAKNING[m[2]]
  return m && om ? { tal: Number(m[1].replace(',', '.')) * om.faktor, enhet: om.enhet } : null
}

function mangdText(m: Raknebar): string {
  if (m.enhet === 'pase') return m.tal === 1 ? '1 påse' : `${m.tal} påsar`
  if (m.enhet === 'st') return `${m.tal} st`
  return summeraMangder([{ mangd: m.tal, enhet: m.enhet }])
}

/**
 * Hur en avbockad rad står sig när mängden har ändrats: räcker det man köpte är raden klar, har mängden ökat står det
 * hur mycket som ska köpas till, och går det inte att räkna står den gamla mängden.
 */
export function efterKop(kopt: string, behovs: string): { klart: boolean; kopTill: string | null; andradFran: string | null } {
  if (kopt === behovs) return { klart: true, kopTill: null, andradFran: null }
  const a = tolkaMangd(kopt)
  const b = tolkaMangd(behovs)
  if (!a || !b || a.enhet !== b.enhet) return { klart: false, kopTill: null, andradFran: kopt }
  if (b.tal <= a.tal) return { klart: true, kopTill: null, andradFran: null }
  return { klart: false, kopTill: mangdText({ tal: Math.round((b.tal - a.tal) * 100) / 100, enhet: a.enhet }), andradFran: null }
}

interface Samling {
  typ: 'vara' | 'pase'
  id: string
  kopare: string | null
  mangder: Mangd[]
  gram: number
  portioner: number
}

/**
 * Handlingslistan för turen. Varje rad i matplanen inom turens dagar köps av den som bär den, i så många portioner
 * som det är personer som äter den. Hela turen köps på samma sätt, per person och vandringsdag, och en rad som delas
 * är en enda mängd för hela gruppen. Samma vara hos samma köpare blir en rad, med mängderna ihopslagna. Det som ingen bär hamnar hos ingen
 * (köpare null). Extra mängd på en vara (till exempel kaffe) köps av varans ansvariga.
 */
export function handlingslista(data: Matdata & { klart: readonly InkopKlart[]; handvaror?: readonly Inkopsvara[] }, dagar: readonly Matdag[], personer: readonly string[]): Handlarad[] {
  const finns = new Set(dagar.map((d) => d.dag))
  const vandringsdagar = dagar.filter((d) => !d.reserv).length
  const ratter = new Map(data.ratter.map((r) => [r.id, r]))
  const varor = new Map(data.varor.map((v) => [v.id, v]))
  const samlingar = new Map<string, Samling>()
  const samling = (typ: Samling['typ'], id: string, kopare: string | null) => {
    const nyckel = `${kopare ?? ''}:${typ}:${id}`
    const s = samlingar.get(nyckel) ?? { typ, id, kopare, mangder: [], gram: 0, portioner: 0 }
    samlingar.set(nyckel, s)
    return s
  }

  const rader = [
    ...data.maltider.filter((m) => finns.has(m.dag)).map((m) => ({ ...m, turen: false, delas: false })),
    ...(data.turmat ?? []).map((m) => ({ ...m, turen: true })),
  ]
  for (const m of rader) {
    const ratt = ratter.get(m.ratt_id)
    if (!ratt) continue
    const atare = atareFor(m.id, data.atare, personer)
    if (atare.length === 0) continue
    const alla = m.turen ? turportioner(m, atare.length, vandringsdagar) : atare.length
    // Med Alla delar köper var och en som äter sin egen del, annars köper bäraren allt.
    for (const { barare: kopare, delasPa } of barandelar(m, atare)) {
      const n = alla / delasPa
      if (ratt.matprodukt_id) {
        samling('pase', ratt.id, kopare).portioner += n
        continue
      }
      for (const ing of data.ingredienser) {
        if (ing.ratt_id !== ratt.id || !varor.has(ing.vara_id)) continue
        const s = samling('vara', ing.vara_id, kopare)
        if (ing.mangd !== null && ing.enhet !== null) s.mangder.push({ mangd: ing.mangd * n, enhet: ing.enhet })
        else if (ing.gram_per_portion !== null) s.mangder.push({ mangd: ing.gram_per_portion * n, enhet: 'g' })
        s.gram += (ing.gram_per_portion ?? 0) * n
      }
    }
  }
  for (const v of data.varor) {
    if (v.extra_g <= 0) continue
    const s = samling('vara', v.id, v.ansvarig && personer.includes(v.ansvarig) ? v.ansvarig : null)
    s.mangder.push({ mangd: v.extra_g, enhet: 'g' })
    s.gram += v.extra_g
  }

  // Bockarna med mängden som bockades av. En bock utan sparad mängd (från före migreringen inkop_klart_mangd) gäller
  // vilken mängd som helst.
  const klart = new Map(data.klart.map((k) => [`${k.deltagare_id}:${k.vara_id ? 'vara' : 'pase'}:${k.vara_id ?? k.ratt_id}`, k]))
  const ut: Handlarad[] = []
  for (const [nyckel, s] of samlingar) {
    const k = s.kopare !== null ? klart.get(nyckel) : undefined
    const bock = k ? { mangd: k.mangd ?? null, hemifran: k.hemifran && personer.includes(k.hemifran) ? k.hemifran : null } : null
    /**
     * Avbockad när mängden är densamma som när raden bockades av. Annars mängden då. Den som tar med raden hemifrån
     * gör det med mängden då, och har mängden ökat behöver resten köpas.
     */
    const status = (mangd: string, aldre = false) => {
      if (bock === null) return { klart: false, andradFran: null, hemifranAv: null, hemifran: aldre }
      const hemifranAv = bock.hemifran
      if (bock.mangd === null) return { klart: true, andradFran: null, hemifranAv, hemifran: aldre || hemifranAv !== null }
      const e = efterKop(bock.mangd, mangd)
      // Räcker inte det som tas med hemifrån är raden att köpa till, och då inte hemifrån.
      return { klart: e.klart, andradFran: e.andradFran, kopTill: e.kopTill, kopt: e.kopTill ? bock.mangd : null, hemifranAv, hemifran: aldre || (hemifranAv !== null && e.klart) }
    }
    if (s.typ === 'pase') {
      const ratt = ratter.get(s.id)!
      const pase = ratt.matprodukt_id ? data.pasar.get(ratt.matprodukt_id) : undefined
      if (!pase) continue
      const pasar = antalPasar(s.portioner, 1, pase.portioner)
      const mangd = pasar === 1 ? '1 påse' : `${pasar} påsar`
      ut.push({
        nyckel,
        typ: 'pase',
        id: s.id,
        namn: ratt.namn,
        kopare: s.kopare,
        avdelning: 'friluft',
        avdelningVald: false,
        mangd,
        gram: pasar * pase.vikt_torr_g,
        pasar,
        matproduktId: pase.id,
        pase: pase.marke && pase.namn ? { marke: pase.marke, namn: pase.namn, svenskt_namn: pase.svenskt_namn ?? null } : undefined,
        ...status(mangd),
      })
      continue
    }
    const vara = varor.get(s.id)!
    const mangd = summeraMangder(s.mangder)
    ut.push({
      nyckel,
      typ: 'vara',
      id: s.id,
      namn: vara.namn,
      kopare: s.kopare,
      avdelning: avdelningFor(vara.namn, vara.avdelning),
      avdelningVald: !!vara.avdelning && arAvdelning(vara.avdelning),
      mangd,
      gram: s.gram,
      forpackningar: !!vara.varukatalog_id && /^\d+(,\d+)? st$/.test(mangd),
      ...status(mangd, vara.varifran === 'hemifran'),
    })
  }
  for (const v of data.handvaror ?? []) {
    const kopare = v.kopare && personer.includes(v.kopare) ? v.kopare : null
    const hemifranAv = v.hemifran && personer.includes(v.hemifran) ? v.hemifran : null
    ut.push({
      nyckel: `${kopare ?? ''}:hand:${v.id}`,
      typ: 'hand',
      id: v.id,
      namn: v.namn,
      kopare,
      avdelning: arAvdelning(v.avdelning) ? v.avdelning : 'ovrigt',
      avdelningVald: true,
      mangd: v.mangd ?? '',
      gram: 0,
      hemifran: hemifranAv !== null,
      hemifranAv,
      // En vara som tas med hemifrån är klar även när ingen köper den.
      klart: hemifranAv !== null || (kopare !== null && v.klar),
      andradFran: null,
    })
  }
  return ut
}

/** Raden är klar: köpt, eller någon tar med den hemifrån (även äldre varor som är märkta hemifrån utan namn). */
export function arAvklarad(r: Pick<Handlarad, 'klart' | 'hemifran'>): boolean {
  return r.klart || r.hemifran
}

export interface Handlagrupp {
  /** Deltagaren, eller null för det som ingen köper än. */
  kopare: string | null
  avdelningar: { avdelning: Avdelning; rader: Handlarad[] }[]
}

/**
 * Raderna grupperade per köpare i deltagarnas ordning, med det som ingen köper sist, och inom köparen per avdelning
 * i butikens ordning och varorna i bokstavsordning. En köpare som inte längre är med i turen hamnar före ingen.
 */
export function handlagrupper(rader: readonly Handlarad[], ordning: readonly string[]): Handlagrupp[] {
  const kopare = [...ordning]
  for (const r of rader) if (r.kopare !== null && !kopare.includes(r.kopare)) kopare.push(r.kopare)
  return [...kopare, null]
    .map((k) => {
      const egna = rader.filter((r) => r.kopare === k)
      const avdelningar = AVDELNINGAR.map(({ nyckel }) => ({
        avdelning: nyckel as Avdelning,
        rader: egna.filter((r) => r.avdelning === nyckel).sort((a, b) => a.namn.localeCompare(b.namn, 'sv')),
      })).filter((a) => a.rader.length > 0)
      return { kopare: k, avdelningar }
    })
    .filter((g) => g.avdelningar.length > 0)
}

/** En butiksavdelning i inköpslistan med raderna i den, för alla köpare. */
export interface Avdelningsgrupp {
  avdelning: Avdelning
  rader: Handlarad[]
}

/**
 * Inköpslistan efter butiksavdelning, i butikens ordning (AVDELNINGAR). Inom avdelningen står raderna i namnordning,
 * och samma vara hos flera köpare efter köparnas ordning i turen, med det som ingen köper sist.
 */
export function avdelningsgrupper(rader: readonly Handlarad[], ordning: readonly string[]): Avdelningsgrupp[] {
  const plats = (k: string | null) => (k === null ? Infinity : ordning.indexOf(k) === -1 ? ordning.length : ordning.indexOf(k))
  return AVDELNINGAR.map(({ nyckel }) => ({
    avdelning: nyckel as Avdelning,
    rader: rader.filter((r) => r.avdelning === nyckel).sort((a, b) => a.namn.localeCompare(b.namn, 'sv') || plats(a.kopare) - plats(b.kopare)),
  })).filter((g) => g.rader.length > 0)
}

/**
 * Det som står på en rad i inköpslistan: mängden nära namnet. En påse blir "Köp 15 påsar Krispig granola" med "16 behövs
 * till turen, 1 finns hemma" under, när köparen själv har påsar hemma (skafferiet är privat, så bara den egna listan
 * räknar av dem). En vara blir "Ris, 400 g", och en butiksvara i förpackningar "4 st Marabou Daim Mini 200 g". hemma är påsarna man själv har hemma, eller null för andras rader.
 */
export function kopradtext(rad: Pick<Handlarad, 'typ' | 'namn' | 'mangd' | 'pasar' | 'pase' | 'forpackningar'>, hemma: number | null): { rubrik: string; under: string | null } {
  if (rad.forpackningar) return { rubrik: `${hallIhop(rad.mangd)} ${rad.namn}`, under: null }
  if (rad.typ !== 'pase') return { rubrik: rad.mangd ? `${rad.namn}, ${hallIhop(rad.mangd)}` : rad.namn, under: null }
  const namn = rad.pase ? rad.pase.svenskt_namn || rad.pase.namn : rad.namn
  const behovs = rad.pasar ?? 0
  if (behovs <= 0) return { rubrik: namn, under: null }
  const har = Math.min(Math.max(0, hemma ?? 0), behovs)
  const kop = behovs - har
  const pasar = (n: number) => hallIhop(`${n} ${n === 1 ? 'påse' : 'påsar'}`)
  if (har === 0) return { rubrik: `Köp ${pasar(kop)} ${namn}`, under: null }
  if (kop === 0) return { rubrik: namn, under: behovs === 1 ? 'Du har den hemma' : `Du har alla ${behovs} hemma` }
  return { rubrik: `Köp ${pasar(kop)} ${namn}`, under: `${behovs} behövs till turen, ${har} finns hemma` }
}

// ─── Matvikten ───────────────────────────────────────────────────────────────

export interface Matvikt {
  /** Det varje deltagare bär, i gram. Samma som det hen köper: hela påsar och varornas vikt. */
  perBarare: Map<string, number>
  /** Det som ingen bär än, i gram. */
  inteFordelat: number
  /** All mat till personerna, i gram. Hundarnas egen mat räknas inte. */
  totalt: number
}

/**
 * Matvikten per bärare, räknad på samma sätt som handlingslistan: var och en bär det hen köper, i hela påsar och
 * i så många portioner som det är personer som äter. Det som ingen bär står för sig. Varor utan vikt väger noll.
 */
export function matviktPerBarare(data: Matdata, dagar: readonly Matdag[], personer: readonly string[]): Matvikt {
  const perBarare = new Map<string, number>()
  let inteFordelat = 0
  for (const r of handlingslista({ ...data, klart: [] }, dagar, personer)) {
    if (r.gram <= 0) continue
    if (r.kopare === null) inteFordelat += r.gram
    else perBarare.set(r.kopare, (perBarare.get(r.kopare) ?? 0) + r.gram)
  }
  const buret = [...perBarare.values()].reduce((s, g) => s + g, 0)
  return { perBarare, inteFordelat, totalt: buret + inteFordelat }
}

/** Maten en deltagare bär vid start, för startvikten. */
export interface Deltagarmat {
  /** All mat i gram, också den egna delen av det som ingen bär än. */
  gram: number
  /** Den egna delen av det som ingen bär än, i gram. Ingår i gram. */
  andel: number
  /** Rader i matplanen utan vikt: de man bär, och de som ingen bär än. */
  saknas: number
  /** Hur många av dem som ingen bär än. */
  andelSaknas: number
}

/**
 * Maten varje deltagare bär vid start: det hen bär enligt matplanen, plus en andel av det som ingen bär ännu, efter
 * deltagarnas matandelar. Hundarnas egen mat räknas som i matvikter. Packning, Översikt, Vem bär maten och utskriften
 * använder alla den här, så att startvikten är samma tal överallt.
 */
export function matviktPerDeltagare(data: Matdata, matdeltagare: Deltagare[], dagar: readonly Matdag[]): Map<string, Deltagarmat> {
  const personIds = matdeltagare.filter((d) => d.typ === 'person').map((d) => d.id)
  const { perBarare, inteFordelat } = matviktPerBarare(data, dagar, personIds)
  const rest = matvikter(inteFordelat, matdeltagare, dagar.length)
  const andelar = matandelar(matdeltagare)
  const vandringsdagar = dagar.filter((d) => !d.reserv).length
  const utanVikt = (r: Barrad) => barradVikt(r, data, personIds, vandringsdagar).saknas
  const luckor = vemBarVad(data, dagar, personIds).filter((r) => r.barsAv !== null && utanVikt(r))
  const luckorUtanBarare = ingenBar(data, dagar).filter(utanVikt).length
  return new Map(
    matdeltagare.map((d) => {
      const del = andelar.get(d.id) ?? 0
      const andelSaknas = del > 0 ? luckorUtanBarare : 0
      return [
        d.id,
        {
          gram: (perBarare.get(d.id) ?? 0) + (rest.get(d.id) ?? 0),
          andel: inteFordelat * del,
          saknas: luckor.filter((r) => r.barsAv === d.id).length + andelSaknas,
          andelSaknas,
        },
      ]
    }),
  )
}

/** Något som har bockats av som köpt men som inte längre finns i listan, för att rätten är borta eller bäraren bytt. */
export interface Onodigt {
  nyckel: string
  typ: 'vara' | 'pase'
  /** Varans id, eller rättens id för en påse. */
  id: string
  namn: string
  /** Den som köpte. */
  kopare: string
  /** Mängden som köptes, när den är känd. */
  mangd: string | null
}

/**
 * Det som har bockats av men inte behövs längre: bockar i inkop_klart som inte hör till någon rad i inköpslistan, till
 * exempel när rätten har tagits bort ur måltiden eller någon annan bär den nu. Bara personer som finns i turen.
 */
export function onodigaKop(data: Pick<Matdata, 'ratter' | 'varor' | 'pasar'> & { klart: readonly InkopKlart[] }, rader: readonly Pick<Handlarad, 'nyckel'>[], personer: readonly string[]): Onodigt[] {
  const finns = new Set(rader.map((r) => r.nyckel))
  return data.klart.flatMap((k) => {
    const typ = k.vara_id ? ('vara' as const) : ('pase' as const)
    const id = (k.vara_id ?? k.ratt_id)!
    const nyckel = `${k.deltagare_id}:${typ}:${id}`
    if (finns.has(nyckel) || !personer.includes(k.deltagare_id)) return []
    const ratt = typ === 'pase' ? data.ratter.find((r) => r.id === id) : undefined
    const pase = ratt?.matprodukt_id ? data.pasar.get(ratt.matprodukt_id) : undefined
    const namn = typ === 'vara' ? data.varor.find((v) => v.id === id)?.namn : pase ? pase.namn : ratt?.namn
    return namn ? [{ nyckel, typ, id, namn, kopare: k.deltagare_id, mangd: k.mangd ?? null }] : []
  })
}

/**
 * Räknaren i inköpslistan för raderna som visas: allt som ska köpas, också det som ingen köper än, och hur många av
 * dem som är köpta eller tas med hemifrån. Fliken visar samma räkning som det som är kvar (totalt - klara).
 */
export function inkopsraknare(rader: readonly Pick<Handlarad, 'klart' | 'hemifran'>[]): { klara: number; totalt: number } {
  return { klara: rader.filter(arAvklarad).length, totalt: rader.length }
}

/** Texten under en rad som någon tar med hemifrån: "Ebba tar med hemifrån", eller "Tas med hemifrån" utan namn. */
export function hemifranText(hemifranAv: string | null, namn: string | null): string {
  return hemifranAv && namn ? `${namn} tar med hemifrån` : 'Tas med hemifrån'
}

/** Raderna som är kvar att ordna, och de som är köpta eller tas med hemifrån och ligger ihopfällda längst ner. */
export function delaKlara<T extends Pick<Handlarad, 'klart' | 'hemifran'>>(rader: readonly T[], liggerKvar: (rad: T) => boolean = () => false): { kvar: T[]; klara: T[] } {
  const klar = (r: T) => arAvklarad(r) && !liggerKvar(r)
  return { kvar: rader.filter((r) => !klar(r)), klara: rader.filter(klar) }
}
