// Reder ut ledernas riktiga etapper ur kartdatan och ur avskrivna listor, för scripts/etapper.mjs. Används inte av
// appen. Rena funktioner. En led som inte går att reda ut säkert ger en mening om varför i stället för etapper.
import { avstandKm, linjeKm, type Punkt } from '@/moduler/turer/logik/karta'
import { packaUppLinje, type Lagerfil } from '@/moduler/turer/logik/kartlager'
import type { Filetapp, Kalla, Ledetapper } from '@/moduler/turer/logik/ledetapper'
import type { Ledplan } from '@/moduler/turer/logik/ledplan'

export interface Namnplats {
  namn: string
  punkt: Punkt
}

/** Etapper i kartdatan som inte är en del av huvudleden. */
const SIDOVAG = /anslut|avstickare|alternativ|shortcut|genväg|gamla|extra|runt$|\bF\d+\b|\d+[A-Z]\b/i

export interface Etappnamn {
  nr: number | null
  fran: string | null
  till: string | null
}

const stada = (s: string) => s.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim()

/** Felstavade namn i kartdatan. */
const RATTSTAVAT: Record<string, string> = { Arlid: 'Arild', Högenäs: 'Höganäs', 'Tusleboda Brunnspar': 'Tulseboda Brunnspark', Ljusfalls: 'Ljusfall', 'Kynnefjälls natur': 'Kynnefjälls naturrum', Märkesbron: 'Märkes bro', 'Malö Strömmar': 'Malö strömmar', 'S Hultarp': 'Södra Hultarp', 'S Duveled': 'Södra Duveled' }
/** "Götaleden, Göteborg" och "Pilgrimsleden Husaby" utan ledens namn först. */
const ortUr = (s: string) => {
  const namn = s.trim().replace(/^\S+leden,?\s+(?=\p{Lu})/u, '')
  return RATTSTAVAT[namn] ?? namn
}

/** Etappnamn som saknar strecket mellan orterna. */
const HELA_NAMN: Record<string, Etappnamn> = { 'Ostkustleden Etapp 2 Nynäs Lönnhult': { nr: 2, fran: 'Nynäs', till: 'Lönnhult' } }

/** "Bohusleden - Etapp 3 Skatås - Kåsjön" blir 3, Skatås och Kåsjön. */
export function tolkaEtappnamn(led: string, namn: string): Etappnamn {
  if (Object.hasOwn(HELA_NAMN, namn)) return HELA_NAMN[namn]
  const nr = /\b(?:etapp|stage|section|delsträcka)\s*(\d+)/i.exec(namn) ?? /\((\d+)\)$/.exec(namn)
  const resten = stada(nr ? namn.slice(nr.index + nr[0].length) : namn.replace(led, '').replace(/^[\s:,–-]*(etappen|dagsetapp)?\s*/i, ''))
    .replace(/^[a-z]?\s*[:,–-]?\s*/, '')
    .trim()
  // Ett bindestreck utan mellanslag kan höra till namnet, så det delar bara när det är det enda.
  const delar = resten.split(/\s+[–-]\s+|\s*–\s*/).filter(Boolean)
  const andar = delar.length >= 2 ? delar : resten.split('-').filter(Boolean)
  const helt = andar.length >= 2 && andar.every((d) => /^\p{Lu}|^S:t/u.test(d.trim()))
  return { nr: nr ? Number(nr[1]) : null, fran: helt ? ortUr(andar[0]) : null, till: helt ? ortUr(andar[andar.length - 1]) : null }
}

