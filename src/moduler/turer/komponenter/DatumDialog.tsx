import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { supabase } from '@/lib/supabase'
import { useDagvarning } from '@/moduler/turer/hookar/useDagarIPlanen'
import { narFranTur, tolkaNar, type Nar, type Narfel } from '@/moduler/turer/logik/nytur'
import { NarFalt } from '@/moduler/turer/komponenter/NarFalt'
import type { Tur } from '@/lib/typer'

/**
 * Välj datum för turen från Nästa steg: en liten ruta mitt på skärmen med bara avresa, hemkomst och vandringsdagarna,
 * och Spara i foten. Allt annat ändras under Vill du ändra turen?.
 */
export function DatumDialog({ tur, onSparad, onStang }: { tur: Tur; onSparad: (tur: Tur) => void; onStang: () => void }) {
  const id = useId()
  // Vandringsdagarna står som i turen. Töms fältet blir de lika många som resans dagar.
  const [nar, setNar] = useState<Nar>(() => narFranTur(tur))
  const [narfel, setNarfel] = useState<Narfel | null>(null)
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState('')
  const tolkad = tolkaNar(nar)
  const varning = useDagvarning(tur, true, { dagar: tolkad.ok ? (tolkad.dagar ?? null) : tur.dagar, reservdagar: tur.reservdagar })

  async function spara(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    if (!tolkad.ok) return setNarfel({ falt: tolkad.falt, fel: tolkad.fel })
    setSparar(true)
    setFel('')
    const { data, error } = await supabase
      .from('turer')
      .update({ avresa: tolkad.avresa, hemkomst: tolkad.hemkomst, dagar: tolkad.dagar ?? null })
      .eq('id', tur.id)
      .select()
      .single()
    setSparar(false)
    if (error || !data) return setFel('Det gick inte att spara. Kontrollera uppkopplingen och försök igen.')
    onSparad(data as Tur)
    onStang()
  }

  return (
    <Panel
      etikett="Välj datum"
      rubrik={<h2 className="text-2xl">Välj datum</h2>}
      mitten
      liten
      onStang={onStang}
      fot={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="submit" form={`${id}-formular`} disabled={sparar} className="w-full sm:w-auto">
            {sparar ? 'Sparar …' : 'Spara'}
          </Button>
          {fel && (
            <p role="alert" className="text-sm text-destructive">
              {fel}
            </p>
          )}
        </div>
      }
    >
      <form id={`${id}-formular`} onSubmit={spara} noValidate className="space-y-4">
        <NarFalt
          nar={nar}
          fel={narfel}
          hjalp="Fyll i avresa och hemkomst. Vandringsdagarna kan vara färre än resans dagar."
          onAndra={(n) => {
            setNar(n)
            setNarfel(null)
            setFel('')
          }}
        />
        {varning && (
          <p role="status" className="rounded-md border border-accent/25 bg-accent-soft px-4 py-3 text-sm">
            {varning}
          </p>
        )}
      </form>
    </Panel>
  )
}
