// Etappvyn: kartan där leden ritas upp och dagarna går att trycka på, höjdkurvan och texterna runt den. Rena
// funktioner utan karta och nät.
import { arPlanerad, arVila, kmText, type Etappdag, type Etappsumma } from '@/moduler/turer/logik/etapper'
import { avstandKm, kmLangs, omrade, type Dagslinje, type Punkt } from '@/moduler/turer/logik/karta'
import { LEDFAKTA } from '@/moduler/turer/logik/ledfakta'
import { ledtext } from '@/moduler/turer/logik/ledtexter'
import { helaProfilen, type Hojdprofil } from '@/moduler/turer/logik/ledhojd'
import { uppraknade } from '@/lib/texter'
import type { Boende } from '@/lib/typer'

/** Punkten en bit in på dagens linje, där andel går från 0 till 1. */
export function punktPaDagen({ linje, lage, vag }: Pick<Dagslinje, 'linje' | 'lage' | 'vag'>, andel: number): Punkt {
  const km = lage?.km ?? vag?.km ?? kmLangs(linje)
  const mal = Math.min(1, Math.max(0, andel)) * km[km.length - 1]
  const i = Math.max(1, km.findIndex((k) => k >= mal))
  const [a, b] = [linje[i - 1], linje[i]]
  const t = km[i] === km[i - 1] ? 0 : (mal - km[i - 1]) / (km[i] - km[i - 1])
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
}

/** Halva siffrans storlek med kanten, och luften mellan den och namnet, i px. */
const SIFFRA = 20
const LUFT = 4
const RADHOJD = 18

/**
 * Sidan om siffran där varje platsnamn står, så att det inte hamnar på en annan siffra, ett annat namn eller leden.
 * null när namnet krockar med något på båda sidorna, och då visas bara siffran.
 */
export function namnsidor(marken: readonly { x: number; y: number; bredd: number }[], led: readonly { x: number; y: number }[], ruta: number): ('hoger' | 'vanster' | null)[] {
  const upptaget: { x0: number; x1: number; y: number }[] = []
  return marken.map((m, i) => {
    if (m.bredd === 0) return null
    const sidor = (['hoger', 'vanster'] as const).map((sida) => {
      const x0 = sida === 'hoger' ? m.x + SIFFRA + LUFT : m.x - SIFFRA - LUFT - m.bredd
      const x1 = x0 + m.bredd
      const krock =
        x0 < 4 ||
        x1 > ruta - 4 ||
        marken.some((a, j) => j !== i && a.x + SIFFRA > x0 && a.x - SIFFRA < x1 && Math.abs(a.y - m.y) < SIFFRA + RADHOJD / 2) ||
        upptaget.some((u) => u.x1 + LUFT > x0 && u.x0 - LUFT < x1 && Math.abs(u.y - m.y) < RADHOJD)
      const paLeden = led.filter((p) => p.x > x0 && p.x < x1 && Math.abs(p.y - m.y) < RADHOJD / 2).length
      return { sida, x0, x1, krock, paLeden }
    })
    const bast = sidor.filter((s) => !s.krock).sort((a, b) => a.paLeden - b.paLeden)[0]
    if (!bast) return null
    upptaget.push({ x0: bast.x0, x1: bast.x1, y: m.y })
    return bast.sida
  })
}

/** Kurvan som SVG-väg i en ruta. Skalan är minst minHojd meter hög, så att en flack dag ser flack ut. */
export function kurva(hojder: readonly number[], ruta: { bredd: number; topp: number; botten: number }, skala: { lagst: number; hogst: number }): string {
  const { bredd, topp, botten } = ruta
  const steg = Math.max(1, Math.floor((hojder.length / bredd) * 1.5))
  const punkt = (i: number) =>
    `${((i / (hojder.length - 1)) * bredd).toFixed(1)} ${(topp + (1 - (hojder[i] - skala.lagst) / (skala.hogst - skala.lagst)) * (botten - topp)).toFixed(1)}`
  const ut: string[] = []
  for (let i = 0; i < hojder.length - 1; i += steg) ut.push(punkt(i))
  ut.push(punkt(hojder.length - 1))
  return `M${ut.join('L')}`
}

/** Dagarna som slutar på samma ställe: "8–13" i följd, "7·14" annars. */
export function perioder(dagar: readonly number[]): string {
  const delar: [number, number][] = []
  for (const d of dagar) {
    const sist = delar.at(-1)
    if (sist && sist[1] === d - 1) sist[1] = d
    else delar.push([d, d])
  }
  return delar.map(([a, b]) => (a === b ? String(a) : `${a}–${b}`)).join('·')
}