/** Var på planen en del av leden ligger, [från, till]. I en runda kan till ligga på andra varvet. null när den ligger vid sidan av. */
function omfang(plan: Ledplan, delar: readonly Punkt[][]): [number, number] | null {
  const slut = plan.varv ?? plan.slut
  const STEG = 0.1
  const antal = Math.ceil(slut / STEG)
  const nat = new Map<string, number[]>()
  plan.linje.forEach((p, i) => {
    if (plan.pos[i] > slut) return
    const k = `${Math.floor(p[0] / 0.002)},${Math.floor(p[1] / 0.001)}`
    const lista = nat.get(k)
    if (lista) lista.push(i)
    else nat.set(k, [i])
  })
  const fyllda = new Array<boolean>(antal).fill(false)
  let traffar = 0
  let alla = 0
  for (const del of delar)
    for (const p of del) {
      alla++
      const [x, y] = [Math.floor(p[0] / 0.002), Math.floor(p[1] / 0.001)]
      let traff = false
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          for (const i of nat.get(`${x + dx},${y + dy}`) ?? [])
            if (avstandKm(p, plan.linje[i]) < 0.02) {
              fyllda[Math.min(antal - 1, Math.floor(plan.pos[i] / STEG))] = true
              traff = true
            }
      if (traff) traffar++
    }
  if (traffar < alla * 0.6) return null
  // Det största tomma stycket är resten av leden.
  const index = fyllda.flatMap((f, i) => (f ? [i] : []))
  if (!plan.varv) return [index[0] * STEG, Math.min(slut, (index[index.length - 1] + 1) * STEG)]
  let [storst, vid] = [-1, 0]
  index.forEach((v, n) => {
    const nasta = index[(n + 1) % index.length] + (n === index.length - 1 ? antal : 0)
    if (nasta - v > storst) [storst, vid] = [nasta - v, n]
  })
  const fran = index[(vid + 1) % index.length]
  const till = index[vid]
  return [fran * STEG, (till < fran ? till + antal : till) * STEG + STEG]
}

/** Är sträckorna längre än så i snitt är de inga dagsetapper. */
const LANGSTA_SNITT = 35

const runda1 = (n: number) => Math.round(n * 10) / 10
const punktVid = (plan: Ledplan, pos: number) => plan.linje[Math.max(0, plan.pos.findIndex((p) => p >= pos - 0.01))]

/** Orten, stugan eller platsen som ligger intill en punkt, för etapper som bara har ett nummer. */
function namnVid(plan: Ledplan, pos: number, platser: readonly Namnplats[]): string | null {
  const punkt = punktVid(plan, pos)
  const nara = (max: number) =>
    platser.reduce<{ namn: string; d: number } | null>((b, p) => {
      if (Math.abs(p.punkt[1] - punkt[1]) > 0.03) return b
      const d = avstandKm(p.punkt, punkt)
      return d <= max && (!b || d < b.d) ? { namn: p.namn, d } : b
    }, null)
  const stuga = () => plan.stallen.filter((s) => s.sort !== 'ande' && !/^(Vindskydd|Tältplats) /.test(s.ort) && Math.abs(s.pos - pos) < 1).sort((a, b) => Math.abs(a.pos - pos) - Math.abs(b.pos - pos))[0]?.ort
  return (nara(1.2)?.namn ?? stuga())?.replace(/^\S+leden,\s+/, '') ?? null
}

type Del = Etappnamn & { delar: Punkt[][] }

/** Sträckor utan nummer i ordning, så att den ena börjar där den andra slutar så långt det går. */
export function kedja<T extends { fran: string | null; till: string | null }>(strackor: readonly T[]): T[] {
  const kvar = [...strackor]
  const ut: T[] = []
  const vand = (e: T): T => ({ ...e, fran: e.till, till: e.fran })
  const antal = (namn: string | null) => kvar.filter((e) => e.fran === namn || e.till === namn).length
  while (kvar.length > 0) {
    const sist = ut.at(-1)?.till ?? null
    let i = sist === null ? -1 : kvar.findIndex((e) => e.fran === sist || e.till === sist)
    // En ny början är helst en ände, ett ställe som bara är med en gång.
    if (i < 0) {
      i = kvar.findIndex((e) => antal(e.fran) === 1)
      if (i < 0) i = kvar.findIndex((e) => antal(e.till) === 1)
      const e = kvar.splice(Math.max(0, i), 1)[0]
      ut.push(antal(e.fran) > 0 && antal(e.till) === 0 ? vand(e) : e)
      continue
    }
    const e = kvar.splice(i, 1)[0]
    ut.push(e.fran === sist ? e : vand(e))
  }
  return ut
}

/**
 * Etapperna när det inte går att säga var på vägen de ligger, för att leden har flera vägar. De ska ha namn, och har de
 * nummer får inget saknas.
 */
function utanVag(alla: readonly Del[]): Ledetapper | null {
  const medNamn = alla.filter((e) => e.fran && e.till)
  const numrerade = medNamn.filter((e) => e.nr !== null).sort((a, b) => a.nr! - b.nr!)
  const hela = numrerade.length > 1 && numrerade.every((e, i) => e.nr === i + 1) && !alla.some((e) => e.nr !== null && e.nr > numrerade.length)
  const val = hela ? numrerade : numrerade.length === 0 && medNamn.length >= alla.length * 0.9 ? kedja(medNamn) : []
  return val.length < 2 ? null : { etapper: val.map((e): Filetapp => [e.fran, e.till, runda1(e.delar.reduce((s, d) => s + linjeKm(d), 0)), null, null, e.nr]) }
}

