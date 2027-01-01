import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { supabase } from '@/lib/supabase'
import { useDagvarning } from '@/moduler/turer/hookar/useDagarIPlanen'
import { MAX_TURNAMN, narFranTur, tolkaNar, type Nar, type Narfel } from '@/moduler/turer/logik/nytur'
import { antalFranFalt } from '@/moduler/turer/logik/turlista'
import { NarFalt } from '@/moduler/turer/komponenter/NarFalt'
import type { Tur } from '@/lib/typer'

/**
 * Ändra turen i en liten ruta mitt på skärmen (Panel med mitten och liten), med Spara i foten. Ändra i turens huvud
 * öppnar alla uppgifter (?andra=1). Välj datum i Nästa steg öppnar bara avresa, hemkomst och vandringsdagarna
 * (?datum=1). Varnar när måltider eller etapper hamnar på dagar som inte längre finns.
 */
export function AndraTurPanel({
  tur,
  baraDatum = false,
  forslag,
  onSparad,
  onStang,
}: {
  tur: Tur
  baraDatum?: boolean
  /** Datumen som är ifyllda från början i stället för turens, till exempel de som valdes i en omröstning. */
  forslag?: Nar
  onSparad: (tur: Tur) => void
  onStang: () => void
}) {
  const id = useId()
  const [namn, setNamn] = useState(tur.namn)
  const [destination, setDestination] = useState(tur.destination ?? '')
  const [startpunkt, setStartpunkt] = useState(tur.startpunkt ?? '')
  const [reservdagar, setReservdagar] = useState(String(tur.reservdagar))
  // Vandringsdagarna står som i turen. Töms fältet blir de lika många som resans dagar.
  const [nar, setNar] = useState<Nar>(() => forslag ?? narFranTur(tur))
  const [narfel, setNarfel] = useState<Narfel | null>(null)
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState('')
  const tolkad = tolkaNar(nar)
  const reserv = Math.min(10, Math.max(0, antalFranFalt(reservdagar) ?? 0))
  const varning = useDagvarning(tur, true, { dagar: tolkad.ok ? (tolkad.dagar ?? null) : tur.dagar, reservdagar: reserv })

  async function spara(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    if (!baraDatum && !namn.trim()) return setFel('Skriv vad turen heter.')
    if (!tolkad.ok) return setNarfel({ falt: tolkad.falt, fel: tolkad.fel })
    setSparar(true)
    setFel('')
    const datum = { avresa: tolkad.avresa, hemkomst: tolkad.hemkomst, dagar: tolkad.dagar ?? null }
    const andringar = baraDatum
      ? datum
      : { ...datum, namn: namn.trim(), destination: destination.trim() || null, startpunkt: startpunkt.trim() || null, reservdagar: reserv }
    const { data, error } = await supabase.from('turer').update(andringar).eq('id', tur.id).select().single()
    setSparar(false)
    if (error || !data) return setFel('Det gick inte att spara. Kontrollera uppkopplingen och försök igen.')
    onSparad(data as Tur)
    onStang()
  }

  const rubrik = baraDatum ? 'Välj datum' : 'Ändra turen'
  return (
    <Panel
      etikett={rubrik}
      rubrik={<h2 className="text-2xl">{rubrik}</h2>}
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
        {!baraDatum && (
          <>
            <Falt etikett="Namn">
              <Input
                data-autofokus
                required
                maxLength={MAX_TURNAMN}
                value={namn}
                aria-invalid={!namn.trim() && !!fel}
                onChange={(e) => {
                  setNamn(e.target.value)
                  setFel('')
                }}
              />
            </Falt>
            <Falt etikett="Destination">
              <Input maxLength={80} placeholder="T.ex. Sarek" value={destination} onChange={(e) => setDestination(e.target.value)} />
            </Falt>
            <Falt etikett="Startpunkt">
              <Input maxLength={80} placeholder="T.ex. Aktse" value={startpunkt} onChange={(e) => setStartpunkt(e.target.value)} />
            </Falt>
          </>
        )}
        <NarFalt
          nar={nar}
          fel={narfel}
          hjalp={baraDatum ? 'Fyll i avresa och hemkomst. Vandringsdagarna kan vara färre än resans dagar.' : 'Vandringsdagarna kan vara färre än resans dagar.'}
          onAndra={(n) => {
            setNar(n)
            setNarfel(null)
            setFel('')
          }}
          borjaOppen={baraDatum && !nar.avresa}
          reserv={baraDatum ? undefined : { varde: reservdagar, onAndra: setReservdagar }}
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

function Falt({ etikett, children }: { etikett: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="block text-sm font-medium">{etikett}</span>
      {children}
    </label>
  )
}
