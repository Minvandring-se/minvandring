// En del av en led: sökningen mellan två stugor i Ny tur, med ställena i public/osm/ledstallen.json (görs av npm run
// ledstallen), och sträckan man har valt. Rena funktioner utan nät.
import { INGEN_PLATS, startstallen, strackKm, type Ledplan, type Ledstalle, type Stracka } from '@/moduler/turer/logik/ledplan'

/** [ort, hur långt man har gått dit från ledens början i km] */
export type Sokstalle = [ort: string, km: number]

export interface Ledstallen {
  leder: Record<string, Sokstalle[]>
}

export function arLedstallen(v: unknown): v is Ledstallen {
  const l = (v as { leder?: unknown } | null)?.leder
  return typeof l === 'object' && l !== null && Object.values(l).every((s) => Array.isArray(s) && s.every((p) => Array.isArray(p) && typeof p[0] === 'string' && Number.isFinite(p[1])))
}

/** Ändarna utan namn heter efter väderstrecken, och dem söker man inte på. */
const UTAN_NAMN = /^Ledens .+ ände$/

/** Ställena på en led som går att söka på. En runda går man hela, så den har inga. */
export function stallenForSok(plan: Ledplan): Sokstalle[] {
  return plan.varv ? [] : startstallen(plan).filter((s) => !UTAN_NAMN.test(s.ort) && !INGEN_PLATS.test(s.ort) && !s.ort.startsWith('(')).map((s) => [s.ort, Math.round(s.km * 10) / 10])
}

/** En del av en led. till är null när man bara har sagt var man börjar. */
export interface Ledstracka {
  led: string
  fran: string
  till: string | null
  km: number | null
}

/** Kortare än så är ingen tur mellan två ställen, i km. */
const MINST_KM = 2
const MINST_BOKSTAVER = 2

/** Samiska och andra accenter räknas inte, så att "staloluokta" hittar Stáloluokta. å, ä och ö är egna bokstäver. */
const utanAccent = (t: string) => t.toLowerCase().replace(/[^åäö -~]/g, (b) => b.normalize('NFD').replace(/\p{M}/gu, ''))

/** Hur väl ett ställe passar: 0 hela namnet, 1 början av namnet och 2 början av ett annat ord i namnet. */
function niva(ort: string, text: string): number | null {
  const o = utanAccent(ort)
  return o === text ? 0 : o.startsWith(text) ? 1 : o.split(/[\s-]+/).some((ord) => ord.startsWith(text)) ? 2 : null
}

/** De två ställena i det man har skrivit: "Saltoluokta till Kvikkjokk", "Saltoluokta - Kvikkjokk" eller bara mellanslag. */
function tvaDelar(text: string): [string, string][] {
  const t = utanAccent(text).trim().replace(/^(från|mellan)\s+/, '').replace(/\s+/g, ' ')
  const skilda = t.split(/ (?:till|och|-|–) |\s*[–,]\s*/)
  const par = skilda.length === 2 ? [skilda] : [...t.matchAll(/[ -]/g)].map(({ index }) => [t.slice(0, index), t.slice(index + 1)])
  return par.map(([a, b]): [string, string] => [a.trim(), b.trim()]).filter(([a, b]) => a.length >= MINST_BOKSTAVER && b.length >= MINST_BOKSTAVER)
}

/** Sträckorna mellan två ställen på samma led, den som passar bäst först och sedan den kortaste. */
export function sokStrackor({ leder }: Ledstallen, text: string, max = 5): (Ledstracka & { till: string; km: number })[] {
  const traffar = tvaDelar(text).flatMap(([a, b]) =>
    Object.entries(leder).flatMap(([led, stallen]) => {
      const passar = (t: string) => stallen.flatMap(([ort, km]) => { const n = niva(ort, t); return n === null ? [] : [{ ort, km, n }] })
      const till = passar(b)
      return till.length === 0 ? [] : passar(a).flatMap((f) => till.map((t) => ({ led, fran: f.ort, till: t.ort, km: Math.abs(t.km - f.km), niva: f.n + t.n })))
    }),
  )
  const sedda = new Set<string>()
  return traffar
    .filter((t) => t.km >= MINST_KM)
    .sort((a, b) => a.niva - b.niva || a.km - b.km)
    .filter((t) => { const k = `${t.led}|${t.fran}|${t.till}`; return !sedda.has(k) && !!sedda.add(k) })
    .slice(0, max)
    .map(({ niva: _niva, ...t }) => t)
}

/** Lederna man kan börja på från ett ställe, när man bara har skrivit ett. */
export function sokFranStalle({ leder }: Ledstallen, text: string, max = 3): Ledstracka[] {
  const t = utanAccent(text).trim().replace(/^från\s+/, '').replace(/\s+(till|-|–)$/, '')
  if (t.length < 3) return []
  return Object.entries(leder)
    .flatMap(([led, stallen]) => {
      const bast = stallen.flatMap(([ort]) => { const n = niva(ort, t); return n === null || n > 1 ? [] : [{ ort, n }] }).sort((a, b) => a.n - b.n)[0]
      return bast ? [{ led, fran: bast.ort, till: null, km: null, n: bast.n }] : []
    })
    .sort((a, b) => a.n - b.n)
    .slice(0, max)
    .map(({ n: _n, ...s }) => s)
}

const heter = (stallen: readonly Ledstalle[], namn: string | null | undefined) => (namn ? stallen.find((s) => s.ort.toLowerCase() === namn.trim().toLowerCase()) : undefined)

/**
 * Sträckan med de namnen på leden. Saknas slutet går man till ledens bortre ände från starten. null när inget av
 * ställena finns, när de är samma eller när leden är en runda, och då gäller hela leden.
 */
export function strackaMedNamn(plan: Ledplan, fran: string | null | undefined, till: string | null | undefined): Stracka | null {
  if (plan.varv) return null
  const stallen = startstallen(plan)
  const [forst, sist] = [stallen[0], stallen[stallen.length - 1]]
  const start = heter(stallen, fran)
  const slut = heter(stallen, till)
  if (!start && !slut) return null
  const langst = (s: Ledstalle) => (Math.abs(sist.km - s.km) >= Math.abs(s.km - forst.km) ? sist : forst)
  const ut = start ? { start, slut: slut ?? langst(start) } : { start: langst(slut!), slut: slut! }
  return strackKm(ut) >= 1 ? ut : null
}

/** Leden och delen man har valt, i adressen: "Kungsleden" eller "Kungsleden|Saltoluokta|Kvikkjokk". */
export const ledadress = (led: string, fran?: string | null, till?: string | null) => (fran || till ? [led, fran ?? '', ...(till ? [till] : [])].join('|') : led)

export function tolkaLedadress(varde: string): { led: string; fran: string | null; till: string | null } {
  const [led, fran, till] = varde.split('|').map((d) => d.trim())
  return { led, fran: fran || null, till: till || null }
}
