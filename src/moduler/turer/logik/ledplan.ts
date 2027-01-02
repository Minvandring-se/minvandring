// Planera efter en led: delar upp en sträcka av leden på dagar, efter var man helst sover. Bygger på vägen ur
// kartlagret (ledvag.ts) och det som är skrivet för hand om lederna (ledfakta.ts). I turen sparas bara namn, km,
// boende och ledens namn. Linjen på kartan räknas fram igen av ledlinjer. Rena funktioner utan databas och nät.
import { arPlanerad, arVila, kmFran, kmText, MAX_KM, MAX_TEXT, type Etappdag } from '@/moduler/turer/logik/etapper'
import { BORJAN, BORJAR_I, LEDFAKTA, SLUT, type Lage, type Omrade } from '@/moduler/turer/logik/ledfakta'
import type { Ledvag } from '@/moduler/turer/logik/ledvag'
import { avstandKm, type Dagslage, type Dagslinje, type Punkt } from '@/moduler/turer/logik/karta'
import type { Boende, Etapp, Tur } from '@/lib/typer'

export type Sovval = 'stuga' | 'talt' | 'blandat'

/** Turens dagar går till 30, som i databasen. */
export const MAX_DAGAR = 30
/** Det man får veta om en led som går i en runda eller har många grenar. */
export const DELAS_INTE = 'Leden har flera vägar, så den går inte att dela upp på dagar åt er. Skriv var ni börjar och slutar varje dag, så hittar appen vägen emellan.'
/** Så långt från en plats kan man vara och ändå vara "vid" den. */
const VID_KM = 1

/** Ett ställe på leden. pos är läget på kartans linje, km hur långt man har gått dit. De skiljer sig efter en båt. */
export interface Ledstalle {
  id: string
  /** Kort namn, till exempel Såmmarlappa. */
  ort: string
  /** Hela namnet, till exempel Såmmarlappa Fjällstuga. */
  namn: string
  sort: 'ande' | 'stuga' | 'annat' | 'talt' | 'vindskydd' | 'fri'
  pos: number
  km: number
}

/** Något på vägen som man behöver veta: en båt, en buss eller en bit som kartan saknar. */
export interface Hinder {
  pos: number
  text: string
  lank: string | null
}

export interface Ledplan {
  led: string
  linje: Punkt[]
  /** Läget för varje punkt i linjen. */
  pos: number[]
  slut: number
  /** Hur långt man går från början till ett läge, utan båt och buss. */
  gangKm: (pos: number) => number
  /** Ändarna och platserna att sova på, i ordning. */
  stallen: Ledstalle[]
  hinder: Hinder[]
  omraden: { omrade: Omrade; fran: number; till: number }[]
  /** Texterna om ledens delar, från det lägsta läget till det högsta. */
  texter: { fran: string; till: string; franPos: number; tillPos: number; text: string }[]
  /** Leden är en runda som är så här lång, och linjen är två varv. */
  varv?: number
  /** Linjen går från kartdatans slut till dess början. */
  vand: boolean
  /** En mening om hur säkra avstånden är. */
  avstandstext: string
  /** Namngivna ställen, för att säga var ett eget tältställe ligger. fast är de man kan sova på. */
  kanda: { ort: string; pos: number; fast: boolean }[]
}

/** "STF Såmmarlappa Fjällstuga" blir "Såmmarlappa". Blir inget kvar står hela namnet. */
export function ortnamn(namn: string): string {
  const kort = namn
    .replace(/^(STF|Fjällstuga|Vindskydd|Tältplats)\s+/i, '')
    .replace(/\s+(fjällstug(a|an|or|orna)|fjällstation(en)?|mountain (cabin|hut)|vindskydd|tältplats)$/i, '')
    .trim()
  if (!kort) return namn
  // "Sylarnas Fjällstation" ligger vid Sylarna.
  return /s\s+\S+$/.test(namn) ? kort.replace(/(n|na)s$/, '$1') : kort
}

/** Namnet på orten vid en av ledens ändar, ur public/osm/namn. */
export interface Andnamn {
  namn: string
  punkt: Punkt
}

/** Engelska ord i kartdatans namn på svenska. Ett namn som bara säger vad det är räknas som inget namn. */
function svensktNamn(namn: string | null): string | null {
  const n = namn
    ?.replace(/\bcamp ?site$/i, 'tältplats')
    .replace(/\bwind ?shelter$/i, 'vindskydd')
    .trim()
  return !n || /^(tältplats|vindskydd|camping|raststuga|stuga)$/i.test(n) ? null : n
}

