// GPX-import till etapperna: läsa spåren ur filen, dela leden i dagar och förenkla varje dag till högst 1000 punkter.
// Rena funktioner. Filen läses i webbläsaren och laddas aldrig upp, bara dagarnas linjer sparas.
import { avrundaPunkt, avstandKm, kmForLinje, linjeKm, MAX_PUNKTER, type Punkt } from '@/moduler/turer/logik/karta'

/** Större filer än så läses inte. En vanlig fjällvandring är långt under 5 MB. */
export const MAX_GPX_BYTE = 20 * 1024 * 1024

export type GpxResultat = { ok: true; delar: Punkt[][] } | { ok: false; fel: string }

const PUNKT = /<(trkpt|rtept)\b([^>]*)>/g
const DEL = /<(trkseg|rte)\b[^>]*>([\s\S]*?)<\/\1>/g

function attribut(tagg: string, namn: string): number | null {
  const m = tagg.match(new RegExp(`\\b${namn}\\s*=\\s*["']([^"']+)["']`))
  if (!m) return null
  const n = Number(m[1])
  return Number.isFinite(n) ? n : null
}

function punkter(text: string): Punkt[] {
  const ut: Punkt[] = []
  for (const m of text.matchAll(PUNKT)) {
    const lat = attribut(m[2], 'lat')
    const lon = attribut(m[2], 'lon')
    if (lat === null || lon === null || lat < -90 || lat > 90 || lon < -180 || lon > 180) continue
    const p = avrundaPunkt(lon, lat)
    const forra = ut[ut.length - 1]
    if (!forra || forra[0] !== p[0] || forra[1] !== p[1]) ut.push(p)
  }
  return ut
}

/**
 * Spåren och rutterna i en GPX-fil, ett per spårsegment eller rutt, i filens ordning. Waypoints räknas inte. Delar
 * med färre än två punkter hoppas över.
 */
export function lasGpx(text: string): GpxResultat {
  if (!/<gpx\b/i.test(text)) return { ok: false, fel: 'Filen är ingen GPX-fil.' }
  const delar: Punkt[][] = []
  for (const m of text.matchAll(DEL)) {
    const p = punkter(m[2])
    if (p.length >= 2) delar.push(p)
  }
  if (delar.length === 0) return { ok: false, fel: 'Filen har inget spår eller någon rutt med punkter.' }
  return { ok: true, delar }
}

/** Delarna efter varandra som en led. En punkt som är samma som förra delens sista tas bara med en gång. */
export function slaIhop(delar: readonly Punkt[][]): Punkt[] {
  const ut: Punkt[] = []
  for (const del of delar) {
    for (const p of del) {
      const forra = ut[ut.length - 1]
      if (!forra || forra[0] !== p[0] || forra[1] !== p[1]) ut.push(p)
    }
  }
  return ut
}

/**
 * Var varje dag slutar, som index i leden, för alla dagar utom den sista (som slutar vid ledens slut). Har filen
 * en del per dag gäller delarnas gränser, annars delas leden så jämnt som möjligt i km.
 */
export function dagsslut(delar: readonly Punkt[][], antalDagar: number): number[] {
  if (antalDagar <= 1) return []
  if (delar.length === antalDagar) {
    // Samma ihopslagning som slaIhop, där varje dels sista punkt blir ett dagsslut.
    const led: Punkt[] = []
    const slut: number[] = []
    delar.forEach((del, i) => {
      for (const p of del) {
        const forra = led[led.length - 1]
        if (!forra || !samma(forra, p)) led.push(p)
      }
      if (i < delar.length - 1) slut.push(led.length - 1)
    })
    if (slut.every((s, i) => s >= (i === 0 ? 1 : slut[i - 1] + 1)) && slut[slut.length - 1] <= led.length - 2) return slut
    return jamnaDagsslut(led, antalDagar)
  }
  return jamnaDagsslut(slaIhop(delar), antalDagar)
}

function samma(a: Punkt, b: Punkt): boolean {
  return a[0] === b[0] && a[1] === b[1]
}

