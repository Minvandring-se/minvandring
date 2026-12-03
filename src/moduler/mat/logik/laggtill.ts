// Lägg till i en måltid: förslagen under fältet "Vad blir det?". Rena funktioner utan databas.
import { varningar, type Behov } from './kost'
import { PASAR_TILL, paseMatchar, pasnamn } from './mat'
import type { Katalogrecept } from './receptkatalog'
import { allaOrdFinns, sokorden } from '@/lib/sok'
import { uppraknade } from '@/lib/texter'
import type { Maltid, Matprodukt, Ratt, Recept, Skafferiratt } from '@/lib/typer'

/** Ett förslag under fältet. */
export type Forslag =
  /** En ny egen rätt med det man har skrivit, utan ingredienser. */
  | { typ: 'fritext'; nyckel: string; namn: string }
  /** En egen rätt man har hemma i skafferiet. */
  | { typ: 'hemma'; nyckel: string; ratt: Skafferiratt }
  /** En egen rätt som redan finns i turen. */
  | { typ: 'egen'; nyckel: string; ratt: Ratt }
  /** En påse ur matkatalogen. passarInte är namnen på dem i gruppen som påsen säkert inte passar. */
  | { typ: 'pase'; nyckel: string; pase: Matprodukt; hemma: number; favorit: boolean; passarInte: string[] }
  /** Ett av ens egna recept. */
  | { typ: 'recept'; nyckel: string; recept: Recept }
  /** Ett av MinVandrings recept. */
  | { typ: 'katalogrecept'; nyckel: string; recept: Katalogrecept }

export interface Kallor {
  /** Matkatalogen, eller tom medan den hämtas. */
  pasar: readonly Matprodukt[]
  /** Turens rätter. Påsarnas rätter hoppas över, de står som påsar. */
  ratter: readonly Ratt[]
  recept: readonly Recept[]
  katalogrecept: readonly Katalogrecept[]
  /** Egna rätter hemma vars bäst före inte har passerat. */
  ratterHemma: readonly Skafferiratt[]
  /** Lediga påsar hemma, per påse. */
  hemma: ReadonlyMap<string, number>
  favoriter: ReadonlySet<string>
  /** Påsarna man använt senast, den här turens först. */
  senast: readonly string[]
  /** Gruppens kostbehov, med namn. */
  behov: readonly Behov[]
  maltid: Maltid
}

/** En grupp förslag innan man har skrivit något, med en rubrik. */
export interface Forslagsgrupp {
  rubrik: string
  forslag: Forslag[]
}

/** Namnen på dem i gruppen som påsen säkert inte passar. Okänt räknas inte. */
export function passarInteFor(p: Matprodukt, behov: readonly Behov[]): string[] {
  return behov.filter((b) => varningar(p, [b]).some((v) => !v.okand)).map((b) => b.namn)
}

/** "Passar inte Oscar" eller "Passar inte Oscar och Adde". */
export function passarInteText(namn: readonly string[]): string | null {
  return namn.length === 0 ? null : `Passar inte ${uppraknade(namn)}`
}

/**
 * Hur väl en text passar det man har skrivit: 3 när texten börjar med det, 2 när ett ord i texten börjar med första
 * sökordet, 1 när alla sökord finns någonstans, och 0 annars.
 */
export function traffpoang(text: string, sok: string): number {
  const s = sok.trim().toLowerCase()
  if (!s || !allaOrdFinns(text, s)) return 0
  const t = text.toLowerCase()
  if (t.startsWith(s)) return 3
  const forsta = sokorden(s)[0]
  return t.split(/[^\p{L}\p{N}]+/u).some((o) => o.startsWith(forsta)) ? 2 : 1
}

const egnaRatter = (ratter: readonly Ratt[]) => ratter.filter((r) => !r.matprodukt_id)

type PaseForslag = Extract<Forslag, { typ: 'pase' }>

function paseForslag(p: Matprodukt, k: Kallor): PaseForslag {
  return { typ: 'pase', nyckel: `pase:${p.id}`, pase: p, hemma: k.hemma.get(p.id) ?? 0, favorit: k.favoriter.has(p.id), passarInte: passarInteFor(p, k.behov) }
}

/** Den egna rätten i turen som heter exakt så, utan hänsyn till stora och små bokstäver, om den finns. */
export function rattMedNamn(ratter: readonly Ratt[], namn: string): Ratt | undefined {
  const n = namn.trim().toLowerCase()
  return egnaRatter(ratter).find((r) => r.namn.trim().toLowerCase() === n)
}

/**
 * Förslagen när man har skrivit något. Först alltid "Lägg till" med det man har skrivit som en egen rätt, utom när
 * turen redan har en egen rätt med exakt det namnet: då står den först. Sedan rätter hemma, turens egna rätter, påsar
 * och recept, var för sig sorterade efter hur väl de passar. Påsarna för måltiden kommer före andra, och de som inte
 * passar någon i gruppen sist, med namnen.
 */
