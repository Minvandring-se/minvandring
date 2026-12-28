// Vädret för turens dagar från MET Norways prognos: vilka dagar som har en prognos, var och vad den säger per dag.
// Rena funktioner. Prognosen hämtas av Edge Function vader (supabase/functions/vader), som ger samma tidpunkter.
import { laggTillDagar } from '@/lib/datum'
import { etapprubrik, type Etappdag } from '@/moduler/turer/logik/etapper'
import type { Dagslinje, Punkt } from '@/moduler/turer/logik/karta'

/** En tidpunkt i prognosen, som Edge Function vader ger den. n1 och s1 gäller timmen efter, n6 och s6 sex timmar. */
export interface Prognospunkt {
  t: string
  temp: number | null
  vind: number | null
  n1: number | null
  s1: string | null
  n6: number | null
  s6: string | null
}

/** METs prognos räcker ungefär tio dygn. Från avresan och nio dagar fram visas vädret. */
export const PROGNOSDAGAR = 9

const SVENSK_TID = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Stockholm',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
})

/** Datum och timme i svensk tid (samma som norsk), till exempel ["2027-08-03", 12]. */
export function svenskTid(iso: string): [string, number] {
  const delar = Object.fromEntries(SVENSK_TID.formatToParts(new Date(iso)).map((p) => [p.type, p.value]))
  return [`${delar.year}-${delar.month}-${delar.day}`, Number(delar.hour)]
}

export interface Dagsvader {
  min: number
  max: number
  /** Nederbörd i mm under dagen, avrundad till en decimal. */
  nederbord: number
  /** Högsta medelvind i m/s. */
  vind: number | null
  /** METs symbol mitt på dagen, utan _day och _night. */
  symbol: string | null
}

/** Dagens väder ur prognosen, eller null när prognosen inte har några temperaturer för dagen. */
export function dagsvader(punkter: readonly Prognospunkt[], datum: string): Dagsvader | null {
  const dagens = punkter.map((p) => ({ p, tid: svenskTid(p.t) })).filter((x) => x.tid[0] === datum)
  const temp = dagens.map((x) => x.p.temp).filter((t): t is number => t !== null)
  if (temp.length === 0) return null
  // Timvärden där de finns, annars sextimmarsvärdet, så att samma timme inte räknas två gånger.
  const nederbord = dagens.reduce((s, { p }) => s + (p.n1 ?? p.n6 ?? 0), 0)
  const vindar = dagens.map((x) => x.p.vind).filter((v): v is number => v !== null)
  const mitt = [...dagens].filter((x) => x.p.s1 ?? x.p.s6).sort((a, b) => Math.abs(a.tid[1] - 12) - Math.abs(b.tid[1] - 12))[0]
  return {
    min: Math.round(Math.min(...temp)),
    max: Math.round(Math.max(...temp)),
    nederbord: Math.round(nederbord * 10) / 10,
    vind: vindar.length > 0 ? Math.round(Math.max(...vindar)) : null,
    symbol: mitt ? (mitt.p.s1 ?? mitt.p.s6)!.replace(/_(day|night|polartwilight)$/, '') : null,
  }
}

const SYMBOLER: Record<string, string> = {
  clearsky: 'Klart',
  fair: 'Mest klart',
  partlycloudy: 'Växlande molnighet',
  cloudy: 'Mulet',
  fog: 'Dimma',
  lightrain: 'Lätt regn',
  rain: 'Regn',
  heavyrain: 'Kraftigt regn',
  lightrainshowers: 'Lätta regnskurar',
  rainshowers: 'Regnskurar',
  heavyrainshowers: 'Kraftiga regnskurar',
  lightsleet: 'Lätt snöblandat regn',
  sleet: 'Snöblandat regn',
  heavysleet: 'Kraftigt snöblandat regn',
  lightsleetshowers: 'Lätta byar av snöblandat regn',
  sleetshowers: 'Byar av snöblandat regn',
  heavysleetshowers: 'Kraftiga byar av snöblandat regn',
  lightsnow: 'Lätt snöfall',
  snow: 'Snöfall',
  heavysnow: 'Kraftigt snöfall',
  lightsnowshowers: 'Lätta snöbyar',
  snowshowers: 'Snöbyar',
  heavysnowshowers: 'Kraftiga snöbyar',
}

/** METs symbol på svenska. Åska finns med i alla symboler som slutar på andthunder. */
export function symbolText(symbol: string | null): string | null {
  if (!symbol) return null
  const aska = symbol.endsWith('andthunder')
  const grund = SYMBOLER[symbol.replace(/andthunder$/, '')]
  if (!grund) return null
  return aska ? `${grund} och åska` : grund
}

export interface Vaderdag {
  dag: number
  datum: string
  /** Var prognosen gäller: där ni sover, eller null när dagen inte är ritad. */
  plats: Punkt | null
  /** Platsens namn: övernattningen eller dit dagen går. */
  platsnamn: string | null
}

/** Turens dagar inom prognosen, från idag och PROGNOSDAGAR dagar fram. Tom när turen saknar avresa eller ligger utanför. */
export function vaderdagar(avresa: string | null, dagar: readonly Etappdag[], linjer: readonly Dagslinje[], idag: string): Vaderdag[] {
  if (!avresa) return []
  const sista = laggTillDagar(idag, PROGNOSDAGAR)
  return dagar.flatMap((d) => {
    if (d.efterTuren) return []
    const datum = laggTillDagar(avresa, d.dag - 1)
    if (datum < idag || datum > sista) return []
    const linje = linjer.find((l) => l.dag.dag === d.dag)?.linje
    return [{ dag: d.dag, datum, plats: linje ? linje[linje.length - 1] : null, platsnamn: d.etapp?.natt ?? d.etapp?.till ?? etapprubrik(d.etapp) }]
  })
}
