import { Plus } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { Segmentval } from '@/components/ui/segmentval'
import { useApp } from '@/hooks/useApp'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { Kommunfalt } from '@/moduler/konto/komponenter/Kommunfalt'
import { MODELLVAL, NIVAER, omDigSammanfattning, tolkaOmDig, type OmDig as OmDigVarden, type Vandringsniva } from '@/moduler/konto/logik/omdig'

/**
 * Om dig: en sammanfattning av hemkommun, vandringsnivå och Visa i första hand, och formuläret i en Panel. Allt är
 * frivilligt, sparas direkt när man väljer och går att tömma. Bara man själv ser det (profiler läses bara av ägaren).
 */
export function OmDig() {
  const { anvandarId, setModellval } = useApp()
  const [varden, setVarden] = useState<OmDigVarden | null | 'fel'>(null)
  const [omgang, setOmgang] = useState(0)
  const [oppen, setOppen] = useState(false)

  useEffect(() => {
    if (!supabase || !anvandarId) return
    let aktuell = true
    supabase
      .from('profiler')
      .select('hemkommun, vandringsniva, modellval')
      .eq('id', anvandarId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (aktuell) setVarden(error ? 'fel' : tolkaOmDig(data))
      })
    return () => {
      aktuell = false
    }
  }, [anvandarId, omgang])

  if (varden === 'fel') return <Laddfel vad="dina uppgifter" onForsokIgen={() => setOmgang((n) => n + 1)} />
  if (varden === null)
    return (
      <div aria-busy>
        <span className="sr-only">Hämtar dina uppgifter</span>
        <Skelett className="h-16 w-full" />
      </div>
    )

  const rader = omDigSammanfattning(varden)
  return (
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        {rader.length === 0 ? (
          <p className="text-muted-foreground">Berätta lite om dig</p>
        ) : (
          <dl className="space-y-1">
            {rader.map((r) => (
              <div key={r.etikett}>
                <dt className="inline text-muted-foreground">{r.etikett}: </dt>
                <dd className="inline font-semibold">{r.varde}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <Button variant="outline" onClick={() => setOppen(true)}>
        {rader.length === 0 && <Plus className="size-4 text-hjortron-ikon" aria-hidden />}
        {rader.length === 0 ? 'Lägg till' : 'Ändra'}
      </Button>
      {oppen && (
        <OmDigPanel
          varden={varden}
          onAndrad={(nya, andring) => {
            setVarden(nya)
            if ('modellval' in andring) setModellval(andring.modellval ?? null)
          }}
          onStang={() => setOppen(false)}
        />
      )}
    </div>
  )
}

const nivakort =
  'flex min-h-11 cursor-pointer items-start gap-3 rounded-md border border-border bg-card px-4 py-3 transition-colors hover:bg-muted has-checked:border-primary has-checked:bg-primary-soft has-checked:ring-1 has-checked:ring-primary has-checked:ring-inset has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring'

/** Formuläret. Varje val sparas direkt, så Klar stänger bara panelen. */
function OmDigPanel({ varden, onAndrad, onStang }: { varden: OmDigVarden; onAndrad: (nya: OmDigVarden, andring: Partial<OmDigVarden>) => void; onStang: () => void }) {
  const id = useId()
  const { anvandarId } = useApp()
  const [sparar, setSparar] = useState(false)
  const [besked, setBesked] = useState<'sparat' | 'fel' | null>(null)

  async function spara(andring: Partial<OmDigVarden>) {
    if (!supabase || !anvandarId) return
    setSparar(true)
    setBesked(null)
    const { error } = await supabase.from('profiler').update(andring).eq('id', anvandarId)
    setSparar(false)
    if (error) return setBesked('fel')
    onAndrad({ ...varden, ...andring }, andring)
    setBesked('sparat')
  }

  const nivaval: { nyckel: Vandringsniva | null; namn: string; text?: string }[] = [...NIVAER, { nyckel: null, namn: 'Vill inte säga' }]

  return (
    <Panel etikett="Om dig" rubrik={<h2 className="text-2xl">Om dig</h2>} onStang={onStang} fot={<Button onClick={onStang}>Klar</Button>}>
      <div className="space-y-6">
        <p className="text-sm text-muted-foreground">Frivilligt. Det du väljer sparas direkt, och du kan tömma det när du vill.</p>

        <Kommunfalt kod={varden.hemkommun} upptagen={sparar} onValj={(hemkommun) => spara({ hemkommun })} />

        <fieldset className="space-y-2" disabled={sparar}>
          <legend className="mb-1 font-medium">Vandringsnivå</legend>
          {nivaval.map((n) => (
            <label key={n.nyckel ?? 'ingen'} className={nivakort}>
              <input
                type="radio"
                name={`${id}-niva`}
                checked={varden.vandringsniva === n.nyckel}
                onChange={() => spara({ vandringsniva: n.nyckel })}
                className="mt-0.5 size-5 shrink-0 accent-primary"
              />
              <span>
                <span className="block font-medium">{n.namn}</span>
                {n.text && <span className="block text-sm text-muted-foreground">{n.text}</span>}
              </span>
            </label>
          ))}
        </fieldset>

        <div className="space-y-2">
          <p id={`${id}-modell`} className="font-medium">
            Visa i första hand
          </p>
          <Segmentval
            aria-labelledby={`${id}-modell`}
            segment={MODELLVAL.map((m) => ({ varde: m.nyckel, namn: m.namn }))}
            vald={varden.modellval ?? 'bada'}
            disabled={sparar}
            onValj={(modellval) => spara({ modellval })}
          />
          <p className="text-sm text-muted-foreground">När katalogen och Mitt förråd har ett plagg som herr- och dammodell är ditt val förvalt.</p>
        </div>

        <p role="status" className={cn('text-sm', !besked && 'sr-only')}>
          {besked === 'sparat' && <span className="font-medium text-primary">Sparat.</span>}
          {besked === 'fel' && <span className="text-destructive">Det gick inte att spara. Kontrollera uppkopplingen och försök igen.</span>}
        </p>
      </div>
    </Panel>
  )
}
