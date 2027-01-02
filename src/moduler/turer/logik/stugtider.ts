// När STF:s stugor och fjällstationer är öppna, så att appen säger till om en natt hamnar när det är stängt. Skrivna för
// hand från STF:s sida om varje stuga, kontrollerade 2026-12-30, Tjäktja, Kebnekaise,
// Tarfala, Vistas, Nallo, Unna Allakas, Kårsavagge, Hukejaure, Vaimok, Pieskehaure, Helags, Fältjägaren, Stensdalen,
// Vålåstugan, Akka, Vaisaluokta, Ritsem och Pårte,
// Vakkotavare, Saltoluokta, Sitojaure, Aktse, Aigert, Serve, Tärnasjö, Syter och Viterskalet 2027-01-01,
// Grövelsjön, Storrödtjärn, Rogen, Skedbro, Lunndörren, Anaris och Pältsa 2027-01-02. Bara år som står här ger en varning, och en stuga som
// saknas ger aldrig någon. Fyll på med nya år när STF har publicerat dem, aldrig med en gissning.
import { arVila, kanBokas, type Etappdag } from '@/moduler/turer/logik/etapper'

interface Stugtid {
  stuga: string
  /** Så börjar namnet på kartan, när det inte börjar med stuga. */
  borjar?: string
  /** Första och sista dagen, år-månad-dag. */
  oppet: readonly [string, string][]
  adress: string
}

const STF = 'https://www.swedishtouristassociation.com/'
const KUNGSLEDEN_NORRA: Stugtid['oppet'] = [['2027-02-19', '2027-04-18'], ['2027-06-18', '2027-09-19']]
const TEUSAJAURE: Stugtid['oppet'] = [['2027-02-26', '2027-04-18'], ['2027-06-24', '2027-09-19']]
const SIDODALARNA: Stugtid['oppet'] = [['2027-02-26', '2027-04-18'], ['2027-07-02', '2027-09-12']]
const JAMTLANDS_STUGOR: Stugtid['oppet'] = [['2027-02-19', '2027-04-18'], ['2027-07-01', '2027-09-26']]
const ROGEN: Stugtid['oppet'] = [['2027-02-19', '2027-04-18'], ['2027-06-21', '2027-09-19']]
const VINDELFJALLEN: Stugtid['oppet'] = [['2027-02-26', '2027-05-02'], ['2027-06-18', '2027-09-26']]
const TARRADALEN: Stugtid['oppet'] = [['2027-02-26', '2027-04-18'], ['2027-06-24', '2027-09-05']]

