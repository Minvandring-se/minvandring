import { Panel } from '@/components/ui/panel'
import { EgenRattFormular } from '@/moduler/mat/komponenter/EgenRattFormular'
import type { Varuforslag } from '@/moduler/mat/komponenter/Ingredienslista'
import type { Receptlage } from '@/moduler/mat/hookar/useRecept'
import type { TolkadIngrediens } from '@/moduler/mat/logik/mat'
import { receptMedNamn } from '@/moduler/mat/logik/recept'

/**
 * Panelen där en egen rätt i turen ändras: från höger på dator och nerifrån i mobil, med sammanhanget överst (till
 * exempel "Lunch, lördag 5 dec, äts av 4"), namnet och ingredienserna, Spara också som recept och Ta bort rätten.
 */
export function RattPanel({
  namn,
  rader,
  varor,
  portioner,
  sammanhang,
  recept,
  aterfokus,
  onSpara,
  onTaBort,
  onSparaSomRecept,
  onStang,
}: {
  namn: string
  /** Rättens ingredienser per portion. */
  rader: readonly TolkadIngrediens[]
  varor: readonly Varuforslag[]
  /** Hur många portioner mängderna visas för: antalet som äter raden man öppnade från. null: per portion. */
  portioner: number | null
  sammanhang: string | null
  recept: Receptlage
  aterfokus?: () => HTMLElement | null
  onSpara: (namn: string, rader: TolkadIngrediens[]) => Promise<boolean>
  onTaBort: () => Promise<boolean>
  onSparaSomRecept?: (namn: string, rader: TolkadIngrediens[]) => Promise<boolean>
  onStang: () => void
}) {
  return (
    <EgenRattFormular
      ram={(falt, knappar, vakt) => (
        <Panel
          {...vakt}
          etikett={`Ändra ${namn}`}
          aterfokus={aterfokus}
          onStang={onStang}
          rubrik={
            <div className="space-y-1">
              {sammanhang && <p className="text-sm text-muted-foreground">{sammanhang}</p>}
              <h2 className="text-2xl break-words">Ändra rätten</h2>
            </div>
          }
          fot={knappar}
        >
          {falt}
        </Panel>
      )}
      ny={false}
      forsta={{ namn, rader }}
      varor={varor}
      portioner={portioner}
      onAvbryt={onStang}
      onTaBort={onTaBort}
      onSpara={onSpara}
      receptval={onSparaSomRecept && { finns: (n) => Array.isArray(recept) && !!receptMedNamn(recept, n), spara: onSparaSomRecept }}
    />
  )
}
