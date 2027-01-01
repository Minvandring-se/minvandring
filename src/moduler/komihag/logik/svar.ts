// Svaren på frågorna efter turen (logik/efterTuren.ts i turer) sparas som lärdomar med en inledning som säger vilken fråga
// de hör till. Här står inledningarna, och hur sidan Kom ihåg ordnar svaren och det man har skrivit själv. Rena funktioner.
import type { Lardom } from './lardomar'

export const INLEDNING = {
  anvandeInte: 'Använde aldrig: ',
  saknade: 'Saknade: ',
  mat: 'Maten: ',
  gas: 'Gasen: ',
  /** Maten och gasen var en enda fråga före 2027. */
  matOchGas: 'Maten och gasen: ',
  minns: 'Till nästa tur: ',
  betyg: 'Betyg: ',
} as const

export type Svarssort = keyof typeof INLEDNING

/** Vilken fråga en lärdom svarar på, och svaret. null för det man har skrivit själv. */
export function tolkaSvar(text: string): { sort: Svarssort; svar: string } | null {
  const sort = (Object.keys(INLEDNING) as Svarssort[]).find((s) => text.startsWith(INLEDNING[s]))
  return sort ? { sort, svar: text.slice(INLEDNING[sort].length) } : null
}

/** Är lärdomen ett svar på någon av frågorna? Inledningen skiljer svaren från det man skriver själv. */
export const arSvar = (text: string) => tolkaSvar(text) !== null

/** Är lärdomen turens betyg? Det är inget att komma ihåg inför nästa tur. */
export const arBetyg = (text: string) => text.startsWith(INLEDNING.betyg)

const delaNamn = (svar: string) =>
  svar
    .split(', ')
    .map((n) => n.trim())
    .filter(Boolean)
const nyckel = (namn: string) => namn.trim().toLocaleLowerCase('sv')
const versal = (t: string) => t.charAt(0).toLocaleUpperCase('sv') + t.slice(1)

/** "För lite gas. En extra patron", "Maten räckte lagom" eller bara kommentaren. */
function mattext(sort: 'mat' | 'gas' | 'matOchGas', svar: string): string {
  const [bestamd, obestamd] = { mat: ['Maten', 'mat'], gas: ['Gasen', 'gas'], matOchGas: ['Maten och gasen', 'mat och gas'] }[sort]
  const m = /^(lagom|för lite|för mycket)(?:\. ([\s\S]*))?$/.exec(svar)
  if (!m) return `${bestamd}: ${svar}`
  const forst = m[1] === 'lagom' ? `${bestamd} räckte lagom` : `${versal(m[1])} ${obestamd}`
  return m[2] ? `${forst}. ${versal(m[2])}` : forst
}

/** En sak man inte använde eller saknade, samlad från alla turer. */
export interface Turssak {
  namn: string
  /** Turernas namn, nyast först. */
  turer: string[]
  /** Hur många turer det gäller. */
  antal: number
  /** Lärdomarna den kommer ifrån. */
  lardomar: Lardom[]
}

export interface Lardomstext {
  text: string
  lardom: Lardom
}

/** Det man har skrivit om en tur. */
export interface Turminne {
  nyckel: string
  namn: string
  /** null när man inte längre är med i turen eller den är borttagen. */
  turId: string | null
  avresa: string | null
  hemkomst: string | null
  betyg: number | null
  rader: string[]
  /** Svaren på frågorna, inte det man har skrivit själv. */
  svar: Lardom[]
}

export interface Sammanstallning {
  lamnaHemma: Turssak[]
  taMed: Turssak[]
  /** Det man själv har skrivit om packning, kläder och att sova. */
  packning: Lardomstext[]
  mat: Lardomstext[]
  veta: Lardomstext[]
  turer: Turminne[]
  /** Antalet lärdomar som visas, utan betygen. */
  antal: number
}

const turnyckel = (l: Lardom) => l.tur_id ?? (l.tur_namn ? `namn:${l.tur_namn}` : `utan:${l.id}`)

function samlaSaker(lardomar: readonly Lardom[], sort: 'anvandeInte' | 'saknade'): Turssak[] {
  const saker = new Map<string, Turssak & { nycklar: Set<string> }>()
  for (const l of lardomar) {
    const s = tolkaSvar(l.text)
    if (s?.sort !== sort) continue
    for (const namn of delaNamn(s.svar)) {
      const sak = saker.get(nyckel(namn)) ?? { namn: versal(namn), turer: [], antal: 0, lardomar: [], nycklar: new Set<string>() }
      saker.set(nyckel(namn), sak)
      if (!sak.lardomar.includes(l)) sak.lardomar.push(l)
      if (sak.nycklar.has(turnyckel(l))) continue
      sak.nycklar.add(turnyckel(l))
      sak.antal++
      if (l.tur_namn) sak.turer.push(l.tur_namn)
    }
  }
  // Det som har hänt flest gånger först. Annars gäller lärdomarnas ordning, nyast först.
  return [...saker.values()].map(({ namn, turer, antal, lardomar: fran }) => ({ namn, turer, antal, lardomar: fran })).sort((a, b) => b.antal - a.antal)
}

/** Lärdomarna ordnade för sidan Kom ihåg. Ges nyast först, som de hämtas. */
export function sammanstall(lardomar: readonly Lardom[]): Sammanstallning {
  const ut: Sammanstallning = { lamnaHemma: samlaSaker(lardomar, 'anvandeInte'), taMed: samlaSaker(lardomar, 'saknade'), packning: [], mat: [], veta: [], turer: [], antal: 0 }
  const turer = new Map<string, Turminne>()
  for (const l of lardomar) {
    const s = tolkaSvar(l.text)
    let text: string
    if (!s) {
      text = l.text
      const del = l.amne === 'mat' ? ut.mat : l.amne === 'leden' || l.amne === 'ovrigt' ? ut.veta : ut.packning
      del.push({ text, lardom: l })
    } else if (s.sort === 'mat' || s.sort === 'gas' || s.sort === 'matOchGas') {
      text = mattext(s.sort, s.svar)
      ut.mat.push({ text, lardom: l })
    } else if (s.sort === 'minns') {
      text = versal(s.svar)
      ut.veta.push({ text, lardom: l })
    } else text = s.sort === 'anvandeInte' ? `Använde inte: ${s.svar}` : l.text

    if (!l.tur_namn) continue
    const tur = turer.get(turnyckel(l)) ?? {
      nyckel: turnyckel(l),
      namn: l.tur_namn,
      turId: l.turer ? l.tur_id : null,
      avresa: l.turer?.avresa ?? null,
      hemkomst: l.turer?.hemkomst ?? null,
      betyg: null,
      rader: [],
      svar: [],
    }
    turer.set(tur.nyckel, tur)
    if (s) tur.svar.push(l)
    if (s?.sort === 'betyg') tur.betyg ??= Number(/^[1-5]/.exec(s.svar)?.[0] ?? 0) || null
    else tur.rader.push(text)
  }
  ut.turer = [...turer.values()].sort((a, b) => (b.avresa ?? '').localeCompare(a.avresa ?? ''))
  ut.antal = ut.lamnaHemma.length + ut.taMed.length + ut.packning.length + ut.mat.length + ut.veta.length
  return ut
}

/** Lärdomens text utan en av sakerna, eller null när inget är kvar. */
export function utanSak(text: string, namn: string): string | null {
  const s = tolkaSvar(text)
  if (!s) return text
  const kvar = delaNamn(s.svar).filter((n) => nyckel(n) !== nyckel(namn))
  return kvar.length > 0 ? INLEDNING[s.sort] + kvar.join(', ') : null
}
