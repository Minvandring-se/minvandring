// Lägg till i en måltid: förslagen under fältet "Vad blir det?". Rena funktioner utan databas.
import { varningar, type Behov } from './kost'
import { ALLA_DELAR, atsAnnanstans, PASAR_TILL, paseMatchar, pasnamn } from './mat'
import type { Katalogrecept } from './receptkatalog'
import { rangordnaVaror, varunamnFor, type Katalogforslag } from './varukatalog'
import { tolkaTal, type TolkadIngrediens } from './mat'
import { sokniva } from '@/lib/sok'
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
  /** En vara ur butiksvarorna. Den läggs i turen som en egen rätt med varan som enda ingrediens. */
  | { typ: 'butik'; nyckel: string; vara: Katalogforslag }

export interface Kallor {
  /** Matkatalogen, eller tom medan den hämtas. */
  pasar: readonly Matprodukt[]
  /** Turens rätter. Påsarnas rätter hoppas över, de står som påsar. */
  ratter: readonly Ratt[]
  recept: readonly Recept[]
  katalogrecept: readonly Katalogrecept[]
  /** Butiksvarorna som databasen hittade för det man har skrivit. */
  butiksvaror?: readonly Katalogforslag[]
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
 * Hur väl en text passar det man har skrivit, i sökordningen från sokniva men med högst först: 5 när texten är exakt
 * det, 4 när första ordet är det, 3 för ett sammansatt ord som slutar på det, 2 när första ordet börjar på det, 1
 * när det finns någon annanstans, och 0 annars.
 */
export function traffpoang(text: string, sok: string): number {
  const n = sokniva(text, sok)
  return n === null ? 0 : 5 - n
}

const egnaRatter = (ratter: readonly Ratt[]) => ratter.filter((r) => !r.matprodukt_id && !atsAnnanstans(r))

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
  for (const v of rangordnaVaror(k.butiksvaror ?? [], s, Infinity)) ut.push({ typ: 'butik', nyckel: `butik:${v.id}`, vara: v })
  return ut
}

/** Filtren under sökfältet i Lägg till. Inget valt filter ('alla') visar allt, också butiksvarorna. */
export const FLIKAR = [
  { nyckel: 'recept', namn: 'Recept' },
  { nyckel: 'pasar', namn: 'Frystorkat' },
  { nyckel: 'skafferi', namn: 'Mitt skafferi' },
] as const
export type Flik = 'alla' | (typeof FLIKAR)[number]['nyckel']

/** Början på "Inga recept för …" när ett filter saknar träffar. */
export const FLIKORD: Record<Exclude<Flik, 'alla'>, string> = { recept: 'Inga recept', pasar: 'Inget frystorkat', skafferi: 'Inget i Mitt skafferi' }

/** Om förslaget hör till filtret. Fritexten hör till alla, och turens egna rätter och butiksvarorna bara till inget filter. */
export function iFlik(f: Forslag, flik: Flik): boolean {
  switch (flik) {
    case 'alla':
      return true
    case 'recept':
      return f.typ === 'fritext' || f.typ === 'recept' || f.typ === 'katalogrecept'
    case 'pasar':
      return f.typ === 'fritext' || f.typ === 'pase'
    case 'skafferi':
      return f.typ === 'fritext' || f.typ === 'hemma' || (f.typ === 'pase' && f.hemma > 0)
  }
}

/**
 * Förslagen i en flik: i Alla står fritexten (eller turens rätt med samma namn) först, i de andra flikarna sist, så
 * att man ser det fliken handlar om först men alltid kan skriva sin egen.
 */
export function forslagIFlik(alla: readonly Forslag[], flik: Flik): Forslag[] {
  if (flik === 'alla') return [...alla]
  const valda = alla.filter((f) => iFlik(f, flik))
  return [...valda.filter((f) => f.typ !== 'fritext'), ...valda.filter((f) => f.typ === 'fritext')]
}

/** Antalet träffar i varje flik, utan fritexten och turens egna rätter. */
export function antalIFlikar(alla: readonly Forslag[]): Record<Flik, number> {
  const antal = (flik: Flik) => alla.filter((f) => f.typ !== 'fritext' && (flik === 'alla' ? f.typ !== 'egen' : iFlik(f, flik))).length
  return { alla: antal('alla'), recept: antal('recept'), pasar: antal('pasar'), skafferi: antal('skafferi') }
}

/**
 * Det som visas i en flik innan man har skrivit något. Alla som forslagUtanSok, Recept alla recept i bokstavsordning,
 * och de andra det i forslagUtanSok som hör till fliken. Butiksvarorna visas först när man söker.
 */
