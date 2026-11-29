// Att lägga saker ur förrådet direkt i en turs packlista. Rena funktioner utan databas.
import { packradFranSak, type Bars } from './packlista'
import type { Mallvem } from './packmallar'
import type { Forradssak } from './typer'

/** En tur man är med i, från ens rad i deltagare. */
export interface MinTur {
  turId: string
  namn: string
  avresa: string | null
  /** Ens egen rad i turen, som bär det man lägger till. */
  deltagareId: string
  roll: string
}

/**
 * Turerna man kan lägga saker i: bara de där man är ägare eller redigerare, eftersom en läsare inte får ändra
 * packlistan. Kommande turer först (närmast först), sedan turer utan datum, sist de som har varit (senaste först).
 */
export function turerAttPackaI(turer: readonly MinTur[], idag: string): MinTur[] {
  const grupp = (t: MinTur) => (t.avresa === null ? 1 : t.avresa >= idag ? 0 : 2)
  return turer
    .filter((t) => t.roll === 'owner' || t.roll === 'editor')
    .slice()
    .sort((a, b) => {
      const g = grupp(a) - grupp(b)
      if (g !== 0) return g
      if (a.avresa === null || b.avresa === null) return a.namn.localeCompare(b.namn, 'sv')
      return grupp(a) === 0 ? a.avresa.localeCompare(b.avresa) : b.avresa.localeCompare(a.avresa)
    })
}

/** Sakerna som rader i turens packlista. Jag och Gemensam bärs av en själv, Alla har var sin bärs av var och en. */
export function packraderTillTur(saker: readonly Forradssak[], tur: Pick<MinTur, 'turId' | 'deltagareId'>, vem: Mallvem) {
  const bars: Bars = vem === 'alla' ? { som: 'alla' } : { som: vem, id: tur.deltagareId }
  return saker.map((s) => packradFranSak(s, tur.turId, bars))
}