/** Etapperna som ligger som egna delar av leden i OpenStreetMap. */
export function etapperIKartan(led: string, filer: readonly Lagerfil[], plan: Ledplan | null, platser: readonly Namnplats[], namn?: { kalla: Kalla; stallen: readonly string[] }): Ledetapper | string {
  const delar = new Map<string, Punkt[][]>()
  for (const fil of filer) {
    for (const [nummer, linjer] of fil.linjer)
      for (const i of nummer) {
        const [l, etapp] = fil.leder[i]
        if (l !== led || !etapp || SIDOVAG.test(etapp)) continue
        const lista = delar.get(etapp)
        if (lista) lista.push(...linjer.map(packaUppLinje))
        else delar.set(etapp, linjer.map(packaUppLinje))
      }
  }
  const alla = [...delar].map(([etapp, d]): Del => {
    const t = tolkaEtappnamn(led, etapp)
    return { ...t, ...(namn && t.nr ? { fran: namn.stallen[t.nr - 1] ?? null, till: namn.stallen[t.nr] ?? null } : null), delar: d }
  })
  if (namn && alla.length !== namn.stallen.length - 1) return 'etapperna är inte lika många som namnen'
  if (alla.length < 2) return 'färre än två etapper'
  if (!plan) return utanVag(alla) ?? 'flera vägar och etapper utan nummer eller namn'
  const pa = alla.flatMap((e) => {
    const o = omfang(plan, e.delar)
    return o && o[1] - o[0] >= 1 ? [{ ...e, fran0: o[0], till0: o[1], egen: e.delar.reduce((s, d) => s + linjeKm(d), 0) }] : []
  })
  pa.sort((a, b) => a.fran0 - b.fran0)
  if (pa.length < 2) return 'etapperna ligger inte på vägen'
  // Etapperna ska ligga efter varandra och täcka leden.
  const slut = plan.varv ?? plan.slut
  if (pa.filter((e) => Math.abs(e.till0 - e.fran0 - e.egen) > 2 + e.egen * 0.4).length > 1) return utanVag(alla) ?? 'etapperna är inte lika långa som på vägen'
  if (slut / pa.length > LANGSTA_SNITT) return 'etapperna är för långa för en dag'
  const tackt = pa.reduce((s, e) => s + e.till0 - e.fran0, 0)
  for (let i = 1; i < pa.length; i++) if (pa[i].fran0 < pa[i - 1].till0 - 1.5) return utanVag(alla) ?? `etapperna överlappar (${pa[i - 1].nr ?? pa[i - 1].fran} och ${pa[i].nr ?? pa[i].fran})`
  if (tackt < slut * 0.85) return utanVag(alla) ?? `etapperna täcker bara ${Math.round((tackt / slut) * 100)} procent`
  // Går numren åt andra hållet går etapperna också det.
  const par = pa.slice(1).map((e, i) => [pa[i], e] as const)
  const fram = par.filter(([a, b]) => (a.nr !== null && b.nr !== null ? b.nr > a.nr : a.till && a.till === b.fran)).length
  const bak = par.filter(([a, b]) => (a.nr !== null && b.nr !== null ? b.nr < a.nr : a.fran && a.fran === b.till)).length
  const baklanges = bak > fram
  if (Math.min(fram, bak) > 1) return 'numren kommer inte i ordning'
  if (baklanges) pa.reverse()
  // Börjar vägen mitt i numren börjar listan ändå med den lägsta etappen.
  const nummer = pa.map((e) => e.nr).filter((n) => n !== null)
  if (nummer.length > pa.length / 2 && nummer.filter((n, i) => i > 0 && n < nummer[i - 1]).length === 1) {
    const i = pa.findIndex((e, n) => e.nr === Math.min(...nummer) && (n === 0 || pa[n - 1].nr !== e.nr))
    pa.push(...pa.splice(0, i))
  }
  // Etapper utan nummer kan heta åt andra hållet än de ligger.
  if (pa.every((e) => e.nr === null))
    pa.forEach((e, i) => {
      const [fore, efter] = [pa[i - 1], pa[i + 1]]
      if ((fore && fore.till === e.till) || (!fore && efter && e.fran && (e.fran === efter.fran || e.fran === efter.till))) pa[i] = { ...e, fran: e.till, till: e.fran }
    })
  const grans = (e: (typeof pa)[number], slutet: boolean) => (slutet !== baklanges ? e.till0 : e.fran0)
  let forra: string | null = null
  const etapper = pa.map((e, i): Filetapp => {
    const [a, b] = [grans(e, false), grans(e, true)]
    const fran: string | null = e.fran ?? (i > 0 && Math.abs(grans(pa[i - 1], true) - a) < 1.5 ? forra : null) ?? namnVid(plan, plan.varv ? a % slut : a, platser)
    const till = e.till ?? pa[i + 1]?.fran ?? namnVid(plan, plan.varv ? b % slut : b, platser)
    forra = till
    return [fran, till === fran ? null : till, runda1(Math.abs(plan.gangKm(b) - plan.gangKm(a))), runda1(a), runda1(b), e.nr]
  })
  // Saknas en enda etapp mellan två andra i kartdatan går det att se var den ligger.
  for (let i = etapper.length - 1; i > 0; i--) {
    const [fore, efter] = [etapper[i - 1], etapper[i]]
    if (typeof fore[5] !== 'number' || efter[5] !== fore[5] + 2 || Math.abs(efter[3]! - fore[4]!) < 3) continue
    etapper.splice(i, 0, [fore[1], efter[0], runda1(Math.abs(plan.gangKm(efter[3]!) - plan.gangKm(fore[4]!))), fore[4], efter[3], fore[5] + 1])
  }
  return { etapper, langd: runda1(plan.slut), ...(namn && { kalla: namn.kalla }) }
}