export const STUGTIDER: readonly Stugtid[] = [
  { stuga: 'Abiskojaure', oppet: KUNGSLEDEN_NORRA, adress: `${STF}facilities/stf-abiskojaure-mountain-cabin/` },
  { stuga: 'Alesjaure', oppet: KUNGSLEDEN_NORRA, adress: `${STF}alesjaure` },
  { stuga: 'Sälka', oppet: KUNGSLEDEN_NORRA, adress: `${STF}facilities/stf-salka-mountain-cabin/` },
  { stuga: 'Singi', oppet: KUNGSLEDEN_NORRA, adress: `${STF}facilities/stf-singi-mountain-cabin/` },
  { stuga: 'Kaitumjaure', oppet: TEUSAJAURE, adress: `${STF}kaitumjaure` },
  { stuga: 'Teusajaure', oppet: TEUSAJAURE, adress: `${STF}facilities/stf-teusajaure-mountain-cabin` },
  { stuga: 'Tjäktja', oppet: KUNGSLEDEN_NORRA, adress: 'https://www.svenskaturistforeningen.se/boende/stf-tjaktja-fjallstuga/' },
  { stuga: 'Kebnekaise', oppet: [['2027-02-26', '2027-04-18'], ['2027-06-18', '2027-09-19']], adress: 'https://www.svenskaturistforeningen.se/boende/stf-kebnekaise-fjallstation/' },
  { stuga: 'Tarfala', oppet: SIDODALARNA, adress: 'https://www.svenskaturistforeningen.se/boende/stf-tarfala-fjallstuga/' },
  { stuga: 'Vistas', oppet: SIDODALARNA, adress: 'https://www.svenskaturistforeningen.se/boende/stf-vistas-fjallstuga/' },
  { stuga: 'Nallo', oppet: SIDODALARNA, adress: 'https://www.svenskaturistforeningen.se/boende/stf-nallo-fjallstuga/' },
  { stuga: 'Unna Allakas', oppet: SIDODALARNA, adress: 'https://www.svenskaturistforeningen.se/boende/stf-unna-allakas-fjallstuga/' },
  { stuga: 'Kårsavagge', oppet: [['2027-02-26', '2027-04-18'], ['2027-06-18', '2027-09-12']], adress: 'https://www.svenskaturistforeningen.se/boende/stf-karsavagge-fjallstuga/' },
  { stuga: 'Låktatjåkko', borjar: 'Låktatjåkk', oppet: [['2027-02-18', '2027-05-09']], adress: 'https://laktatjakko.se/en/' },
  { stuga: 'Hukejaure', oppet: [['2027-02-26', '2027-04-25'], ['2027-07-02', '2027-09-12']], adress: 'https://www.svenskaturistforeningen.se/boende/stf-hukejaure-fjallstuga/' },
  { stuga: 'Tarrekaise', oppet: TARRADALEN, adress: `${STF}tarrekaise` },
  { stuga: 'Njunjes', oppet: TARRADALEN, adress: `${STF}njunjes` },
  { stuga: 'Såmmarlappa', oppet: TARRADALEN, adress: `${STF}sammarlappa` },
  { stuga: 'Kutjaure', oppet: [['2027-03-27', '2027-04-25'], ['2027-07-02', '2027-09-05']], adress: `${STF}facilities/stf-kutjaure-mountain-cabin/` },
  { stuga: 'Vaimok', oppet: [['2027-02-26', '2027-04-25'], ['2027-07-02', '2027-08-29']], adress: 'https://www.svenskaturistforeningen.se/boende/stf-vaimok-fjallstuga/' },
  { stuga: 'Pieskehaure', oppet: [['2027-02-26', '2027-04-25'], ['2027-07-02', '2027-08-29']], adress: 'https://www.svenskaturistforeningen.se/boende/stf-pieskehaure-fjallstuga/' },
  { stuga: 'Storulvån', oppet: [['2027-02-25', '2027-04-18'], ['2027-06-24', '2027-10-03']], adress: `${STF}facilities/stf-storulvan-mountain-station/` },
  { stuga: 'Sylarna', oppet: [['2027-03-05', '2027-04-18'], ['2027-07-15', '2027-09-26']], adress: `${STF}facilities/stf-sylarna-mountain-station/` },
  { stuga: 'Blåhammaren', oppet: [['2027-03-05', '2027-04-18'], ['2027-07-01', '2027-09-26']], adress: `${STF}facilities/stf-blahammaren/` },
  { stuga: 'Helags', oppet: [['2027-03-05', '2027-04-18'], ['2027-07-01', '2027-09-26']], adress: `${STF}helags` },
  { stuga: 'Fältjägaren', oppet: JAMTLANDS_STUGOR, adress: `${STF}faltjagaren` },
  { stuga: 'Stensdalen', borjar: 'Stensdal', oppet: JAMTLANDS_STUGOR, adress: `${STF}stensdalen` },
  { stuga: 'Vålåstugan', borjar: 'Vålåstug', oppet: JAMTLANDS_STUGOR, adress: `${STF}valavalen` },
  { stuga: 'Akka', oppet: [['2027-02-26', '2027-04-25'], ['2027-06-24', '2027-09-05']], adress: `${STF}akka` },
  { stuga: 'Ritsem', oppet: [['2027-02-26', '2027-04-25'], ['2027-06-24', '2027-09-12']], adress: `${STF}facilities/stf-ritsem` },
  { stuga: 'Vaisaluokta', oppet: [['2027-06-24', '2027-09-05']], adress: `${STF}vaisaluokta` },
  { stuga: 'Vakkotavare', oppet: TEUSAJAURE, adress: 'https://www.svenskaturistforeningen.se/boende/stf-vakkotavare-fjallstuga/' },
  { stuga: 'Saltoluokta', oppet: TEUSAJAURE, adress: 'https://www.svenskaturistforeningen.se/boende/stf-saltoluokta-fjallstation/' },
  { stuga: 'Sitojaure', oppet: TEUSAJAURE, adress: 'https://www.svenskaturistforeningen.se/boende/stf-sitojaure-fjallstuga/' },
  { stuga: 'Aktse', oppet: TEUSAJAURE, adress: 'https://www.svenskaturistforeningen.se/boende/stf-aktse-fjallstuga/' },
  { stuga: 'Aigert', oppet: VINDELFJALLEN, adress: 'https://www.svenskaturistforeningen.se/boende/stf-aigert-fjallstuga/' },
  { stuga: 'Serve', oppet: VINDELFJALLEN, adress: 'https://www.svenskaturistforeningen.se/boende/stf-serve-fjallstuga/' },
  { stuga: 'Tärnasjö', oppet: VINDELFJALLEN, adress: 'https://www.svenskaturistforeningen.se/boende/stf-tarnasjo-fjallstuga/' },
  { stuga: 'Syter', oppet: VINDELFJALLEN, adress: 'https://www.svenskaturistforeningen.se/boende/stf-syter-fjallstuga/' },
  { stuga: 'Viterskalet', oppet: VINDELFJALLEN, adress: 'https://www.svenskaturistforeningen.se/boende/stf-viterskalet-fjallstuga/' },
  { stuga: 'Pårte', oppet: [['2027-02-26', '2027-04-18'], ['2027-06-24', '2027-09-19']], adress: `${STF}facilities/stf-parte-mountain-cabin/` },
  { stuga: 'Grövelsjön', oppet: [['2027-01-14', '2027-04-18'], ['2027-06-24', '2027-10-03']], adress: `${STF}grovelsjon` },
  { stuga: 'Storrödtjärn', oppet: ROGEN, adress: `${STF}storrodtjarn` },
  { stuga: 'Rogen', borjar: 'Rogenstugan', oppet: ROGEN, adress: `${STF}rogen` },
  { stuga: 'Skedbro', oppet: [['2027-02-19', '2027-04-18'], ['2027-06-24', '2027-09-19']], adress: `${STF}skedbro` },
  { stuga: 'Lunndörren', oppet: JAMTLANDS_STUGOR, adress: `${STF}lunndorren` },
  { stuga: 'Anaris', oppet: JAMTLANDS_STUGOR, adress: `${STF}anaris` },
  { stuga: 'Pältsa', oppet: [['2027-03-19', '2027-04-18'], ['2027-07-02', '2027-09-12']], adress: `${STF}paltsa` },
]