/** En siffra på kartan: dagarna som slutar där. dag är den första av dem, och 0 där turen börjar. */
export interface Dagmarke {
  dag: number
  dagar: number[]
  punkt: Punkt
  text: string | null
}

/** Närmare än så räknas två dagars slut som samma ställe, i km. */
export const SAMMA_STALLE_KM = 0.3

/**
 * Siffrorna där dagarna slutar, och starten först. Slutar flera dagar på samma ställe, för att man stannar kvar eller
 * går tillbaka, får de en gemensam siffra.
 */
export function dagmarken(linjer: readonly Dagslinje[], start: string | null, namn: (dag: number) => string | null): Dagmarke[] {
  if (linjer.length === 0) return []
  const lista: Dagmarke[] = [{ dag: 0, dagar: [0], punkt: linjer[0].linje[0], text: start }]
  for (const l of linjer) {
    const punkt = l.linje[l.linje.length - 1]
    const samma = lista.find((m) => m.dag > 0 && avstandKm(m.punkt, punkt) < SAMMA_STALLE_KM)
    if (samma) samma.dagar.push(l.dag.dag)
    else lista.push({ dag: l.dag.dag, dagar: [l.dag.dag], punkt, text: namn(l.dag.dag) })
  }
  // Slutar turen där den började står namnet vid siffran.
  if (lista.slice(1).some((m) => avstandKm(m.punkt, lista[0].punkt) < SAMMA_STALLE_KM)) lista[0].text = null
  return lista
}

/** Punkten i web mercator, där hela världen är 0 till 1. */
export function mercator([lng, lat]: Punkt): { x: number; y: number } {
  const s = Math.sin((lat * Math.PI) / 180)
  return { x: (lng + 180) / 360, y: 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI) }
}

/**
 * Utsnittet som rymmer linjerna i en bild med en kant runt om. skala är hela världens bredd i bildens px, och x och y
 * är bildens övre vänstra hörn i web mercator.
 */
export function utsnitt(linjer: readonly (readonly Punkt[])[], bild: { bredd: number; hojd: number; kantX: number; kantY: number }, maxZoom: number): { skala: number; x: number; y: number } | null {
  const o = omrade(linjer)
  if (!o) return null
  const [[syd, vast], [nord, ost]] = o
  const [a, b] = [mercator([vast, nord]), mercator([ost, syd])]
  const skala = Math.min(256 * 2 ** maxZoom, (bild.bredd - 2 * bild.kantX) / Math.max(b.x - a.x, 1e-9), (bild.hojd - 2 * bild.kantY) / Math.max(b.y - a.y, 1e-9))
  return { skala, x: (a.x + b.x) / 2 - bild.bredd / 2 / skala, y: (a.y + b.y) / 2 - bild.hojd / 2 / skala }
}

/** Minsta spannet i höjdkurvan, i meter. */
const MIN_SPANN_M = 320

/** Höjdkurvans skala: lite luft under, och aldrig mindre än 320 meter hög. */
export function kurvskala({ lagst, hogst }: Pick<Hojdprofil, 'lagst' | 'hogst'>): { lagst: number; hogst: number } {
  const spann = Math.max(hogst - lagst, MIN_SPANN_M)
  const mitt = (lagst + hogst) / 2
  return { lagst: Math.max(0, mitt - spann * 0.62), hogst: mitt + spann / 2 }
}

const TALORD = ['Noll', 'En', 'Två', 'Tre', 'Fyra', 'Fem', 'Sex', 'Sju', 'Åtta', 'Nio', 'Tio', 'Elva', 'Tolv']

/** "Åtta dagar på Padjelantaleden", eller "Åtta dagar" när dagarna går längs flera leder eller ingen. */
export function turrubrik(dagar: readonly Etappdag[]): string {
  const iTuren = dagar.filter((d) => !d.efterTuren)
  const antal = `${TALORD[iTuren.length] ?? iTuren.length} ${iTuren.length === 1 ? 'dag' : 'dagar'}`
  const leder = [...new Set(iTuren.filter((d) => arPlanerad(d.etapp) && !arVila(d.etapp)).map((d) => d.etapp?.led ?? null))]
  return leder.length > 0 && leder.length <= 2 && !leder.includes(null) ? `${antal} på ${leder.join(' och ')}` : antal
}

/** "Kvikkjokk till Änonjálmme", eller null när början eller slutet saknas. */
export function turstracka(dagar: readonly Etappdag[]): string | null {
  const med = dagar.filter((d) => !d.efterTuren && arPlanerad(d.etapp))
  const [fran, till] = [med[0]?.etapp?.fran, med.at(-1)?.etapp?.till]
  return fran && till ? (fran === till && (med.length > 1 || !arVila(med[0].etapp)) ? `Från ${fran} och tillbaka` : `${fran} till ${till}`) : null
}

