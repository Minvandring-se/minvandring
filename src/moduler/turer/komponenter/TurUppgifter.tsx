import { ChevronDown, Pencil } from 'lucide-react'
import { useId, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sektion } from '@/components/ui/sektion'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { avbrytMedEscape, useFokusTillbaka } from '@/hooks/useFokusTillbaka'
import { antalFranFalt, INTE_ANGETT } from '@/moduler/turer/logik/turlista'
import { narFranTur, tolkaNar, type Narfel } from '@/moduler/turer/logik/nytur'
import { useDagvarning } from '@/moduler/turer/hookar/useDagarIPlanen'
import { NarFalt } from '@/moduler/turer/komponenter/NarFalt'
import type { Tur } from '@/lib/typer'

interface Props {
  tur: Tur
  kanAndra: boolean
  onSparad: (tur: Tur) => void
}

function Rad({ etikett, varde }: { etikett: string; varde: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-border py-2 last:border-0">
      <dt className="text-muted-foreground">{etikett}</dt>
      <dd className={varde && varde !== INTE_ANGETT ? 'min-w-0 text-right font-medium break-words' : 'text-right text-muted-foreground'}>
        {varde || INTE_ANGETT}
      </dd>
    </div>
  )
}

/**
 * Turens grunduppgifter. Ägare och redigerare ser dem i en hopfälld del, "Vill du ändra turen?", som fälls ut med
 * startpunkten, reservdagarna och Ändra uppgifter. Läsare ser dem utan att fälla ut.
 */
export function TurUppgifter({ tur, kanAndra, onSparad }: Props) {
  const id = useId()
  const [oppen, setOppen] = useState(false)
  const [redigerar, setRedigerar] = useState(false)
  const [form, setForm] = useState(tur)
  const [nar, setNar] = useState(() => narFranTur(tur))
  const [narfel, setNarfel] = useState<Narfel | null>(null)
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState('')
  const andraKnapp = useRef<HTMLButtonElement>(null)
  useFokusTillbaka(redigerar, () => andraKnapp.current)

  const tolkad = tolkaNar(nar)
  const varning = useDagvarning(tur, redigerar, { dagar: tolkad.ok ? (tolkad.dagar ?? null) : tur.dagar, reservdagar: form.reservdagar })

  function oppna() {
    setForm(tur)
    setNar(narFranTur(tur))
    setNarfel(null)
    setFel('')
    setRedigerar(true)
  }

  function andra<K extends keyof Tur>(nyckel: K, varde: Tur[K]) {
    setForm((f) => ({ ...f, [nyckel]: varde }))
    setFel('')
  }

  async function spara(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !form.namn.trim()) return
    if (!tolkad.ok) return setNarfel({ falt: tolkad.falt, fel: tolkad.fel })
    setSparar(true)
    setFel('')
    const andringar = {
      namn: form.namn.trim(),
      destination: form.destination?.trim() || null,
      startpunkt: form.startpunkt?.trim() || null,
      avresa: tolkad.avresa,
      hemkomst: tolkad.hemkomst,
      // Tomt antal utan båda datumen betyder att antalet inte är angett.
      dagar: tolkad.dagar ?? null,
      reservdagar: form.reservdagar,
    }
    const { data, error } = await supabase.from('turer').update(andringar).eq('id', tur.id).select().single()
    setSparar(false)
    if (error || !data) {
      setFel('Det gick inte att spara. Kontrollera uppkopplingen och försök igen.')
      return
    }
    onSparad(data as Tur)
    setRedigerar(false)
  }

  const uppgifter = (
    <dl className="text-sm">
      <Rad etikett="Startpunkt" varde={tur.startpunkt ?? ''} />
      <Rad etikett="Reservdagar" varde={String(tur.reservdagar)} />
    </dl>
  )

  if (!kanAndra) return <Sektion rubrik="Turens uppgifter">{uppgifter}</Sektion>

  if (!redigerar) {
    // Namn, destination, datum och vandringsdagar står i turens huvud. Här står resten, och här ändrar man allt.
    return (
      <section aria-labelledby={`${id}-rubrik`} className="rounded-yta border border-border bg-card text-card-foreground">
        <h2 id={`${id}-rubrik`} className="text-xl lg:text-2xl">
          <button
            type="button"
            aria-expanded={oppen}
            aria-controls={`${id}-innehall`}
            onClick={() => setOppen((o) => !o)}
            className="flex min-h-14 w-full items-center justify-between gap-3 rounded-yta px-5 py-4 text-left transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-6"
          >
            Vill du ändra turen?
            <ChevronDown className={cn('size-5 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none', oppen && 'rotate-180')} aria-hidden />
          </button>
        </h2>
        <div id={`${id}-innehall`} hidden={!oppen} className="space-y-4 px-5 pb-5 sm:px-6 sm:pb-6">
          {uppgifter}
          <Button ref={andraKnapp} variant="outline" className="px-4 whitespace-nowrap" onClick={oppna}>
            <Pencil className="size-4" aria-hidden />
            Ändra uppgifter
          </Button>
        </div>
      </section>
    )
  }

  return (
    <Sektion rubrik="Ändra turen">
      <form onSubmit={spara} onKeyDown={avbrytMedEscape(() => setRedigerar(false))} noValidate className="@container space-y-4">
        <Falt etikett="Namn">
          <Input autoFocus required maxLength={80} value={form.namn} onChange={(e) => andra('namn', e.target.value)} />
        </Falt>
        <Falt etikett="Destination">
          <Input maxLength={80} placeholder="T.ex. Sarek" value={form.destination ?? ''} onChange={(e) => andra('destination', e.target.value)} />
        </Falt>
        <Falt etikett="Startpunkt">
          <Input maxLength={80} placeholder="T.ex. Aktse" value={form.startpunkt ?? ''} onChange={(e) => andra('startpunkt', e.target.value)} />
        </Falt>

        <NarFalt
          nar={nar}
          fel={narfel}
          hjalp="Vandringsdagarna kan vara färre än resans dagar."
          onAndra={(n) => {
            setNar(n)
            setNarfel(null)
            setFel('')
          }}
        />

        <Falt etikett="Reservdagar">
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            max={10}
            value={form.reservdagar}
            onChange={(e) => andra('reservdagar', antalFranFalt(e.target.value) ?? 0)}
            className="w-32"
          />
        </Falt>
        {varning && (
          <p role="status" className="rounded-md border border-accent/25 bg-accent-soft px-4 py-3 text-sm">
            {varning}
          </p>
        )}

        {fel && (
          <p role="alert" className="text-sm text-destructive">
            {fel}
          </p>
        )}

        <div className="flex gap-2">
          <Button type="submit" className="flex-1" disabled={sparar || !form.namn.trim()}>
            {sparar ? 'Sparar …' : 'Spara'}
          </Button>
          <Button type="button" variant="outline" onClick={() => setRedigerar(false)}>
            Avbryt
          </Button>
        </div>
      </form>
    </Sektion>
  )
}

function Falt({ etikett, children }: { etikett: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="block text-sm font-medium">{etikett}</span>
      {children}
    </label>
  )
}