/** Etapperna i en avskriven lista, utlagda på vägen efter namnen och annars efter längderna. */
export function etapperUrKalla(
  plan: Ledplan | null,
  { kalla, etapper, nummer, utanPlats }: { kalla: Kalla; etapper: readonly [string, string, number][]; nummer?: readonly string[]; utanPlats?: boolean },
  platser: readonly Namnplats[],
): Ledetapper | string {
  const rader = (pos: readonly number[] | null): Filetapp[] => etapper.map(([fran, till, km], i) => [fran, till, km, pos ? runda1(pos[i]) : null, pos ? runda1(pos[i + 1]) : null, nummer?.[i] ?? i + 1])
  const summa = etapper.reduce((s, e) => s + e[2], 0)
  if (!plan || utanPlats) return { etapper: rader(null), kalla }
  const slut = plan.varv ?? plan.slut
  if (Math.abs(slut - summa) > summa * 0.2) return `leden är ${Math.round(slut)} km på kartan och ${Math.round(summa)} km hos ${kalla.namn}`
  const ord = (s: string) => s.toLowerCase().split(/\s+/)[0]
  const skala = slut / summa
  /** Hur bra namnen stämmer när leden går åt ena eller andra hållet. */
  const prova = (framat: boolean) => {
    let gatt = 0
    let traffar = 0
    const pos = [0, ...etapper.map((e) => (gatt += e[2]) * skala)].map((km, i) => {
      const namn = i === 0 ? etapper[0][0] : etapper[i - 1][1]
      const gissat = framat ? km : slut - km
      if (i === 0 || i === etapper.length) return gissat
      let bast: { pos: number; d: number } | null = null
      const max = Math.max(3, etapper[i - 1][2] * 0.35)
      for (const p of platser) {
        if (!p.namn.toLowerCase().startsWith(ord(namn))) continue
        plan.linje.forEach((q, n) => {
          if (Math.abs(plan.pos[n] - gissat) > max || Math.abs(q[1] - p.punkt[1]) > 0.02) return
          const d = avstandKm(p.punkt, q)
          if (d < 1.5 && (!bast || d < bast.d)) bast = { pos: plan.pos[n], d }
        })
      }
      if (bast) traffar++
      return (bast as { pos: number } | null)?.pos ?? gissat
    })
    return { pos, traffar }
  }
  const [a, b] = [prova(true), prova(false)]
  const val = b.traffar > a.traffar ? b : a
  // För få kända namn: då vet vi inte säkert var etapperna ligger, men listan stämmer ändå.
  if (val.traffar < (etapper.length - 1) / 2 || val.traffar === Math.min(a.traffar, b.traffar)) return { etapper: rader(null), kalla }
  return { etapper: rader(val.pos), kalla, langd: runda1(plan.slut) }
}