/** Uppställningsplatser för husbilar är inga tältplatser. */
export const HUSBIL = /ställplats|husbil/i

/** Raststugor och rastskydd är till för pauser och nödfall, och föreslås aldrig som sovplats. */
export const RASTSTUGA = /rastskydd|raststug|rasthytt|spårtorg/i

function helKm(km: number): string {
  return km < 10 ? kmText(Math.max(0.5, Math.round(km * 2) / 2)) : kmText(Math.round(km))
}

function hittaLage(vag: Ledvag, lage: Lage): number | null {
  const bas = lage.vid === BORJAN ? 0 : lage.vid === SLUT ? vag.langd : vag.platser.find((p) => p.namn?.toLowerCase() === lage.vid.toLowerCase())?.km
  return bas === undefined ? null : Math.min(vag.langd, Math.max(0, bas + (lage.km ?? 0)))
}

/** Lägena i ledens fakta som inte går att hitta på leden, till exempel för att en stuga har bytt namn i kartdatan. */
export function saknadeLagen(led: string, vag: Ledvag): string[] {
  const f = LEDFAKTA[led]
  if (!f) return []
  return [...(f.platser ?? []).map((p) => p.pa), ...[...(f.transporter ?? []), ...(f.omraden ?? []), ...(f.texter ?? [])].flatMap((t) => [t.fran, t.till])]
    .filter((l) => hittaLage(vag, l) === null)
    .map((l) => l.vid)
}

/** Närmaste kända stället. Något med en sovplats får ligga upp till 8 km bort innan en topp eller bäck går före. */
function narmaste(kanda: readonly { ort: string; pos: number; fast: boolean }[], pos: number) {
  const pris = (k: (typeof kanda)[number]) => Math.abs(k.pos - pos) + (k.fast ? 0 : 8)
  return kanda.reduce<(typeof kanda)[number] | null>((b, k) => (b === null || pris(k) < pris(b) ? k : b), null)
}

/** Platsen där man börjar på en runda, ett ställe per varv. Tomt när orten inte ligger vid leden. */
function borjanPaRundan(vag: Ledvag, { namn, punkt }: Andnamn): Omit<Ledstalle, 'id' | 'km'>[] {
  let i = 0
  vag.linje.forEach((p, n) => (avstandKm(p, punkt) < avstandKm(vag.linje[i], punkt) ? (i = n) : null))
  const pos = vag.km[i] % vag.varv!
  return avstandKm(vag.linje[i], punkt) < 0.5 ? [pos, pos + vag.varv!].map((p) => ({ sort: 'ande', namn, ort: namn, pos: p })) : []
}

