// Zonerna i Mitt förråd: Överkropp, Ryggsäckar och de andra urvalen i kategorimenyn och bilden. Kläder, skor och
// ryggsäckar delas i zoner, så att varje sak finns i minst en. Övriga kategorier väljs hela. Rena funktioner utan databas.
import { kategoriFor, type KategoriNyckel } from './forrad'
import type { Forradssak } from '@/lib/typer'

export type Scen = 'klader' | 'utrustning'

/** Namnen på de två bilderna, och på grupperna i kategorimenyn. */
export const SCENNAMN: Record<Scen, string> = { klader: 'Kläder och skor', utrustning: 'Utrustning' }

/** En sort i zonen: en underkategori, med namnet den har här. Regnkläder på överkroppen är skaljackor. */
interface Zonsort {
  under: string
  etikett: string
}

interface Zondata {
  nyckel: string
  etikett: string
  scen: Scen
  /** Kategorin där zonens saker ligger. Fötter har saker ur både kläder och skor. */
  kategori: KategoriNyckel
  sorter: readonly Zonsort[]
}

/** Zonerna i menyns ordning. Kläderna uppifrån och ner, som på vandraren. */
export const ZONER = [
  {
    nyckel: 'ryggsackar',
    etikett: 'Ryggsäckar',
    scen: 'utrustning',
    kategori: 'packning',
    sorter: [
      { under: 'ryggsack', etikett: 'Ryggsäckar' },
      { under: 'dagsryggsack', etikett: 'Dagsryggsäckar' },
    ],
  },
  {
    nyckel: 'packpasar',
    etikett: 'Packpåsar och tillbehör',
    scen: 'utrustning',
    kategori: 'packning',
    sorter: [
      { under: 'packpasar', etikett: 'Packpåsar och organisering' },
      { under: 'regnskydd', etikett: 'Regnskydd och innersäck' },
      { under: 'ryggsackstillbehor', etikett: 'Tillbehör' },
    ],
  },
  {
    nyckel: 'huvud',
    etikett: 'Huvud',
    scen: 'klader',
    kategori: 'klader',
    sorter: [
      { under: 'huvudbonad', etikett: 'Mössor' },
      { under: 'keps', etikett: 'Kepsar och hattar' },
      { under: 'buff', etikett: 'Buffar och halsvärmare' },
      { under: 'pannband', etikett: 'Pannband' },
      { under: 'solglasogon', etikett: 'Solglasögon' },
      { under: 'myggklader', etikett: 'Myggnät och myggkläder' },
    ],
  },
  {
    nyckel: 'overkropp',
    etikett: 'Överkropp',
    scen: 'klader',
    kategori: 'klader',
    sorter: [
      { under: 'understall', etikett: 'Underställ' },
      { under: 'trojor', etikett: 'Tröjor' },
      { under: 'mellanlager', etikett: 'Mellanlager' },
      { under: 'vindklader', etikett: 'Vindjackor' },
      { under: 'regnklader', etikett: 'Skaljackor' },
      { under: 'isolering', etikett: 'Förstärkning' },
      { under: 'bh', etikett: 'Bh och sport-bh' },
    ],
  },
  { nyckel: 'hander', etikett: 'Händer', scen: 'klader', kategori: 'klader', sorter: [{ under: 'handskar', etikett: 'Handskar och vantar' }] },
  {
    nyckel: 'ben',
    etikett: 'Ben',
    scen: 'klader',
    kategori: 'klader',
    sorter: [
      { under: 'byxor', etikett: 'Byxor och shorts' },
      { under: 'regnklader', etikett: 'Skalbyxor' },
      { under: 'vindklader', etikett: 'Vindbyxor' },
      { under: 'isolering', etikett: 'Värmebyxor' },
      { under: 'mellanlager', etikett: 'Mellanlager' },
      { under: 'understall', etikett: 'Underställ' },
      { under: 'underklader', etikett: 'Kalsonger' },
      { under: 'trosor', etikett: 'Trosor' },
    ],
  },
  {
    nyckel: 'fotter',
    etikett: 'Fötter',
    scen: 'klader',
    kategori: 'klader',
    sorter: [
      { under: 'kangor', etikett: 'Kängor och vandringsskor' },
      { under: 'lagerskor', etikett: 'Lägerskor och sandaler' },
      { under: 'strumpor', etikett: 'Strumpor' },
      { under: 'damasker', etikett: 'Damasker' },
      { under: 'broddar', etikett: 'Broddar' },
    ],
  },
  // Kläder utan sort, när inte heller namnet säger var de hör hemma.
  { nyckel: 'ovriga_klader', etikett: 'Övriga kläder', scen: 'klader', kategori: 'klader', sorter: [] },
] as const satisfies readonly Zondata[]

export type ZonNyckel = (typeof ZONER)[number]['nyckel']
type Zon = Zondata & { nyckel: ZonNyckel }

const ALLA: readonly Zon[] = ZONER

export const arZon = (varde: string): varde is ZonNyckel => ALLA.some((z) => z.nyckel === varde)

export const zonFor = (nyckel: ZonNyckel): Zon => ALLA.find((z) => z.nyckel === nyckel)!

export const zonerFor = (kategori: string): Zon[] => ALLA.filter((z) => z.kategori === kategori)

/** Sorterna som finns både för överkroppen och benen. Plagget avgör, annars namnet. */
const BADA = ['regnklader', 'vindklader', 'isolering', 'mellanlager', 'understall']
const BENPLAGG = ['byxor', 'zipoff', 'shorts', 'kjol', 'kalsonger']
const BENNAMN = /byx|shorts|kjol|kalsong|tights|leggings|pants|trousers|bottom|långjohn|long ?john/i

