// De sex frågorna efter turen: vad användes inte, vad saknades, räckte maten, räckte gasen, vad är bra att komma ihåg och
// vilket betyg får turen. Svaren sparas som personliga lärdomar (Kom ihåg till nästa tur), så att de visas i nästa tur.
// Rena funktioner utan databas.
import { dagarFran } from '@/lib/datum'
import { arSvar, INLEDNING, MAX_LARDOM, type Amne } from '@/moduler/komihag'
import { attPacka, statusnyckel, tyngstForst } from '@/moduler/packning'
import { lage, sistaDag, type TurIListan } from '@/moduler/turer/logik/turlista'
import { KATEGORIER, kategoriFor, underkategorierFor, type KategoriNyckel } from '@/moduler/utrustning'
import type { PackradRad, PackstatusRad } from '@/lib/typer'

/** Så länge efter hemkomsten frågar appen. */
export const FRAGA_DAGAR = 30

/** Så många rader går det att skriva på en fråga. */
export const RADER_MAX = 20

/** Högsta antalet tecken i ett fritt svar, så att lärdomen med sin inledning får plats. */
export const SVAR_MAX = MAX_LARDOM - 40

export const MATSVAR = [
  { varde: 'lagom', namn: 'Lagom' },
  { varde: 'lite', namn: 'För lite' },
  { varde: 'mycket', namn: 'För mycket' },
] as const

export type Matsvar = (typeof MATSVAR)[number]['varde']

export const BETYGSVAL = ['1', '2', '3', '4', '5'].map((b) => ({ varde: b, namn: b }))

export interface Efterfragor {
  /** Namnen på sakerna man aldrig använde. */
  anvandeInte: readonly string[]
  /** Något mer man inte använde, med egna ord. */
  anvandeInteAnnat: string
  /** En sak per rad. */
  saknade: readonly string[]
  mat: Matsvar | null
  matkommentar: string
  gas: Matsvar | null
  gaskommentar: string
  minns: readonly string[]
  /** Ett av värdena i BETYGSVAL. */
  betyg: string | null
}

export const INGA_SVAR: Efterfragor = { anvandeInte: [], anvandeInteAnnat: '', saknade: [''], mat: null, matkommentar: '', gas: null, gaskommentar: '', minns: [''], betyg: null }

/** Raderna som något är skrivet på. */
export const ifyllda = (rader: readonly string[]) => rader.map((r) => r.trim()).filter(Boolean)

/** Namnen i en eller flera lärdomar, så att en lång lista inte blir längre än vad en lärdom får vara. */
function namnrader(inledning: string, namn: readonly string[]): string[] {
  const rader: string[] = []
  let rad = ''
  for (const n of namn) {
    const med = rad ? `${rad}, ${n}` : `${inledning}${n}`
    if (rad && med.length > MAX_LARDOM) {
      rader.push(rad)
      rad = `${inledning}${n}`
    } else rad = med
  }
  return rad ? [...rader, rad] : rader
}

/** Svaren som lärdomar. Tomma svar hoppas över, och en kommentar om maten eller gasen räcker som svar. */
export function svarSomLardomar(svar: Efterfragor): { amne: Amne; text: string }[] {
  const rackte = (val: Matsvar | null, kommentar: string) => [MATSVAR.find((m) => m.varde === val)?.namn.toLowerCase(), kommentar.trim()].filter(Boolean).join('. ')
  const mat = rackte(svar.mat, svar.matkommentar)
  const gas = rackte(svar.gas, svar.gaskommentar)
  // Kommatecknet skiljer sakerna åt i lärdomen, så ett i sakens eget namn ("Tält, 2 pers") tas bort.
  const oanvant = [...svar.anvandeInte.map((n) => n.replaceAll(', ', ' ')), ...ifyllda([svar.anvandeInteAnnat])]
  return [
    ...namnrader(INLEDNING.anvandeInte, oanvant).map((text) => ({ amne: 'packning' as const, text })),
    ...namnrader(INLEDNING.saknade, ifyllda(svar.saknade)).map((text) => ({ amne: 'packning' as const, text })),
    ...(mat ? [{ amne: 'mat' as const, text: INLEDNING.mat + mat }] : []),
    ...(gas ? [{ amne: 'mat' as const, text: INLEDNING.gas + gas }] : []),
    ...ifyllda(svar.minns).map((m) => ({ amne: 'ovrigt' as const, text: INLEDNING.minns + m })),
    ...(svar.betyg ? [{ amne: 'ovrigt' as const, text: `${INLEDNING.betyg}${svar.betyg} av 5` }] : []),
  ]
}