/** Ledens väg med platserna att sova på, båtarna och områdena med egna regler. */
export function skapaLedplan(led: string, vag: Ledvag, andnamn: readonly Andnamn[] = []): Ledplan {
  const fakta = Object.hasOwn(LEDFAKTA, led) ? LEDFAKTA[led] : undefined
  const vand = !!fakta?.vand
  const vandPos = (km: number) => (vand ? vag.langd - km : km)
  const strackor = <T extends { fran: Lage; till: Lage }>(lista: readonly T[] = []) =>
    lista.flatMap((sak) => {
      const a = hittaLage(vag, sak.fran)
      const b = hittaLage(vag, sak.till)
      return a === null || b === null ? [] : [{ sak, fran: Math.min(vandPos(a), vandPos(b)), till: Math.max(vandPos(a), vandPos(b)) }]
    })
  const transporter = strackor(fakta?.transporter)
  const gangKm = (pos: number) => pos - transporter.reduce((s, t) => s + Math.max(0, Math.min(pos, t.till) - t.fran), 0)

  const iBaten = (pos: number) => transporter.some((t) => pos > t.fran + 0.1 && pos < t.till - 0.1)
  const platser = vag.platser.map((p) => ({ ...p, namn: svensktNamn(p.namn), pos: vandPos(p.km) })).filter((p) => !iBaten(p.pos))
  const namngivna = platser.filter((p) => p.namn && !RASTSTUGA.test(p.namn) && !HUSBIL.test(p.namn))
  const kandidater: Omit<Ledstalle, 'id' | 'km'>[] = []
  const laggTill = (sort: Ledstalle['sort'], namn: string, ort: string, pos: number) => {
    // Samma sorts ställe intill ett annat är samma plats, till exempel flera tältplatser vid en stuga.
    if (kandidater.some((k) => k.sort === sort && (Math.abs(k.pos - pos) < VID_KM || (k.ort === ort && Math.abs(k.pos - pos) < 3)))) return
    kandidater.push({ sort, namn, ort, pos })
  }
  for (const p of fakta?.platser ?? []) {
    const km = hittaLage(vag, p.pa)
    if (km !== null) laggTill('annat', p.namn, p.namn.replace(/^Kyrkans fjällgård |s stugby$| Wärdshus$/g, ''), vandPos(km))
  }
  // De med eget namn först, så att de går före en namnlös på samma ställe.
  for (const p of namngivna) {
    const sort = p.sort === 'stuga' || p.sort === 'obemannad' ? 'stuga' : p.sort === 'talt' || p.sort === 'vindskydd' ? p.sort : null
    if (sort) laggTill(sort, p.namn!, ortnamn(p.namn!), p.pos)
  }
  // Det man säger var något är med: helst en sovplats med namn, annars det namngivna som ligger närmast, som en topp.
  const kanda = [
    ...kandidater.map((k) => ({ ort: k.ort, pos: k.pos, fast: true })),
    ...namngivna.map((p) => ({ ort: ortnamn(p.namn!), pos: p.pos, fast: false })),
  ]
  for (const p of platser) {
    if (p.namn || (p.sort !== 'talt' && p.sort !== 'vindskydd')) continue
    const pos = p.pos
    const nara = narmaste(kanda, pos)
    const vad = p.sort === 'talt' ? 'Tältplats' : 'Vindskydd'
    const d = nara ? Math.abs(nara.pos - pos) : null
    const namn = !nara || d === null ? `${vad} ${helKm(pos)} från början` : d <= VID_KM ? `${vad} vid ${nara.ort}` : `${vad} ${helKm(d)} från ${nara.ort}`
    laggTill(p.sort, namn, namn, pos)
  }
  const namnPaAnde = (pos: number, egen: string | undefined, vaderstreck: string) => {
    if (egen) return egen
    const nara = namngivna.map((p) => ({ namn: ortnamn(p.namn!), d: Math.abs(p.pos - pos) })).sort((a, b) => a.d - b.d)[0]
    if (nara && nara.d <= 2) return nara.namn
    const punkt = pos === vandPos(0) ? vag.linje[0] : vag.linje[vag.linje.length - 1]
    // En ort med eget namn intill änden, om kartan inte har ändrats sedan namnen togs fram.
    return andnamn.find((a) => avstandKm(a.punkt, punkt) < 0.5)?.namn ?? vaderstreck
  }
  const [forst, sist] = [vag.linje[0], vag.linje[vag.linje.length - 1]]
  const lodrat = Math.abs(forst[1] - sist[1]) * 2 >= Math.abs(forst[0] - sist[0])
  const strackNamn = lodrat ? ['Ledens norra ände', 'Ledens södra ände'] : ['Ledens västra ände', 'Ledens östra ände']
  const namn = [namnPaAnde(vandPos(0), fakta?.borjan, strackNamn[0]), namnPaAnde(vandPos(vag.langd), fakta?.slut, strackNamn[1])]
  if (vand) namn.reverse()
  if (namn[0] === namn[1]) namn.splice(0, 2, ...(vand ? strackNamn.toReversed() : strackNamn))
  // En runda har inga ändar, men en lokal led har en ort där man kan börja, och den passeras en gång per varv.
  const andar: Omit<Ledstalle, 'id' | 'km'>[] = vag.varv ? andnamn.slice(0, 1).flatMap((a) => borjanPaRundan(vag, a)) : [
    { sort: 'ande', namn: namn[0], ort: namn[0], pos: 0 },
    { sort: 'ande', namn: namn[1], ort: namn[1], pos: vag.langd },
  ]
  return {
    led,
    linje: vand ? vag.linje.toReversed() : vag.linje,
    pos: vand ? vag.km.toReversed().map(vandPos) : vag.km,
    slut: vag.langd,
    gangKm,
    stallen: [...andar.slice(0, 1), ...kandidater, ...andar.slice(1)].sort((a, b) => a.pos - b.pos).map((k, i) => ({ ...k, id: String(i), km: gangKm(k.pos) })),
    hinder: [
      ...transporter.map((t) => ({ pos: (t.fran + t.till) / 2, text: t.sak.text, lank: t.sak.lank })),
      ...vag.glapp
        .filter((g) => !transporter.some((t) => vandPos(g.km) >= t.fran && vandPos(g.km) <= t.till))
        .map((g) => ({ pos: vandPos(g.km), text: `Kartan saknar en bit av leden här, ungefär ${helKm(g.langd)} fågelvägen. Räkna med att dagen blir längre.`, lank: null })),
    ].sort((a, b) => a.pos - b.pos),
    omraden: strackor(fakta?.omraden).map(({ sak, fran, till }) => ({ omrade: sak, fran, till })),
    texter: strackor(fakta?.texter).map(({ sak, fran, till }) => {
      const [forst, sist] = vand ? [sak.till, sak.fran] : [sak.fran, sak.till]
      const ort = (l: Lage, pos: number) => (l.vid === BORJAN || l.vid === SLUT ? (pos < vag.langd / 2 ? namn[0] : namn[1]) : (kandidater.find((k) => Math.abs(k.pos - pos) < 0.1)?.ort ?? ortnamn(l.vid)))
      return { fran: ort(forst, fran), till: ort(sist, till), franPos: fran, tillPos: till, text: sak.text }
    }),
    vand,
    ...(vag.varv && { varv: vag.varv }),
    avstandstext: !fakta
      ? 'Avstånden är uträknade ur kartan och inte jämförda med någon annan källa.'
      : fakta.baraLangden
        ? `Avstånden är uträknade ur kartan. Ledens hela längd är jämförd med ${fakta.jamfordMed}, men inte varje etapp.`
        : `Avstånden är uträknade ur kartan och jämförda med ${fakta.jamfordMed}. De kan skilja någon kilometer från skyltarna.`,
    kanda: [...andar.map((a) => ({ ort: a.ort, pos: a.pos, fast: true })), ...kanda],
  }
}

