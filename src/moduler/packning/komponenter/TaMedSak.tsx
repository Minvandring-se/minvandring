import { textlankStil } from '@/components/ui/knappStil'
import { Panel } from '@/components/ui/panel'
import { useTillPacklistan } from '@/moduler/packning/hookar/useTillPacklistan'
import { Packplanfot, Packplanrader } from '@/moduler/packning/komponenter/Packplan'
import { listnamn } from '@/moduler/utrustning'
import type { Forradssak, PackradRad } from '@/lib/typer'
import { hallIhop } from '@/lib/texter'
import { cn } from '@/lib/utils'

/**
 * Min sak till en gemensam rad som ingen tar med, till exempel Optimus Vega till Brännare. Samma förhandsvisning som när
 * man lägger till från Mitt förråd: hur många och vem som tar med dem väljs innan raden ändras.
 */
export function TaMedSak({
  sak,
  rad,
  tur,
  aterfokus,
  onKlar,
  onAnnan,
  onStang,
}: {
  sak: Forradssak
  rad: PackradRad
  tur: { turId: string; deltagareId: string; namn: string }
  aterfokus: () => HTMLElement | null
  onKlar: (text: string) => void
  /** Tillbaka till listan med ens saker. */
  onAnnan: () => void
  onStang: () => void
}) {
  const plan = useTillPacklistan([sak], tur, { radId: rad.id })
  // Någon annan kan ha fyllt raden medan man valde.
  const stangd = plan.lage.lage === 'klar' && !plan.lage.forslag[0].passar.some((t) => t.rad.id === rad.id)

  async function spara() {
    const text = await plan.spara()
    if (text !== null) onKlar(text)
  }

  return (
    <Panel
      etikett={rad.namn}
      onStang={onStang}
      aterfokus={aterfokus}
      rubrik={
        <div className="space-y-1">
          <h2 className="text-2xl break-words">{hallIhop(rad.namn)}</h2>
          <p className="text-sm break-words text-muted-foreground">Gemensam i {tur.namn}</p>
        </div>
      }
      fot={<Packplanfot plan={plan} namn={tur.namn} knapp={`Ta med ${listnamn(sak)}`} onSpara={() => void spara()} onStang={onStang} />}
    >
      {stangd && (
        <p role="status" className="mb-4 rounded-ruta bg-muted px-4 py-3">
          Raden {rad.namn} har fått en annan sak under tiden.
        </p>
      )}
      <Packplanrader plan={plan} />
      <button type="button" disabled={plan.sparar} onClick={onAnnan} className={cn(textlankStil, 'text-sm')}>
        Välj en annan sak
      </button>
    </Panel>
  )
}