export function grupperIFlik(k: Kallor, flik: Flik): Forslagsgrupp[] {
  if (flik === 'recept') {
    const namnordning = <T extends { namn: string }>(l: readonly T[]) => [...l].sort((a, b) => a.namn.localeCompare(b.namn, 'sv'))
    return [
      { rubrik: 'Dina recept', forslag: namnordning(k.recept).map((r): Forslag => ({ typ: 'recept', nyckel: `recept:${r.id}`, recept: r })) },
      { rubrik: 'MinVandrings recept', forslag: namnordning(k.katalogrecept).map((r): Forslag => ({ typ: 'katalogrecept', nyckel: `katalogrecept:${r.id}`, recept: r })) },
    ].filter((g) => g.forslag.length > 0)
  }
  return forslagUtanSok(k)
    .map((g) => ({ ...g, forslag: g.forslag.filter((f) => iFlik(f, flik)) }))
    .filter((g) => g.forslag.length > 0)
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
  // Påsarna för måltiden först, så att en lunch inte börjar med gröt. Sorteringen är stabil.
  const passar = (id: string) => (PASAR_TILL[k.maltid].includes(perId.get(id)?.maltid ?? 'mellanmal') ? 0 : 1)
  const forMaltiden = (ids: Iterable<string>) => [...ids].sort((a, b) => passar(a) - passar(b))
  const iNamnordning = (ids: Iterable<string>) => [...ids].sort((a, b) => namn(a).localeCompare(namn(b), 'sv'))
  const grupper: Forslagsgrupp[] = [
    { rubrik: 'Mitt skafferi', forslag: [...k.ratterHemma.map((r): Forslag => ({ typ: 'hemma', nyckel: `hemma:${r.id}`, ratt: r })), ...pasar(forMaltiden(iNamnordning(k.hemma.keys())))] },
    { rubrik: 'Turens egna rätter', forslag: egnaRatter(k.ratter).map((r): Forslag => ({ typ: 'egen', nyckel: `egen:${r.id}`, ratt: r })) },
    { rubrik: 'Favoriter', forslag: pasar(forMaltiden(iNamnordning(k.favoriter))) },
    { rubrik: 'Senast använda', forslag: pasar(forMaltiden(k.senast)) },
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

/** Hur många förpackningar av en butiksvara som föreslås: så många som räcker åt ätarna efter portionen, annars en. */
export function forslagForpackningar(v: Pick<Katalogforslag, 'forpackning_g' | 'portion_g'>, atare: number): number {
  if (!v.portion_g || v.forpackning_g <= 0) return 1
  return Math.max(1, Math.ceil((v.portion_g * Math.max(1, atare)) / v.forpackning_g))
}

/**
 * Ingrediensen för en butiksvara som läggs i en måltid: förpackningarna delas på ätarna och sparas i gram per
 * portion, med kopplingen till varan för allergenerna. Gram i stället för st, så att en burk för tre inte blir 0,99 st
 * i inköpslistan.
 */
export function raderForButiksvara(
  v: Pick<Katalogforslag, 'id' | 'marke' | 'namn' | 'forpackning_g' | 'kcal_per_100g' | 'protein_per_100g'>,
  antal: string,
  atare: number,
): { ok: true; rader: TolkadIngrediens[] } | { ok: false; fel: string } {
  const n = tolkaTal(antal)
  if (n === null || !Number.isFinite(n) || n < 0.5 || n > 99) return { ok: false, fel: 'Skriv hur många förpackningar, mellan 0,5 och 99.' }
  const perPortion = Math.round(((n * v.forpackning_g) / Math.max(1, atare)) * 100) / 100
  if (perPortion < 1 || perPortion > 5000) return { ok: false, fel: 'Det blir för mycket eller för lite per portion. Ändra antalet förpackningar.' }
  return {
    ok: true,
    rader: [{ vara: varunamnFor(v), mangd: perPortion, enhet: 'g', gram: Math.round(perPortion), kcalPer100g: Math.round(v.kcal_per_100g), proteinPer100g: v.protein_per_100g, varukatalogId: v.id }],
  }
}

/**
 * Vem som bär det man lägger till i en måltid, tills man väljer själv: en påse som flera äter bär var och en sin del
 * av (Alla delar), så att varje ätare bär sin egen påse. En egen rätt, ett recept och annat bär den som lägger till.
 */
export function standardBarare(val: Pick<Forslag, 'typ'>, atare: number, jag: string | null): string | null {
  return val.typ === 'pase' && atare > 1 ? ALLA_DELAR : jag
}