/** Ställena man kan börja och sluta på: ändarna och det som har ett eget namn. */
export function startstallen(plan: Ledplan): Ledstalle[] {
  const ut: Ledstalle[] = []
  // I en runda räcker det första varvet.
  const { varv } = plan
  // Ändarna och stugorna först, så att de går före en tältplats eller ett vindskydd på samma ställe.
  const ordning = (s: Ledstalle) => (s.sort === 'ande' ? 0 : s.sort === 'annat' || s.sort === 'stuga' ? 1 : 2)
  for (const s of plan.stallen.toSorted((a, b) => ordning(a) - ordning(b))) {
    if (varv && s.pos >= varv - 0.01) continue
    if (/^(Tältplats|Vindskydd) /.test(s.namn)) continue
    if (ut.some((u) => (u.ort === s.ort && Math.abs(u.pos - s.pos) < 3) || (ordning(s) === 2 && Math.abs(u.pos - s.pos) < VID_KM))) continue
    ut.push(s)
  }
  return ut.sort((a, b) => a.pos - b.pos)
}

/** Samma ställe ett varv bort i en runda, eller stället självt. */
function varvet(plan: Ledplan, s: Ledstalle, bortom: number): Ledstalle {
  return plan.stallen.find((x) => x.namn === s.namn && x.sort === s.sort && Math.abs(x.pos - s.pos - bortom) < 0.01) ?? s
}

/** Hela leden: från ena änden till den andra, eller ett varv runt från turens startpunkt eller där de flesta börjar. */
export function helaLeden(plan: Ledplan, startpunkt: string | null = null): Stracka {
  const stallen = startstallen(plan)
  // En runda utan namngivna ställen börjar där linjen börjar.
  if (stallen.length === 0) {
    const stalle = (pos: number): Ledstalle => ({ id: `fri:${pos}`, ort: '', namn: '', sort: 'fri', pos, km: plan.gangKm(pos) })
    return { start: stalle(0), slut: stalle(plan.varv ?? plan.slut) }
  }
  const vid = [startpunkt, BORJAR_I[plan.led]].flatMap((n) => stallen.filter((s) => !!n && s.ort.toLowerCase() === n.trim().toLowerCase()))
  return plan.varv ? varvetFran(plan, vid[0] ?? stallen.find((s) => s.sort === 'ande') ?? stallen[0], 1) : { start: stallen[0], slut: stallen[stallen.length - 1] }
}

/** Ett helt varv från ett ställe, åt det håll man går. */
export function varvetFran(plan: Ledplan, start: Ledstalle, riktning: 1 | -1): Stracka {
  const varv = plan.varv ?? 0
  const forsta = start.pos >= varv ? varvet(plan, start, -varv) : start
  const andra = varvet(plan, forsta, varv)
  return riktning === 1 ? { start: forsta, slut: andra } : { start: andra, slut: forsta }
}

