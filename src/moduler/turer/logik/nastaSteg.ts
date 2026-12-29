// Nästa steg överst på turens översikt: det gruppen faktiskt behöver göra härnäst i just den här turen.
import { maltidsAdress, maltidsord, type Matstatus } from '@/moduler/mat'
import { dagarFran } from '@/lib/datum'
import { hallIhop, uppraknade } from '@/lib/texter'
import { packningsAdress, turdelAdress, type Turdel } from './turdelar'

export interface Steg {
  nyckel: 'packa' | 'datum' | 'bjud-in' | 'etapper' | 'natter' | 'gemensamt' | 'mat' | 'uppgifter'
  text: string
  under?: string
  /** Adressen steget leder till. En adress med # leder till en del av översikten. */
  till: string
}

export interface Stegdata {
  turId: string
  /** Turen har varit. Då visas inga steg. */
  avslutad: boolean
  harDatum: boolean
  /** Ägare och redigerare. Bara de får Välj datum, som öppnar rutan med datumen (?datum=1). */
  kanAndra: boolean
  /** Personerna i turen: hur många med konto och hur många utan. */
  personerMedKonto: number
  personerUtanKonto: number
  /** null medan uppgifterna hämtas eller när de inte gick att hämta. Då hoppas stegen över. */
  etapper: { antal: number; obokadeNatter: number } | null
  packrader: number | null
  utanBarare: readonly string[] | null
  mat: Matstatus | null
  minaUppgifter: number
  /** Dagarna kvar till avresan, 0 på avresedagen. null utan datum. */
  dagarKvar: number | null
  /** Det man själv ska packa, räknat som i Packa. null när det inte har hämtats eller inte är packvecka. */
  packning: { packat: number; totalt: number } | null
}

/** Så många dagar före avresan står packningen först i Nästa steg. */
const PACKVECKA = 7

/** Ska packningen stå först? Från en vecka före till och med avresedagen. */
export function arPackvecka(avresa: string | null, idag: string): boolean {
  const kvar = avresa ? dagarFran(idag, avresa) : -1
  return kvar >= 0 && kvar <= PACKVECKA
}

/** Högst så här många steg visas, så att listan går att läsa i en blick. */
export const MAX_STEG = 4

/**
 * Stegen i ordning: packa (sista veckan före avresan, tills allt är packat), datum, bjud in, etapper, gemensamt som
 * ingen bär, nästa måltid och ens egna uppgifter. Bjud in visas bara i början, när man är ensam med konto, inte har lagt till någon utan konto och turen saknar både etapper
 * och packrader. Tom lista när inget är kvar eller turen har varit.
 */
export function nastaSteg(d: Stegdata): Steg[] {
  return allaSteg(d).slice(0, MAX_STEG)
}

/** Fliken där ett steg görs, för pricken på turens flikar. Datum, Bjud in och ens uppgifter görs på översikten. */
const STEGFLIK: Record<Steg['nyckel'], Turdel> = {
  packa: 'packning',
  datum: 'oversikt',
  'bjud-in': 'oversikt',
  uppgifter: 'oversikt',
  etapper: 'etapper',
  natter: 'etapper',
  gemensamt: 'packning',
  mat: 'mat',
}

/** Flikarna där något behöver göras, räknat på alla steg och inte bara de som får plats i Nästa steg. */
export function flikarAttGora(d: Stegdata): Set<Turdel> {
  return new Set(allaSteg(d).map((s) => STEGFLIK[s.nyckel]))
}

function allaSteg(d: Stegdata): Steg[] {
  if (d.avslutad) return []
  const ut: Steg[] = []
  const oversikt = turdelAdress(d.turId, 'oversikt')

  if (d.packning && d.packrader && d.packning.packat < d.packning.totalt && d.dagarKvar !== null && d.dagarKvar >= 0 && d.dagarKvar <= PACKVECKA) {
    const nar = d.dagarKvar === 0 ? 'i dag' : d.dagarKvar === 1 ? 'i morgon' : `om ${d.dagarKvar} dagar`
    ut.push({
      nyckel: 'packa',
      text: 'Packa ryggsäcken',
      under: `${d.packning.packat} av ${d.packning.totalt === 1 ? '1 sak klar' : `${d.packning.totalt} saker klara`}, avresa ${nar}`,
      till: packningsAdress(d.turId, 'packa'),
    })
  }

  if (!d.harDatum && d.kanAndra) ut.push({ nyckel: 'datum', text: 'Välj datum för turen', till: `${oversikt}?datum=1` })

  if (d.personerMedKonto <= 1 && d.personerUtanKonto === 0 && d.etapper?.antal === 0 && d.packrader === 0)
    ut.push({ nyckel: 'bjud-in', text: 'Ska fler med? Bjud in gruppen', till: `${oversikt}#bjud-in` })

  if (d.etapper?.antal === 0) ut.push({ nyckel: 'etapper', text: 'Planera första etappen', till: turdelAdress(d.turId, 'etapper') })
  else if (d.etapper && d.etapper.obokadeNatter > 0)
    ut.push({
      nyckel: 'natter',
      text: d.etapper.obokadeNatter === 1 ? '1 natt är inte bokad' : `${d.etapper.obokadeNatter} nätter är inte bokade`,
      till: turdelAdress(d.turId, 'etapper'),
    })

  if (d.utanBarare && d.utanBarare.length > 0) {
    const forsta = d.utanBarare.slice(0, 3)
    ut.push({
      nyckel: 'gemensamt',
      text: d.utanBarare.length === 1 ? '1 gemensam sak har ingen som bär' : `${d.utanBarare.length} gemensamma saker har ingen som bär`,
      under: hallIhop(d.utanBarare.length > 3 ? `${forsta.join(', ')} och ${d.utanBarare.length - 3} till` : uppraknade(forsta)),
      till: packningsAdress(d.turId, 'planera'),
    })
  }

  if (d.mat && d.mat.totalt > 0 && d.mat.forsta) {
    const { dag, maltid } = d.mat.forsta
    ut.push({
      nyckel: 'mat',
      text: `Planera ${maltidsord(maltid)} ${dag.namn.toLowerCase()}`,
      under: d.mat.saknas === 1 ? '1 måltid saknas' : `${d.mat.saknas} måltider saknas`,
      till: maltidsAdress(d.turId, dag.dag, maltid),
    })
  }

  if (d.minaUppgifter > 0)
    ut.push({
      nyckel: 'uppgifter',
      text: d.minaUppgifter === 1 ? 'Du har 1 sak att göra' : `Du har ${d.minaUppgifter} saker att göra`,
      till: `${oversikt}#att-gora`,
    })

  return ut
}