/** Meningarna om hela turen: om leden när turen går längs det mesta av den, den längsta dagen och den högsta. */
export function turtext(alla: readonly Dagslinje[], profiler: ReadonlyMap<number, Hojdprofil>, langsta: Etappsumma['langsta']): string {
  const linjer = alla.filter((l) => !l.vila)
  const leder = new Set(linjer.map((l) => l.lage?.led))
  const forsta = linjer[0]?.lage
  const meningar: string[] = []
  if (leder.size === 1 && forsta) {
    const gar = linjer.reduce((s, l) => s + (l.lage ? Math.abs(l.lage.till - l.lage.fran) : 0), 0)
    const kort = Object.hasOwn(LEDFAKTA, forsta.led) ? LEDFAKTA[forsta.led].kort : undefined
    const om = ledtext(forsta.led)
    if (kort && gar > forsta.langd * 0.7) meningar.push(kort)
    else if (!kort && om) meningar.push(`${forsta.led} ${om.text}`)
  }
  if (langsta && linjer.length > 1) meningar.push(`Längst är dag ${langsta.dag}, ${kmText(langsta.km)}.`)
  const hogst = [...profiler].reduce<[number, number] | null>((b, [dag, p]) => (!b || p.hogst > b[1] ? [dag, p.hogst] : b), null)
  if (hogst && linjer.length > 1) meningar.push(`Högst är ni dag ${hogst[0]}, på ungefär ${(Math.round(hogst[1] / 10) * 10).toLocaleString('sv-SE')} meter.`)
  return meningar.join(' ')
}

/** Var man läser mer om en led. */
function lankOm(led: string): { namn: string; adress: string } | null {
  return (Object.hasOwn(LEDFAKTA, led) && LEDFAKTA[led].lasMer) || ledtext(led)?.lasMer || null
}

/** Den korta texten om en hel led och var man läser mer. Tomt när ingen text är skriven ur en källa. */
export function omLeden(led: string): { text: string | null; lasMer: { namn: string; adress: string } | null } {
  const kort = Object.hasOwn(LEDFAKTA, led) ? LEDFAKTA[led].kort : undefined
  const om = ledtext(led)
  return { text: kort ?? (om ? `${led} ${om.text}` : null), lasMer: lankOm(led) }
}

/** Länken att läsa mer om leden som flest av dagarna går längs, eller null när ingen av lederna har en. */
export function lasMerOm(dagar: readonly Etappdag[]): { led: string; namn: string; adress: string } | null {
  const leder = dagar.flatMap((d) => (d.etapp?.led ? [d.etapp.led] : []))
  const antal = (led: string) => leder.filter((l) => l === led).length
  const med = [...new Set(leder)].filter((l) => lankOm(l)).sort((a, b) => antal(b) - antal(a))
  return med.length > 0 ? { led: med[0], ...lankOm(med[0])! } : null
}

/** Ljusstyrkan i terrängkartan (0 till 255) som en färg mellan de fyra. Vatten är 0, land 100 till 255. */
export function terrangpalett(farger: { vatten: Rgb; skugga: Rgb; mark: Rgb; ljus: Rgb }): Uint8Array {
  const stopp: [number, Rgb][] = [
    [0, farger.vatten],
    [30, farger.vatten],
    [100, farger.skugga],
    [208, farger.mark],
    [246, farger.ljus],
    [255, farger.ljus],
  ]
  const ut = new Uint8Array(256 * 3)
  for (let v = 0; v < 256; v++) {
    const i = Math.max(1, stopp.findIndex(([s]) => s >= v))
    const [[a, fa], [b, fb]] = [stopp[i - 1], stopp[i]]
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
    for (let k = 0; k < 3; k++) ut[v * 3 + k] = Math.round(fa[k] + (fb[k] - fa[k]) * t)
  }
  return ut
}

export type Rgb = [number, number, number]

/** Närmaste rutan som finns för en ruta i terrängkartan: den själv, eller en förälder och vilken del av den. */
export function terrangruta(rutor: ReadonlySet<string>, z: number, x: number, y: number, lagst: number): { nyckel: string; delar: number; dx: number; dy: number } | null {
  for (let upp = 0; z - upp >= lagst; upp++) {
    const nyckel = `${z - upp}/${x >> upp}/${y >> upp}`
    const delar = 2 ** upp
    if (rutor.has(nyckel)) return { nyckel, delar, dx: x % delar, dy: y % delar }
  }
  return null
}