/** Ställena man kan sluta på när man går från start. I en runda är det sista stället starten igen, efter ett helt varv. */
export function slutstallen(plan: Ledplan, start: Ledstalle, riktning: 1 | -1): Ledstalle[] {
  const { varv } = plan
  if (!varv) return startstallen(plan)
  const [fran, runt] = [start, varvetFran(plan, start, riktning).slut]
  return [
    ...startstallen(plan)
      .flatMap((s) => [s, varvet(plan, s, varv)])
      .filter((s) => mellan(s.pos, fran.pos, runt.pos) && s.ort !== start.ort)
      .sort((a, b) => (a.pos - b.pos) * riktning),
    runt,
  ]
}

/** Sträckan man valde, i den riktning man går. */
export interface Stracka {
  start: Ledstalle
  slut: Ledstalle
}

export function strackKm(s: Stracka): number {
  return Math.abs(s.slut.km - s.start.km)
}

/** Dagarna som föreslås från början: turens om de ger rimliga dagar, annars ungefär 15 km om dagen, som i Hitta. */
export function forvaldaDagar(km: number, turensDagar: number | null): number {
  if (turensDagar && turensDagar <= MAX_DAGAR) {
    const snitt = km / turensDagar
    if (turensDagar === 1 ? snitt <= 25 : snitt >= 8 && snitt <= 22) return turensDagar
  }
  return Math.min(MAX_DAGAR, Math.max(1, Math.round(Math.round(km) / 15)))
}

/** Hur gärna man sover på ett ställe. Lägre är bättre. Skalan är densamma som för hur ojämn en dag blir. */
const VIKT: Record<Sovval, Record<Ledstalle['sort'], number>> = {
  stuga: { ande: 0, stuga: 0, annat: 0.02, vindskydd: 0.9, talt: 0.7, fri: 1 },
  talt: { ande: 0, talt: 0, vindskydd: 0.15, fri: 0.12, stuga: 0.8, annat: 0.8 },
  blandat: { ande: 0, stuga: 0, annat: 0, talt: 0.05, vindskydd: 0.2, fri: 0.35 },
}

/** Ett eget tältställe på leden, med namnet efter det senaste stället man passerade. */
export function egetTaltstalle(plan: Ledplan, stracka: Stracka, pos: number): Ledstalle {
  const framat = stracka.slut.pos >= stracka.start.pos
  const senast = narmaste(plan.kanda.filter((k) => (framat ? k.pos <= pos : k.pos >= pos)), pos) ?? { ...stracka.start, fast: true }
  const d = Math.abs(plan.gangKm(pos) - plan.gangKm(senast.pos))
  const namn = d < 0.5 ? `Tält vid ${senast.ort}` : `Tält ${helKm(d)} efter ${senast.ort}`
  return { id: `fri-${pos.toFixed(1)}`, ort: namn, namn, sort: 'fri', pos, km: plan.gangKm(pos) }
}

function mellan(x: number, a: number, b: number): boolean {
  return x > Math.min(a, b) && x < Math.max(a, b)
}

function farTaltaFritt(plan: Ledplan, pos: number): boolean {
  return !plan.omraden.some((o) => o.omrade.baraAnvisat && pos >= o.fran && pos <= o.till)
}

/**
 * Nätterna som ger jämna dagar på ställen man helst sover på. Det finns alltid en natt mindre än dagar. Går det inte
 * att dela sträckan på så många dagar blir nätterna färre.
 */
export function foreslaNatter(plan: Ledplan, stracka: Stracka, dagar: number, sovval: Sovval): Ledstalle[] {
  const { start, slut } = stracka
  if (dagar <= 1 || start.pos === slut.pos) return []
  const riktning = slut.pos > start.pos ? 1 : -1
  const snitt = strackKm(stracka) / dagar
  const fria: Ledstalle[] = []
  for (let p = start.pos + riktning; mellan(p, start.pos, slut.pos); p += riktning) if (farTaltaFritt(plan, p)) fria.push(egetTaltstalle(plan, stracka, p))
  const noder = [
    ...plan.stallen.filter((s) => s.sort !== 'ande' && mellan(s.pos, start.pos, slut.pos) && Math.min(Math.abs(s.km - start.km), Math.abs(s.km - slut.km)) >= 1),
    ...fria,
  ].sort((a, b) => (a.pos - b.pos) * riktning)
  const natter = Math.min(dagar - 1, noder.length)
  // Dagar över 25 km kostar extra, så att en lång dag hellre delas med en natt i tält.
  const ojamn = (a: Ledstalle, b: Ledstalle) => {
    const km = Math.abs(b.km - a.km)
    return ((km - snitt) / snitt) ** 2 + (Math.max(0, km - 25) / 8) ** 2
  }
  // bast[n][i] är det lägsta priset för att sova natt n + 1 på nod i.
  let bast = noder.map((n) => ojamn(start, n) + VIKT[sovval][n.sort])
  const fore: number[][] = []
  for (let n = 1; n < natter; n++) {
    const rad = noder.map(() => -1)
    const ny = noder.map((nod, i) => {
      let lagst = Infinity
      for (let j = 0; j < i; j++) {
        const pris = bast[j] + ojamn(noder[j], nod)
        if (pris < lagst) [lagst, rad[i]] = [pris, j]
      }
      return lagst + VIKT[sovval][nod.sort]
    })
    fore.push(rad)
    bast = ny
  }
  let sist = -1
  let lagst = Infinity
  bast.forEach((p, i) => {
    const pris = p + ojamn(noder[i], slut)
    if (pris < lagst) [lagst, sist] = [pris, i]
  })
  if (sist < 0) return []
  const ut = [noder[sist]]
  for (let n = fore.length - 1; n >= 0; n--) {
    sist = fore[n][sist]
    ut.unshift(noder[sist])
  }
  return ut
}