export function forslag(sok: string, k: Kallor): Forslag[] {
  const s = sok.trim()
  if (!s) return []
  const ut: Forslag[] = []
  const samma = rattMedNamn(k.ratter, s)
  ut.push(samma ? { typ: 'egen', nyckel: `egen:${samma.id}`, ratt: samma } : { typ: 'fritext', nyckel: 'fritext', namn: s.charAt(0).toUpperCase() + s.slice(1) })

  const sortera = <T>(lista: readonly T[], text: (x: T) => string, extra: (x: T) => number = () => 0) =>
    lista
      .map((x) => ({ x, p: traffpoang(text(x), s) }))
      .filter((t) => t.p > 0)
      .sort((a, b) => b.p - a.p || extra(b.x) - extra(a.x) || text(a.x).localeCompare(text(b.x), 'sv'))
      .map((t) => t.x)

  for (const r of sortera(k.ratterHemma, (r) => r.namn)) ut.push({ typ: 'hemma', nyckel: `hemma:${r.id}`, ratt: r })
  for (const r of sortera(egnaRatter(k.ratter), (r) => r.namn)) if (r.id !== samma?.id) ut.push({ typ: 'egen', nyckel: `egen:${r.id}`, ratt: r })

  const pasar = k.pasar
    .filter((p) => paseMatchar(p, s))
    .map((p) => ({
      f: paseForslag(p, k),
      poang: Math.max(1, traffpoang(p.svenskt_namn ?? '', s), traffpoang(p.namn, s), traffpoang(pasnamn(p), s), ...p.andra_namn.map((n) => traffpoang(n, s))),
    }))
    .sort(
      (a, b) =>
        Number(a.f.passarInte.length > 0) - Number(b.f.passarInte.length > 0) ||
        Number(PASAR_TILL[k.maltid].includes(b.f.pase.maltid)) - Number(PASAR_TILL[k.maltid].includes(a.f.pase.maltid)) ||
        Number(b.f.hemma > 0) - Number(a.f.hemma > 0) ||
        Number(b.f.favorit) - Number(a.f.favorit) ||
        b.poang - a.poang ||
        (a.f.pase.svenskt_namn ?? a.f.pase.namn).localeCompare(b.f.pase.svenskt_namn ?? b.f.pase.namn, 'sv'),
    )
  for (const { f } of pasar) ut.push(f)

  for (const r of sortera(k.recept, (r) => r.namn)) ut.push({ typ: 'recept', nyckel: `recept:${r.id}`, recept: r })
  for (const r of sortera(k.katalogrecept, (r) => r.namn)) ut.push({ typ: 'katalogrecept', nyckel: `katalogrecept:${r.id}`, recept: r })
  return ut
}

/**
 * Det som visas innan man har skrivit något: det man har hemma, turens egna rätter, favoriterna och påsarna man använt
 * senast. Varje sak står i den första gruppen den hör till. Tomma grupper visas inte.
 */
export function forslagUtanSok(k: Kallor): Forslagsgrupp[] {
  const perId = new Map(k.pasar.map((p) => [p.id, p]))
  const visade = new Set<string>()
  const pasar = (ids: Iterable<string>) =>
    [...ids]
      .filter((id) => perId.has(id) && !visade.has(id))
      .map((id) => {
        visade.add(id)
        return paseForslag(perId.get(id)!, k)
      })
  const namn = (id: string) => (perId.get(id)?.svenskt_namn ?? perId.get(id)?.namn ?? '')
  const iNamnordning = (ids: Iterable<string>) => [...ids].sort((a, b) => namn(a).localeCompare(namn(b), 'sv'))
  const grupper: Forslagsgrupp[] = [
    { rubrik: 'Hemma', forslag: [...k.ratterHemma.map((r): Forslag => ({ typ: 'hemma', nyckel: `hemma:${r.id}`, ratt: r })), ...pasar(iNamnordning(k.hemma.keys()))] },
    { rubrik: 'Turens egna rätter', forslag: egnaRatter(k.ratter).map((r): Forslag => ({ typ: 'egen', nyckel: `egen:${r.id}`, ratt: r })) },
    { rubrik: 'Favoriter', forslag: pasar(iNamnordning(k.favoriter)) },
    { rubrik: 'Senast använda', forslag: pasar(k.senast) },
  ]
  return grupper.filter((g) => g.forslag.length > 0)
}

/** Vad som ska stå om ätarna: "4 portioner", eller vilka som inte får något. */
export function portionstext(atare: readonly string[], personer: readonly { id: string; namn: string }[]): string {
  const n = atare.length
  const portioner = n === 1 ? '1 portion' : `${n} portioner`
  const utan = personer.filter((p) => !atare.includes(p.id)).map((p) => p.namn)
  if (n === 0) return 'Ingen äter. Välj minst en.'
  if (utan.length === 0) return portioner
  return `${portioner}. ${uppraknade(utan)} får inget här.`
}