/** Dagsslut som delar leden i lika långa dagar i km, så nära som punkterna tillåter. */
export function jamnaDagsslut(led: readonly Punkt[], antalDagar: number): number[] {
  if (antalDagar <= 1 || led.length < 3) return []
  // För få punkter för alla dagar: varje punkt blir ett dagsslut, och de sista dagarna blir utan linje.
  if (led.length - 1 < antalDagar) return Array.from({ length: led.length - 2 }, (_, i) => i + 1)
  const total = linjeKm(led)
  const slut: number[] = []
  let km = 0
  let i = 1
  for (let dag = 1; dag < antalDagar; dag++) {
    const mal = (total * dag) / antalDagar
    while (i < led.length - 1 && km + avstandKm(led[i - 1], led[i]) < mal) {
      km += avstandKm(led[i - 1], led[i])
      i++
    }
    const forra = slut[slut.length - 1] ?? 0
    // Varje dag får minst ett steg, så att ingen dag blir en enda punkt.
    slut.push(Math.min(Math.max(i, forra + 1), led.length - 1 - (antalDagar - dag)))
  }
  return slut
}

/** Leden delad i dagar vid dagsslutens index. Dagsslutet är både sista punkten för en dag och första för nästa. */
export function delaILedet(led: readonly Punkt[], slut: readonly number[]): Punkt[][] {
  const granser = [0, ...slut, led.length - 1]
  return granser.slice(1).map((s, i) => led.slice(granser[i], s + 1))
}

/** Punkten i leden som ligger närmast, bland index fran till och med till. */
export function narmasteIndex(led: readonly Punkt[], p: Punkt, fran: number, till: number): number {
  let basta = fran
  let minst = Infinity
  for (let i = Math.max(0, fran); i <= Math.min(till, led.length - 1); i++) {
    const d = avstandKm(led[i], p)
    if (d < minst) {
      minst = d
      basta = i
    }
  }
  return basta
}

function avstandTillSegmentM(p: Punkt, a: Punkt, b: Punkt): number {
  // Platt projektion runt punkten räcker för korta avstånd.
  const cos = Math.cos((p[1] * Math.PI) / 180)
  const x = (q: Punkt) => q[0] * cos * 111_320
  const y = (q: Punkt) => q[1] * 110_540
  const [px, py, ax, ay, bx, by] = [x(p), y(p), x(a), y(a), x(b), y(b)]
  const dx = bx - ax
  const dy = by - ay
  const l2 = dx * dx + dy * dy
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

function douglasPeucker(linje: readonly Punkt[], toleransM: number): Punkt[] {
  const behall = new Uint8Array(linje.length)
  behall[0] = 1
  behall[linje.length - 1] = 1
  const stack: [number, number][] = [[0, linje.length - 1]]
  while (stack.length > 0) {
    const [a, b] = stack.pop()!
    let max = 0
    let index = -1
    for (let i = a + 1; i < b; i++) {
      const d = avstandTillSegmentM(linje[i], linje[a], linje[b])
      if (d > max) {
        max = d
        index = i
      }
    }
    if (index !== -1 && max > toleransM) {
      behall[index] = 1
      stack.push([a, index], [index, b])
    }
  }
  return linje.filter((_, i) => behall[i] === 1)
}

/**
 * Linjen förenklad till högst max punkter, med så liten avvikelse som möjligt. Börjar med 2 m och dubblar tills den
 * får plats. Första och sista punkten är alltid kvar.
 */
export function forenkla(linje: readonly Punkt[], max = MAX_PUNKTER): Punkt[] {
  if (linje.length <= max) return [...linje]
  let tolerans = 2
  let ut = douglasPeucker(linje, tolerans)
  while (ut.length > max) {
    tolerans *= 2
    ut = douglasPeucker(linje, tolerans)
  }
  return ut
}

export interface GpxDag {
  dag: number
  /** Dagens del av leden med alla punkter. Förenklas först när den sparas. */
  linje: Punkt[]
  /** Dagens km enligt filen, eller null om den är längre än en etapp rymmer. */
  km: number | null
}

/** Leden fördelad på turens dagar i ordning. Räcker inte leden till alla dagar blir de sista utan linje. */
export function gpxDagar(led: readonly Punkt[], slut: readonly number[], dagar: readonly number[]): GpxDag[] {
  return delaILedet(led, slut)
    .slice(0, dagar.length)
    .map((linje, i) => ({ dag: dagar[i], linje, km: kmForLinje(linje) }))
}

/** Indexen där dagsslut nummer i får ligga: efter förra dagens slut och före nästa. */
export function flyttbart(slut: readonly number[], i: number, antalPunkter: number): [number, number] {
  const fran = i === 0 ? 1 : slut[i - 1] + 1
  const till = i === slut.length - 1 ? antalPunkter - 2 : slut[i + 1] - 1
  return [fran, till]
}
