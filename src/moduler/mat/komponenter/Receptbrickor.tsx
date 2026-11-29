import { Bricka } from '@/components/ui/bricka'
import { kostdelar, kostForRecept, receptbrickor, type Katalogrecept } from '@/moduler/mat/logik/receptkatalog'

/** Brickorna för ett av MinVandrings recept: kök, torkning och det som är känt om kosten. */
export function Receptbrickor({ recept }: { recept: Katalogrecept }) {
  const kost = kostForRecept(kostdelar(recept))
  return (
    <span className="flex flex-wrap gap-1.5">
      <Bricka>{recept.kok_kravs ? 'Kök krävs' : 'Inget kök'}</Bricka>
      {recept.torkning_hemma && <Bricka>Kräver torkning hemma</Bricka>}
      {receptbrickor(kost).map((b) => (
        <Bricka key={b}>{b}</Bricka>
      ))}
      {kost.allergener === null && <Bricka>Allergener okända</Bricka>}
    </span>
  )
}