/** Byter en natt. Ligger den nya förbi nätterna efter delas resten av sträckan upp på nytt. */
export function bytNatt(plan: Ledplan, stracka: Stracka, natter: readonly Ledstalle[], index: number, ny: Ledstalle, sovval: Sovval): Ledstalle[] {
  const riktning = stracka.slut.pos > stracka.start.pos ? 1 : -1
  const fore = natter.slice(0, index)
  const efter = natter.slice(index + 1)
  if (efter.length === 0 || (efter[0].pos - ny.pos) * riktning > 0) return [...fore, ny, ...efter]
  return [...fore, ny, ...foreslaNatter(plan, { start: ny, slut: stracka.slut }, efter.length + 1, sovval)]
}

export interface Plandag {
  dag: number
  fran: Ledstalle
  till: Ledstalle
  km: number
  hinder: Hinder[]
  omraden: Omrade[]
}

/** Dagarna med nätterna emellan. */
export function plandagar(plan: Ledplan, stracka: Stracka, natter: readonly Ledstalle[]): Plandag[] {
  const punkter = [stracka.start, ...natter, stracka.slut]
  return punkter.slice(1).map((till, i) => {
    const fran = punkter[i]
    const [a, b] = [Math.min(fran.pos, till.pos), Math.max(fran.pos, till.pos)]
    return {
      dag: i + 1,
      fran,
      till,
      km: Math.round(Math.abs(till.km - fran.km) * 10) / 10,
      hinder: plan.hinder.filter((h) => h.pos > a && h.pos <= b),
      omraden: plan.omraden.filter((o) => o.fran < b && o.till > a).map((o) => o.omrade),
    }
  })
}

/**
 * Ställena man kan sova på en dag: från där dagen börjar och så långt man rimligen går, i ordning. Med det egna
 * tältstället som ligger bäst till för en jämn dag, om man får tälta fritt där.
 */
export function valForNatt(plan: Ledplan, stracka: Stracka, natter: readonly Ledstalle[], index: number): { stalle: Ledstalle; km: number }[] {
  const fran = index > 0 ? natter[index - 1] : stracka.start
  const vald = natter[index]
  const max = Math.max(30, Math.abs(vald.km - fran.km) + 5)
  const avstand = (s: Ledstalle) => Math.abs(s.km - fran.km)
  const lista = plan.stallen.filter((s) => s.sort !== 'ande' && mellan(s.pos, fran.pos, stracka.slut.pos) && avstand(s) >= 1 && avstand(s) <= max)
  if (vald.sort === 'fri') lista.push(vald)
  else {
    const riktning = stracka.slut.pos > stracka.start.pos ? 1 : -1
    const mal = strackKm({ start: fran, slut: stracka.slut }) / (natter.length - index + 1)
    let bast: Ledstalle | null = null
    for (let p = fran.pos + riktning; mellan(p, fran.pos, stracka.slut.pos); p += riktning) {
      if (!farTaltaFritt(plan, p)) continue
      const d = Math.abs(plan.gangKm(p) - fran.km)
      if (!bast || Math.abs(d - mal) < Math.abs(avstand(bast) - mal)) bast = egetTaltstalle(plan, stracka, p)
    }
    if (bast) lista.push(bast)
  }
  // Slutet på en av ledens egna etapper är inget ställe på kartan.
  if (!lista.some((s) => s.id === vald.id)) lista.push(vald)
  return lista.map((stalle) => ({ stalle, km: Math.round(avstand(stalle) * 10) / 10 })).sort((a, b) => a.km - b.km)
}