/** Stugans tider, oavsett om kartan säger Helags Fjällstation eller Fjällstuga Vaisaluokta. */
export function stugtid(namn: string): Stugtid | null {
  const kort = namn.trim().replace(/^((STF|Fjällstuga)\s+)+/i, '').toLowerCase()
  return STUGTIDER.find((t) => kort.startsWith((t.borjar ?? t.stuga).toLowerCase())) ?? null
}

export function datumFor(avresa: string, dag: number): string {
  const [ar, manad, d] = avresa.split('-').map(Number)
  return new Date(Date.UTC(ar, manad - 1, d + dag - 1)).toISOString().slice(0, 10)
}

export interface Stangt {
  stuga: string
  /** Dagen den öppnar efter natten, samma år. null när den inte öppnar mer det året. */
  oppnar: string | null
  adress: string
}

/** Om stugan man sover i är stängd natten efter dagen. null när den är öppen eller när vi inte vet. */
export function stangdStuga(avresa: string | null, { dag, etapp, efterTuren }: Etappdag): Stangt | null {
  if (!avresa || efterTuren || !etapp || !kanBokas(etapp.boende)) return null
  // Annat boende är ett eget ställe, så där räknas bara namnet man har skrivit.
  if (etapp.boende === 'annat' && !etapp.natt) return null
  const tid = stugtid(etapp.natt ?? etapp.till ?? '')
  const natt = datumFor(avresa, dag)
  const iAr = tid?.oppet.filter(([fran]) => fran.slice(0, 4) === natt.slice(0, 4)) ?? []
  if (!tid || iAr.length === 0 || iAr.some(([fran, till]) => fran <= natt && natt <= till)) return null
  return { stuga: tid.stuga, oppnar: iAr.find(([fran]) => fran > natt)?.[0] ?? null, adress: tid.adress }
}

/** Om vi har tider för stugan det år man sover där. Annars vet vi inte om den är öppen. */
export function harStugtid(avresa: string, { dag, etapp }: Etappdag): boolean {
  const ar = datumFor(avresa, dag).slice(0, 4)
  return !!stugtid(etapp?.natt ?? etapp?.till ?? '')?.oppet.some(([fran]) => fran.startsWith(ar))
}

/** Dagarna vars natt hamnar i en stängd stuga, en gång för varje vistelse. */
export function stangdaNatter(avresa: string | null, dagar: readonly Etappdag[]): number[] {
  return dagar.filter((d) => !arVila(d.etapp) && stangdStuga(avresa, d)).map((d) => d.dag)
}
