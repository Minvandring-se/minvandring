import { useId, useState } from 'react'
import { Input } from '@/components/ui/input'
import { Turdatum } from '@/moduler/turer/komponenter/Turdatum'
import { MAX_DAGAR, MAX_RESERVDAGAR, medDatum, resansDagar, type Nar, type Narfel } from '@/moduler/turer/logik/nytur'

/**
 * Avresa, hemkomst och vandringsdagar, som kan stå samtidigt (Ny tur, Ändra turen och Välj datum), och reservdagarna i
 * Ändra turen. Antalet dagar går att fylla i utan datum. Vandringsdagarna följer med datumen tills man skriver ett eget antal. Under fälten
 * står felet, eller hur lång resan är när båda datumen finns. Datumen väljs i samma kalender (Turdatum).
 */
export function NarFalt({
  nar,
  fel,
  hjalp,
  onAndra,
  reserv,
  borjaOppen,
}: {
  nar: Nar
  fel: Narfel | null
  /** Texten under fälten när inget fel finns och datumen inte är ifyllda. */
  hjalp: string
  onAndra: (nar: Nar) => void
  /** Kalendern är öppen från början, när rutan bara gäller datumen. */
  borjaOppen?: boolean
  /** Reservdagarna, bredvid vandringsdagarna. Utan dem visas inte fältet. */
  reserv?: { varde: string; onAndra: (varde: string) => void }
}) {
  const id = useId()
  const resa = resansDagar(nar.avresa, nar.hemkomst)
  // Har man skrivit ett eget antal vandringsdagar, eller har turen redan ett, ändras det inte av datumen.
  const [egnaDagar, setEgnaDagar] = useState(nar.dagar !== '')
  const under = fel ? null : resa !== null && resa <= MAX_DAGAR ? `Resan är ${resa === 1 ? '1 dag.' : `${resa} dagar. Vandringsdagarna kan vara färre, men inte fler.`}` : hjalp
  return (
    <div className="space-y-3">
      <Turdatum
        val={nar}
        fel={fel?.falt === 'datum'}
        beskrivning={`${id}-under`}
        borjaOppen={borjaOppen}
        onAndra={({ avresa, hemkomst }) => onAndra(medDatum(nar, { avresa, hemkomst }, egnaDagar))}
      />
      <div className={reserv && 'grid grid-cols-2 gap-3'}>
        <div className="space-y-1">
          <label htmlFor={`${id}-dagar`} className="block text-sm font-medium">
            Vandringsdagar
          </label>
          <Input
            id={`${id}-dagar`}
            type="number"
            inputMode="numeric"
            min={1}
            max={resa !== null && resa <= MAX_DAGAR ? resa : MAX_DAGAR}
            step={1}
            placeholder={resa !== null && resa <= MAX_DAGAR ? String(resa) : undefined}
            value={nar.dagar}
            aria-invalid={fel?.falt === 'dagar'}
            aria-describedby={`${id}-under`}
            onChange={(e) => {
              setEgnaDagar(e.target.value !== '')
              onAndra({ ...nar, dagar: e.target.value })
            }}
            className={reserv ? undefined : 'w-32'}
          />
        </div>
        {reserv && (
          <div className="space-y-1">
            <label htmlFor={`${id}-reserv`} className="block text-sm font-medium">
              Reservdagar
            </label>
            <Input
              id={`${id}-reserv`}
              type="number"
              inputMode="numeric"
              min={0}
              max={MAX_RESERVDAGAR}
              step={1}
              value={reserv.varde}
              aria-invalid={fel?.falt === 'reservdagar'}
              aria-describedby={fel?.falt === 'reservdagar' ? `${id}-under` : `${id}-reservhjalp`}
              onChange={(e) => reserv.onAndra(e.target.value)}
            />
          </div>
        )}
      </div>
      {fel ? (
        <p id={`${id}-under`} className="text-sm text-destructive">
          {fel.fel}
        </p>
      ) : (
        <p id={`${id}-under`} className="text-sm text-muted-foreground">
          {under}
        </p>
      )}
      {reserv && (
        <p id={`${id}-reservhjalp`} className="text-sm text-muted-foreground">
          Reservdagar är extra dagar om vädret stoppar er. De skjuter fram larmtiden i färdplanen.
        </p>
      )}
    </div>
  )
}