/** Saker utan sort läggs efter namnet, så att en egen "Fleecetröja" också finns under Överkropp. */
const EFTER_NAMN: Partial<Record<KategoriNyckel, readonly (readonly [RegExp, ZonNyckel])[]>> = {
  klader: [
    [BENNAMN, 'ben'],
    [/jack|tröj|väst|skjort|fleece|anorak|t-shirt|hood/i, 'overkropp'],
    [/mössa|keps|hatt|buff|pannband/i, 'huvud'],
    [/handsk|vant/i, 'hander'],
    [/strump|sock/i, 'fotter'],
    [/./, 'ovriga_klader'],
  ],
  packning: [
    [/ryggsäck/i, 'ryggsackar'],
    [/./, 'packpasar'],
  ],
  skor: [[/./, 'fotter']],
}

type Plagg = Pick<Forradssak, 'kategori' | 'underkategori' | 'namn' | 'produkter' | 'egenskaper'>

/** Zonerna en sak hör till. Nästan alltid en: en overall hör till både överkroppen och benen, och en kastrull till ingen. */
export function sakensZoner(sak: Plagg): ZonNyckel[] {
  const { underkategori } = sak
  if (!underkategori) {
    const kategori = kategoriFor(sak.kategori).nyckel as KategoriNyckel
    const traff = EFTER_NAMN[kategori]?.find(([namn]) => namn.test(sak.namn))
    return traff ? [traff[1]] : []
  }
  if (BADA.includes(underkategori)) {
    const plagg = sak.produkter?.egenskaper?.plagg ?? sak.egenskaper?.plagg
    if (plagg === 'overall') return ['overkropp', 'ben']
    return [(typeof plagg === 'string' ? BENPLAGG.includes(plagg) : BENNAMN.test(sak.namn)) ? 'ben' : 'overkropp']
  }
  return ALLA.filter((z) => z.sorter.some((s) => s.under === underkategori)).map((z) => z.nyckel)
}

export const iZon = (sak: Plagg, zon: ZonNyckel): boolean => sakensZoner(sak).includes(zon)

/** Sakerna i zonen grupperade efter sort, i zonens ordning och de utan sort sist. Bara sorter med saker, och ordningen inom sorten behålls. */
export function grupperaZon<T extends Plagg>(zon: ZonNyckel, saker: readonly T[]): { nyckel: string; etikett: string; saker: T[] }[] {
  const med = saker.filter((s) => iZon(s, zon))
  return [
    ...zonFor(zon).sorter.map((s) => ({ nyckel: s.under, etikett: s.etikett, saker: med.filter((sak) => sak.underkategori === s.under) })),
    { nyckel: 'ovrigt', etikett: 'Övrigt', saker: med.filter((sak) => !sak.underkategori) },
  ].filter((g) => g.saker.length > 0)
}

/** Det som går att trycka på i bilden av förrådet: en zon eller en hel kategori. */
export type Bildval = { zon: ZonNyckel } | { kategori: KategoriNyckel }

/** Nyckeln för ett val i bilden, till exempel overkropp eller kok. Zoner och kategorier har aldrig samma nyckel. */
export const bildnyckel = (val: Bildval): string => ('zon' in val ? val.zon : val.kategori)

export interface Bildplats {
  val: Bildval
  etikett: string
}

const kategoriplats = (kategori: KategoriNyckel, etikett: string): Bildplats => ({ val: { kategori }, etikett })
const zonplats = (zon: ZonNyckel): Bildplats => ({ val: { zon }, etikett: zonFor(zon).etikett })

/** Platserna i varje bild, i den ordning tangentbordet går igenom dem. */
export const BILDPLATSER: Record<Scen, readonly Bildplats[]> = {
  // Hunden står bredvid vandraren, men bara när man har valt det.
  klader: [...(['huvud', 'overkropp', 'hander', 'ben', 'fotter'] as const).map(zonplats), kategoriplats('hund', 'Hund')],
  utrustning: [
    zonplats('ryggsackar'),
    { val: { zon: 'packpasar' }, etikett: 'Packpåsar' },
    kategoriplats('talt', 'Tält'),
    kategoriplats('sova', 'Sova'),
    kategoriplats('kok', 'Kök'),
    kategoriplats('vatten', 'Vatten'),
    kategoriplats('prylar', 'Prylar'),
    kategoriplats('sakerhet', 'Säkerhet'),
    kategoriplats('verktyg', 'Verktyg'),
    kategoriplats('medicin', 'Medicin'),
    kategoriplats('vinter', 'Vinter'),
    kategoriplats('hygien', 'Hygien'),
    kategoriplats('ovrigt', 'Övrigt'),
  ],
}

/** Platserna i bilden som hör till det man tittar på, för konturen. En hel kategori markerar allt i bilden som hör dit. */
export function markeradePlatser(val: { kategori: string; zon?: ZonNyckel }): ReadonlySet<string> {
  if (val.zon) return new Set([val.zon])
  if (!val.kategori) return new Set()
  if (val.kategori === 'skor') return new Set(['fotter'])
  return new Set([val.kategori, ...zonerFor(val.kategori).map((z) => z.nyckel)])
}

/** Bilden där valet syns, eller null när inget är valt. */
export function scenFor(val: { kategori: string; zon?: ZonNyckel }): Scen | null {
  if (!val.kategori) return null
  return ['klader', 'skor', 'hund'].includes(val.kategori) ? 'klader' : 'utrustning'
}