export function boendeFor(s: Ledstalle): Boende {
  return s.sort === 'stuga' ? 'stuga' : s.sort === 'talt' || s.sort === 'fri' ? 'talt' : 'annat'
}

export type Etapprad = Pick<Etapp, 'dag' | 'fran' | 'till' | 'natt' | 'boende' | 'bokad' | 'notering' | 'led'> & { km: number | null; linje: null }

/** Anteckningen kom från ett förslag och inte från någon i turen: bara texter om båtar, bussar och glapp. */
function arFranForslag(notering: string, plan: Ledplan): boolean {
  return plan.hinder.reduce((t, h) => t.replaceAll(h.text, ''), notering).trim() === ''
}

/**
 * Dagarna som rader att spara. De ersätter det som stod, utom egna anteckningar. Bokat blir obokat, eftersom det
 * gällde en annan plats, om inte övernattningen är densamma.
 */
export function etapprader(plan: Ledplan, dagar: readonly Plandag[], fore: readonly Etapp[]): Etapprad[] {
  return dagar.map((d, i) => {
    const gammal = fore.find((e) => e.dag === d.dag)
    const sista = i === dagar.length - 1
    const egen = gammal?.notering && !arFranForslag(gammal.notering, plan) ? gammal.notering : null
    const boende = sista ? 'ingen' : boendeFor(d.till)
    const natt = sista ? null : d.till.namn.slice(0, MAX_TEXT)
    return {
      dag: d.dag,
      fran: d.fran.ort.slice(0, MAX_TEXT),
      till: d.till.ort.slice(0, MAX_TEXT),
      km: d.km > 0 ? Math.min(MAX_KM, d.km) : null,
      natt,
      boende,
      bokad: !!gammal?.bokad && gammal.natt === natt && gammal.boende === boende,
      notering: egen ?? (d.hinder.length > 0 ? d.hinder.map((h) => h.text).join(' ').slice(0, 300) : null),
      led: plan.led,
      linje: null,
    }
  })
}

/** Dagarna i turen som har något ifyllt och byts ut av förslaget. */
export function bytsUt(dagar: number, fore: readonly Etapp[]): number[] {
  return fore.filter((e) => e.dag <= dagar && (arPlanerad(e) || !!e.linje)).map((e) => e.dag)
}

/**
 * Turens dagar efter förslaget. Hemkomsten flyttas bara när dagarna annars inte ryms i resan, och aldrig tidigare än
 * den är.
 */
export function nyaTurdagar(tur: Pick<Tur, 'avresa' | 'hemkomst'>, dagar: number): { dagar: number; hemkomst?: string } {
  if (!tur.avresa || !tur.hemkomst) return { dagar }
  const [ar, manad, dag] = tur.avresa.split('-').map(Number)
  const minst = new Date(Date.UTC(ar, manad - 1, dag + dagar - 1)).toISOString().slice(0, 10)
  return minst > tur.hemkomst ? { dagar, hemkomst: minst } : { dagar }
}

/** Läget dit man kommer när man går km från ett läge. */
function lageEfter(plan: Ledplan, fran: number, km: number, riktning: 1 | -1): number {
  let [a, b] = riktning === 1 ? [fran, plan.slut] : [0, fran]
  const mal = plan.gangKm(fran) + riktning * km
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2
    if (plan.gangKm(m) < mal) a = m
    else b = m
  }
  return (a + b) / 2
}

/** Linjen mellan två lägen, i den riktning man går, med hur långt från början varje punkt ligger. */
export function bitAvPlan(plan: Ledplan, fran: number, till: number): { linje: Punkt[]; km: number[] } {
  const [a, b] = [Math.min(fran, till), Math.max(fran, till)]
  const index = plan.pos.flatMap((p, i) => (p >= a - 0.05 && p <= b + 0.05 ? [i] : []))
  if (fran > till) index.reverse()
  return { linje: index.map((i) => plan.linje[i]), km: index.map((i) => Math.max(0, Math.abs(plan.pos[i] - fran))) }
}

/** Texterna om de delar av leden som dagen går längs, i den riktning man går. En kort bit av en del räknas inte. */
export function texterMellan(plan: Ledplan, fran: number, till: number): Dagslage['texter'] {
  const [a, b] = [Math.min(fran, till), Math.max(fran, till)]
  const med = plan.texter.filter((t) => {
    const gemensamt = Math.min(b, t.tillPos) - Math.max(a, t.franPos)
    return gemensamt > Math.min(0.35 * (t.tillPos - t.franPos), 0.5 * (b - a))
  })
  const ut = med.toSorted((x, y) => x.franPos - y.franPos).map(({ fran, till, text }) => ({ fran, till, text }))
  return fran <= till ? ut : ut.reverse().map((t) => ({ ...t, fran: t.till, till: t.fran }))
}

