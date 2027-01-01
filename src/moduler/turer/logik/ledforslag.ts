// Lederna man får förslag på i Hitta och på Hem, valda för hand. km är ledens längd i public/osm/hojd och hogst dess
// högsta punkt, och fran och till står åt samma håll som höjderna där. ledforslag.test.ts säger till om de ändras.
import type { Turplats } from '@/moduler/turer/logik/nytur'

export const LANDSKAP = [
  { nyckel: 'fjall', namn: 'Fjäll' },
  { nyckel: 'kust', namn: 'Kust' },
  { nyckel: 'skog', namn: 'Skog' },
] as const
export type Landskap = (typeof LANDSKAP)[number]['nyckel']

export interface Ledforslag {
  /** Samma namn som i public/osm/leder.json, så att Ny tur hittar leden. */
  led: string
  landskap: Landskap
  /** Var den går, som en rad under namnet. */
  vag: string
  /** Saknas när kartan inte ger en säker längd. Då står dagar i stället, och ingen höjdkurva visas. */
  km?: number
  hogst?: number
  /** Går före dagarna som räknas ur km. */
  dagar?: number
  /** Höjdfilen har två varv av rundan. km är ett varv, och kurvan visar ett. */
  varv?: true
  land?: 'Norge'
}

export const LEDFORSLAG: readonly Ledforslag[] = [
  { led: 'Jämtlandstriangeln', landskap: 'fjall', vag: 'Storulvån, Blåhammaren och Sylarna', km: 46, hogst: 1083, dagar: 3, varv: true },
  { led: 'Dag Hammarskjöldsleden', landskap: 'fjall', vag: 'Abisko till Nikkaluokta', km: 102, hogst: 1132 },
  { led: 'Padjelantaleden', landskap: 'fjall', vag: 'Änonjálmme till Kvikkjokk', km: 136, hogst: 951 },
  { led: 'Lapplandsleden', landskap: 'fjall', vag: 'Hemavan till Borgafjäll', km: 184, hogst: 1176 },
  { led: 'Södra Kungsleden', landskap: 'fjall', vag: 'Storlien till Sälen', km: 346, hogst: 1192 },
  { led: 'Kungsleden', landskap: 'fjall', vag: 'Abisko till Hemavan', km: 471, hogst: 1133 },
  { led: 'Jotunheimstien', landskap: 'fjall', vag: 'Gjendesheim till Oslo', km: 325, hogst: 1526, land: 'Norge' },
  { led: 'Rondanestien', landskap: 'fjall', vag: 'Hjerkinn till Oslo', km: 432, hogst: 1432, land: 'Norge' },
  { led: 'Skåneleden 7: Sydkust', landskap: 'kust', vag: 'Skåre till Ystad', km: 64, hogst: 23 },
  { led: 'Kullaleden', landskap: 'kust', vag: 'Utvälinge till Helsingborg', km: 69, hogst: 155 },
  { led: 'Mörbylångaleden', landskap: 'kust', vag: 'Färjestaden till Ottenby', km: 83, hogst: 49 },
  { led: 'Höga Kusten-leden', landskap: 'kust', vag: 'Örnsköldsvik till Hornöberget', km: 136, hogst: 292 },
  { led: 'Skåneleden 4: Österlen', landskap: 'kust', vag: 'En runda från Ystad', km: 159, hogst: 132 },
  { led: 'Roslagsleden', landskap: 'kust', vag: 'Grisslehamn till Danderyd', km: 173, hogst: 68 },
  { led: 'Kuststigen', landskap: 'kust', vag: 'Svinesund till Öckerö', km: 376, hogst: 222 },
  { led: 'Vildmarksleden', landskap: 'skog', vag: 'Skatås till Hindås', km: 39, hogst: 183 },
  { led: 'John Bauerleden', landskap: 'skog', vag: 'Gränna till Huskvarna', km: 50, hogst: 328 },
  { led: 'Gotaleden', landskap: 'skog', vag: 'Göteborg till Alingsås', km: 76, hogst: 182 },
  { led: 'Vasaloppsleden', landskap: 'skog', vag: 'Berga by i Sälen till Mora', km: 89, hogst: 533 },
  { led: 'Munkastigen', landskap: 'skog', vag: 'Riseberga till Olshammar', km: 95, hogst: 212 },
  { led: 'Sjuhäradsleden', landskap: 'skog', vag: 'Hindås till Mullsjö', km: 143, hogst: 320 },
  { led: 'Tjustleden', landskap: 'skog', vag: 'Falerum till Mörtfors', km: 154, hogst: 147 },
  { led: 'Skåneleden 3: Ås till ås', landskap: 'skog', vag: 'Åstorp till Brösarp', km: 159, hogst: 209 },
  { led: 'Västra Vätterleden', landskap: 'skog', vag: 'Stenkällegården till Mullsjö', km: 160, hogst: 328 },
  { led: 'Blekingeleden', landskap: 'skog', vag: 'Sölvesborg till Bröms', km: 267, hogst: 172 },
  { led: 'Bergslagsleden', landskap: 'skog', vag: 'Kloten till Stenkällegården', km: 281, hogst: 395 },
  { led: 'Bohusleden', landskap: 'skog', vag: 'Strömstad till Kungsbacka', km: 350, hogst: 219 },
]

/** Så långt räknar vi att man går på en dag, i km. */
const KM_PER_DAG = 15

/** Ungefär hur många dagar leden tar. */
export const dagarFor = (l: Pick<Ledforslag, 'km' | 'dagar'>): number => l.dagar ?? Math.max(1, Math.round((l.km ?? 0) / KM_PER_DAG))

export const LANGDER = [
  { nyckel: 'dag', namn: 'En dag' },
  { nyckel: 'helg', namn: 'En helg' },
  { nyckel: 'vecka', namn: 'En vecka' },
  { nyckel: 'langre', namn: 'Längre' },
] as const
export type Langd = (typeof LANGDER)[number]['nyckel']

/** En helg är högst tre dagar, och en vecka högst nio: veckan med helgerna på båda sidor. */
export function langdFor(l: Pick<Ledforslag, 'km' | 'dagar'>): Langd {
  const dagar = dagarFor(l)
  return dagar <= 1 ? 'dag' : dagar <= 3 ? 'helg' : dagar <= 9 ? 'vecka' : 'langre'
}

/** Leden som en vald plats i Ny tur. En lokal led har sitt län, så att man ser vilken det är. */
export const tillPlats = (l: Pick<Ledforslag, 'led' | 'land'> & { lan?: readonly string[] }): Turplats => ({ sort: 'led', namn: l.led, var: l.land ?? (l.lan?.length === 1 ? l.lan[0] : 'Sverige') })
