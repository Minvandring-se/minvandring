import { BookmarkPlus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { EgenRattFormular } from '@/moduler/mat/komponenter/EgenRattFormular'
import type { Varuforslag } from '@/moduler/mat/komponenter/Ingredienslista'
import type { Receptlage } from '@/moduler/mat/hookar/useRecept'
import type { TolkadIngrediens } from '@/moduler/mat/logik/mat'
import { receptMedNamn } from '@/moduler/mat/logik/recept'

/**
 * Panelen där en egen rätt i turen ändras: från höger på dator och nerifrån i mobil, med sammanhanget överst (till
 * exempel "Lunch, lördag 5 dec, äts av 4"), namnet och ingredienserna, Spara som recept och Ta bort rätten.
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
      ram={(falt, knappar) => (
        <Panel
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
          {rader.length > 0 && onSparaSomRecept && (
            <SparaSomRecept namn={namn} finns={Array.isArray(recept) && !!receptMedNamn(recept, namn)} onSpara={() => onSparaSomRecept(namn, [...rader])} />
          )}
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
    />
  )
}

/** Knappen som sparar en egen rätt i turen som recept på kontot. Det som är sparat i turen blir receptet. */
function SparaSomRecept({ namn, finns, onSpara }: { namn: string; finns: boolean; onSpara: () => Promise<boolean> }) {
  const [lage, setLage] = useState<'vilar' | 'sparar' | 'sparat' | 'fel'>('vilar')
  async function spara() {
    setLage('sparar')
    setLage((await onSpara()) ? 'sparat' : 'fel')
  }
  return (
    <div className="mb-5 space-y-2 rounded-md bg-muted p-3">
      <p className="text-sm">
        {finns ? `Du har redan ett recept som heter ${namn}. Det uppdateras med den här rättens ingredienser.` : 'Spara rätten som recept, så kan du lägga in den i andra turer.'}
      </p>
      <Button variant="outline" disabled={lage === 'sparar'} onClick={spara}>
        <BookmarkPlus className="size-4" aria-hidden />
        {finns ? 'Uppdatera receptet' : 'Spara som recept'}
      </Button>
      <p aria-live="polite" className="text-sm">
        {lage === 'sparat' && <span className="font-medium text-primary">Sparat i dina recept.</span>}
        {lage === 'fel' && <span className="text-destructive">Det gick inte att spara receptet. Kontrollera uppkopplingen och försök igen.</span>}
      </p>
    </div>
  )
}
