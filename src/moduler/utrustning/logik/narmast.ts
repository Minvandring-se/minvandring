// När en sökning i katalogen inte gav något: de produkter som ligger närmast det man skrev. Stavfel rättas till ord som
// finns ("ospray" blir Osprey), och ett mått som inte finns ger de närmaste ("osprey ariel 60" ger Ariel 55 och 65).
import type { Produkt } from '@/lib/typer'
import { ord } from '@/lib/sok'
import { passar, passarSokning, sokdelar, sortord, utanPrickar, villkorForOrd, type Sokdel } from './katalogsokning'

/** Så stor del får måttet skilja när det finns något så nära, annars visas alla i ordning. */
const NARA = 0.25

/** Hur många tecken som skiljer: lägga till, ta bort eller byta ett tecken, eller kasta om två. Över max ger max + 1. */
export function skillnad(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let forra2: number[] = []
  let forra = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const rad = [i]
    for (let j = 1; j <= b.length; j++) {
      const lika = a[i - 1] === b[j - 1]
      rad[j] = Math.min(forra[j] + 1, rad[j - 1] + 1, forra[j - 1] + (lika ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rad[j] = Math.min(rad[j], forra2[j - 2] + 1)
    }
    if (Math.min(...rad) > max) return max + 1
    forra2 = forra
    forra = rad
  }
  return Math.min(forra[b.length], max + 1)
}

/** Ordet i listan som är närmast. Listan har de viktigaste orden först, och de vinner när flera är lika nära. */
function rattstavat(ordet: string, ordlista: Iterable<string>): string | null {
  // Dubbelteckning och ck är det som oftast blir fel, så "rygsek" jämförs som rygsek med rygsak.
  const enkelt = (o: string) => utanPrickar(o).replace(/(.)\1/g, '$1').replace(/ck/g, 'k')
  const sokt = enkelt(ordet)
  // Korta ord liknar för mycket.
  if (ordet.length < 5) return null
  let bast: string | null = null
  // Ett fel per fyra bokstäver. Annars blir stövlar stavar.
  let minst = Math.floor(sokt.length / 4) + 1
  for (const o of ordlista) {
    const s = skillnad(sokt, enkelt(o), minst - 1)
    if (s < minst) {
      bast = o
      minst = s
    }
  }
  return bast
}

/** Märkena, sorterna och sist modellerna, utan prickar. Modellerna är många, så korta ord där liknar vad som helst. */
function ordlistan(produkter: readonly Produkt[]): Set<string> {
  const ur = (texter: string[]) => [...new Set(texter)].flatMap((t) => ord(utanPrickar(t))).filter((o) => o.length >= 4 && !/\p{N}/u.test(o))
  return new Set([...ur(produkter.map((p) => p.marke)), ...sortord(), ...ur(produkter.map((p) => p.modell)).filter((o) => o.length >= 5)])
}

/** Talen man skrev, till exempel volymen på en ryggsäck. */
function talen(text: string): number[] {
  return (text.match(/\d+(?:[.,]\d+)?/g) ?? []).map((t) => Number(t.replace(',', '.'))).filter((t) => t > 0)
}

/** Hur långt ett tal är från produkten, som andel: 0 när volymen eller ett tal i namnet är precis det. */
export function avstand(p: Pick<Produkt, 'modell' | 'version' | 'egenskaper'>, tal: number): number {
  const volym = p.egenskaper?.volym_l
  const har = typeof volym === 'number' ? [volym] : talen(`${p.modell} ${p.version ?? ''}`)
  return Math.min(Infinity, ...har.map((h) => Math.abs(h - tal) / tal))
}

/**
 * Produkterna närmast sökningen, bäst först. Märket och sorten måste alltid stämma, så "osprey kniv" ger ingenting och
 * inte alla Osprey. Av det andra man skrev ska så mycket som möjligt stämma. Tomt också när sökningen ger träffar som
 * den är, till exempel i en annan kategori än den valda.
 */
export function narmaste<P extends Produkt>(produkter: readonly P[], text: string, iUrvalet: (p: P) => boolean = () => true): P[] {
  const delar = sokdelar(text)
  if (produkter.some((p) => passarSokning(delar, p))) return []
  let ordlista: Set<string> | null = null
  const krav: Sokdel[] = []
  const onskemal: Sokdel[] = []
  for (const del of delar) {
    // Ett tal sorterar i stället för att välja bort.
    if (del.ord !== null && /^\p{N}+$/u.test(del.ord)) continue
    if (del.ord === null) {
      if (del.villkor[0].typ === 'personer') onskemal.push(del)
      continue
    }
    const finns = (d: Sokdel) => produkter.some((p) => d.villkor.some((v) => passar(v, p)))
    let ratt: Sokdel | null = del
    if (!finns(del)) {
      // Vi vet vad det är, men katalogen har inga. Då är något annat inte nära.
      if (del.villkor.some((v) => v.typ === 'sort')) return []
      const ordet = rattstavat(del.ord, (ordlista ??= ordlistan(produkter)))
      ratt = ordet ? { ord: ordet, villkor: villkorForOrd(ordet) } : null
      if (!ratt || !finns(ratt)) continue
    }
    const namn = ratt.villkor.find((v) => v.typ === 'namn')
    const arMarke = namn?.typ === 'namn' && ratt.ord !== null && ratt.ord.length >= 3 && produkter.some((p) => new RegExp(namn.monster, 'i').test(p.marke))
    ;(arMarke || ratt.villkor.some((v) => v.typ === 'sort') ? krav : onskemal).push(ratt)
  }
  const kvar = produkter.filter((p) => iUrvalet(p) && passarSokning(krav, p))
  const poang = new Map(kvar.map((p) => [p, onskemal.filter((d) => d.villkor.some((v) => passar(v, p))).length]))
  const bast = Math.max(0, ...poang.values())
  // Inget av orden gick att känna igen.
  if (krav.length === 0 && bast === 0) return []
  const traffar = kvar.filter((p) => poang.get(p) === bast)
  const tal = talen(text).filter((t) => t >= 10)
  if (tal.length !== 1) return traffar
  const nara = traffar.filter((p) => avstand(p, tal[0]) <= NARA)
  return (nara.length > 0 ? nara : traffar).sort((a, b) => avstand(a, tal[0]) - avstand(b, tal[0]))
}
