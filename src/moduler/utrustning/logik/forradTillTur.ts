// Att lägga saker ur förrådet direkt i en turs packlista. Rena funktioner utan databas.
import { nyaRader, type Bars, type Mallvem } from '@/moduler/packning'
import type { Forradssak } from '@/lib/typer'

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

/**
 * Sakerna som rader i turens packlista. Jag och Gemensam bärs av en själv. Med Alla har var sin är raden behovet och
 * saken ens egen modell.
 */
export function packraderTillTur(saker: readonly Forradssak[], tur: Pick<MinTur, 'turId' | 'deltagareId'>, vem: Mallvem) {
  const bars: Bars = vem === 'alla' ? { som: 'alla' } : { som: vem, id: tur.deltagareId }
  return nyaRader(saker, tur.turId, bars, tur.deltagareId)
}