/** Höjdkurvan för hela turen. null när någon dag saknar höjder, eftersom summan då skulle bli för låg. */
export function helaTuren(dagar: readonly Etappdag[], profiler: ReadonlyMap<number, Hojdprofil>): { profil: Hojdprofil; dagar: { dag: number; langd: number }[] } | null {
  const planerade = dagar.filter((d) => !d.efterTuren && arPlanerad(d.etapp) && !arVila(d.etapp))
  const delar = planerade.flatMap((d) => profiler.get(d.dag) ?? [])
  if (delar.length < 2 || delar.length !== planerade.length) return null
  const profil = helaProfilen(delar)
  return profil && { profil, dagar: planerade.map((d, i) => ({ dag: d.dag, langd: delar[i].langd })) }
}

/** Punkten på kartan så långt in i hela turen, 0 till 1. linjer är dagarna som har en höjdkurva. */
export function punktITuren(linjer: readonly Dagslinje[], profiler: ReadonlyMap<number, Hojdprofil>, andel: number): Punkt | null {
  const langder = linjer.map((l) => profiler.get(l.dag.dag)?.langd ?? 0)
  let kvar = andel * langder.reduce((s, l) => s + l, 0)
  for (const [i, l] of linjer.entries()) {
    if (kvar <= langder[i] || i === linjer.length - 1) return punktPaDagen(l, langder[i] > 0 ? kvar / langder[i] : 0)
    kvar -= langder[i]
  }
  return null
}

/** Dagen med turens högsta punkt, och höjden. */
export function hogstaDagen(profiler: ReadonlyMap<number, Hojdprofil>): { dag: number; hojd: number } | null {
  let bast: { dag: number; hojd: number } | null = null
  for (const [dag, { hogst }] of profiler) if (!bast || hogst > bast.hojd) bast = { dag, hojd: hogst }
  return bast
}

/** Hur man sover, till exempel "5 nätter i stuga och 2 i tält". Tomt boende räknas inte. null när inget är valt. */
export function boendetext(dagar: readonly Etappdag[]): string | null {
  const antal = (b: Boende) => dagar.filter((d) => !d.efterTuren && d.etapp?.boende === b).length
  const delar = ([['stuga', 'i stuga'], ['talt', 'i tält'], ['annat', 'i annat boende']] as const).flatMap(([b, text]) => (antal(b) > 0 ? [{ n: antal(b), text }] : []))
  return delar.length > 0 ? uppraknade(delar.map(({ n, text }, i) => `${n}${i === 0 ? (n === 1 ? ' natt' : ' nätter') : ''} ${text}`)) : null
}

/** Så nära varandra går två linjer på samma led. */
const SAMMA_LED_KM = 0.06
/** Så långt glider linjen ut till sidan, där två dagar börjar eller slutar gå på samma led. */
const GLID_KM = 0.4

/**
 * Hur mycket en linje ska flyttas åt sidan för att synas bredvid en annan: 0 där den går ensam och 1 eller -1 där de går
 * på samma led, på den sida dit linjen viker av sedan (1 är till höger i linjens riktning).
 */
export function bredvid(linje: readonly Punkt[], annan: readonly Punkt[]): number[] {
  const skala = Math.cos(((linje[0]?.[1] ?? 0) * Math.PI) / 180)
  const max = (SAMMA_LED_KM / 111.2) ** 2
  const delad = linje.map(([x, y]) => annan.some(([ax, ay]) => ((x - ax) * skala) ** 2 + (y - ay) ** 2 < max))
  const km = kmLangs(linje)
  const sist = delad.lastIndexOf(true)
  let sida = 1
  if (sist >= 0 && sist < linje.length - 1) {
    const fore = linje[Math.max(0, km.findIndex((k) => k > km[sist] - GLID_KM))]
    const efter = linje.find((_, i) => km[i] >= km[sist] + GLID_KM) ?? linje[linje.length - 1]
    const [p, q] = [linje[sist], efter]
    if ((p[0] - fore[0]) * (q[1] - p[1]) - (p[1] - fore[1]) * (q[0] - p[0]) > 0) sida = -1
  }
  // Avståndet till närmaste punkt där linjen går ensam, framåt och bakåt.
  const ensam = linje.map(() => Infinity)
  let forra = -Infinity
  for (let i = 0; i < linje.length; i++) {
    if (!delad[i]) forra = km[i]
    ensam[i] = km[i] - forra
  }
  forra = Infinity
  for (let i = linje.length - 1; i >= 0; i--) {
    if (!delad[i]) forra = km[i]
    ensam[i] = Math.min(ensam[i], forra - km[i])
  }
  return ensam.map((d) => (d === 0 ? 0 : sida * Math.min(1, d / GLID_KM)))
}