/** Namn i kartdatan som bara säger vad det är. */
export const INGEN_PLATS = /toilet|\b(water|drikkevann|drikkevannposten|table|bivouac|tents?|fireplace|grillplats|rastplats)\b/i

/** Platserna med eget namn mellan två lägen, i den riktning man går. Det som ligger intill dagens ändar är inte på vägen. */
export function passerarMellan(plan: Ledplan, fran: number, till: number): string[] {
  const [a, b] = [Math.min(fran, till), Math.max(fran, till)]
  const andar = plan.stallen.filter((s) => Math.abs(s.pos - a) < VID_KM || Math.abs(s.pos - b) < VID_KM).map((s) => s.ort)
  const med = startstallen(plan).filter((s) => s.sort !== 'ande' && s.pos >= a + VID_KM && s.pos <= b - VID_KM && !andar.includes(s.ort))
  const namn = (fran <= till ? med : med.reverse()).map((s) => (s.ort.startsWith(`${plan.led}, `) ? s.ort.slice(plan.led.length + 2) : s.ort))
  return [...new Set(namn)].filter((n) => !INGEN_PLATS.test(n))
}

/**
 * Linjerna på kartan för dagarna som är planerade efter leden, ur namnen och kilometrarna i etapperna. Namnen går
 * före kilometrarna. En dag vars plats inte finns på leden hamnar så långt från dagens början som kilometrarna säger. En dag som inte går att lägga
 * ut hoppas över. Linjerna visas bara och får aldrig sparas i turen.
 */
export function ledlinjerForDagar(plan: Ledplan, dagar: readonly Etappdag[]): Dagslinje[] {
  const lagen = (namn: string | null | undefined) => {
    const n = namn?.trim().toLowerCase()
    return n ? plan.stallen.filter((s) => s.ort.toLowerCase() === n || s.namn.toLowerCase() === n).map((s) => s.pos) : []
  }
  const prova = (riktning: 1 | -1) => {
    const linjer: Dagslinje[] = []
    let traffar = 0
    let forra: { till: string | null; pos: number } | null = null
    for (const d of dagar) {
      const e = d.etapp
      // Nästa dag börjar där man var innan man stannade kvar.
      if (arVila(e)) continue
      if (!e || e.led !== plan.led || e.linje) {
        forra = null
        continue
      }
      // I en runda finns varje ställe två gånger, och då börjar man så att det finns led kvar åt det håll man går.
      const start: number | undefined = forra && forra.till === e.fran ? forra.pos : lagen(e.fran).at(riktning === 1 || !plan.varv ? 0 : -1)
      if (start === undefined) {
        forra = null
        continue
      }
      const km = kmFran(e.km)
      const vantat: number | null = km === null ? null : lageEfter(plan, start, km, riktning)
      const framfor: number[] = [...lagen(e.till), ...lagen(e.natt)].filter((p) => (p - start) * riktning > 0)
      const narmast: number | undefined = framfor.sort((a, b) => Math.abs(a - (vantat ?? start)) - Math.abs(b - (vantat ?? start)))[0]
      const stammer: boolean = narmast !== undefined && (km === null || Math.abs(Math.abs(plan.gangKm(narmast) - plan.gangKm(start)) - km) <= Math.max(3, km * 0.3))
      // En plats på leden går före kilometrarna. Annars flyttar ett enda felskrivet tal alla dagar efter.
      const slut: number | null = narmast ?? vantat
      if (slut === null) {
        forra = null
        continue
      }
      if (stammer) traffar++
      const { linje, km: punktKm } = bitAvPlan(plan, start, slut)
      const vagKm = (pos: number) => (plan.vand ? plan.slut - pos : pos)
      const lage: Dagslage = { led: plan.led, langd: plan.slut, fran: vagKm(start), till: vagKm(slut), km: punktKm, texter: texterMellan(plan, start, slut), passerar: passerarMellan(plan, start, slut) }
      if (linje.length >= 2) linjer.push({ dag: d, linje, efterLed: true, lage, ...(!stammer && { gissad: narmast === undefined ? ('km' as const) : ('namn' as const) }) })
      forra = { till: e.till, pos: slut }
    }
    return { linjer, traffar }
  }
  const fram = prova(1)
  const bak = prova(-1)
  return bak.traffar > fram.traffar ? bak.linjer : fram.linjer
}