/** En sak man hade med sig, med kategorin i packlistan. */
export type Medsak = Pick<PackradRad, 'namn' | 'kategori' | 'underkategori'>

/** Det man själv hade med sig, tyngst först, med namnet på ens egen modell. Samma namn står en gång. */
export function sakerJagHade(rader: readonly PackradRad[], status: ReadonlyMap<string, PackstatusRad>, mittId: string): Medsak[] {
  const saker = new Map<string, Medsak>()
  for (const r of tyngstForst(attPacka(rader, mittId, status), status, mittId)) {
    const namn = (r.alla && status.get(statusnyckel(r.id, mittId))?.namn) || r.namn
    if (!saker.has(namn)) saker.set(namn, { namn, kategori: r.kategori, underkategori: r.underkategori })
  }
  return [...saker.values()]
}

export interface Medkategori {
  nyckel: KategoriNyckel
  etikett: string
  namn: string[]
  /** Underkategorierna med sina saker. etikett är null när inget i kategorin har en underkategori. */
  under: { nyckel: string; etikett: string | null; namn: string[] }[]
}

/** Sakerna per kategori och underkategori, i förrådets ordning. Saker utan underkategori står sist under Övrigt. */
export function perKategori(saker: readonly Medsak[]): Medkategori[] {
  return KATEGORIER.flatMap((k) => {
    const egna = saker.filter((s) => kategoriFor(s.kategori).nyckel === k.nyckel)
    if (egna.length === 0) return []
    const sorter = underkategorierFor(k.nyckel)
    const under: Medkategori['under'] = sorter.map((u) => ({ nyckel: u.nyckel, etikett: u.etikett, namn: egna.filter((s) => s.underkategori === u.nyckel).map((s) => s.namn) })).filter((u) => u.namn.length > 0)
    const ovriga = egna.filter((s) => !sorter.some((u) => u.nyckel === s.underkategori)).map((s) => s.namn)
    if (ovriga.length > 0) under.push({ nyckel: 'ovrigt', etikett: under.length > 0 ? 'Övrigt' : null, namn: ovriga })
    return [{ nyckel: k.nyckel, etikett: k.etikett, namn: egna.map((s) => s.namn), under }]
  })
}

/** Det som behövs för att veta när en tur tog slut. */
export type Avslutad = Pick<TurIListan, 'id' | 'namn' | 'avresa' | 'hemkomst' | 'dagar'>

/**
 * Turen appen ska fråga om: den som slutade senast, om den slutade för högst 30 dagar sedan, man inte redan har svarat
 * och inte har valt att slippa svara. Annars null.
 */
export function turAttFraga<T extends Avslutad>(
  turer: readonly T[],
  lardomar: readonly { tur_id: string | null; text: string }[],
  idag: string,
  inteNu: (turId: string) => boolean,
): T | null {
  const slut = turer
    .filter((t) => lage(t, idag) === 'tidigare' && dagarFran(sistaDag(t)!, idag) <= FRAGA_DAGAR)
    .sort((a, b) => sistaDag(b)!.localeCompare(sistaDag(a)!))
  return slut.find((t) => !inteNu(t.id) && !lardomar.some((l) => l.tur_id === t.id && arSvar(l.text))) ?? null
}
