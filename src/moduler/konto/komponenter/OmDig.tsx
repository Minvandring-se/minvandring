import { useEffect, useId, useState } from 'react'
import { Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { Button } from '@/components/ui/button'
import { useApp } from '@/hooks/useApp'
import { supabase } from '@/lib/supabase'
import { Kommunfalt } from '@/moduler/konto/komponenter/Kommunfalt'
import { MODELLVAL, NIVAER, OM_DIG_TEXT, tolkaOmDig, type OmDig as OmDigVarden } from '@/moduler/konto/logik/omdig'

const segment =
  'flex min-h-11 cursor-pointer items-center justify-center rounded-[0.625rem] px-1 text-center text-sm font-medium text-muted-foreground transition-colors hover:text-foreground has-checked:bg-card has-checked:font-semibold has-checked:text-foreground has-checked:shadow-soft has-checked:ring-1 has-checked:ring-primary/40 mork:has-checked:bg-background has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring'

/**
 * Om dig: hemkommun, vandringsnivå och Visa i första hand. Allt är frivilligt, sparas direkt när man väljer och går att
 * tömma. Bara man själv ser det (profiler läses bara av ägaren).
 */
export function OmDig() {
  const id = useId()
  const { anvandarId, setModellval } = useApp()
  const [varden, setVarden] = useState<OmDigVarden | null | 'fel'>(null)
  const [omgang, setOmgang] = useState(0)
  const [sparar, setSparar] = useState(false)
  const [besked, setBesked] = useState<'sparat' | 'fel' | null>(null)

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

  async function spara(andring: Partial<OmDigVarden>) {
    if (!supabase || !anvandarId || varden === null || varden === 'fel') return
    setSparar(true)
    setBesked(null)
    const { error } = await supabase.from('profiler').update(andring).eq('id', anvandarId)
    setSparar(false)
    if (error) return setBesked('fel')
    setVarden({ ...varden, ...andring })
    if ('modellval' in andring) setModellval(andring.modellval ?? null)
    setBesked('sparat')
  }

  if (varden === 'fel') return <Laddfel vad="dina uppgifter" onForsokIgen={() => setOmgang((n) => n + 1)} />
  if (varden === null)
    return (
      <div className="space-y-4" aria-busy>
        <span className="sr-only">Hämtar dina uppgifter</span>
        <Skelett className="h-11 w-full" />
        <Skelett className="h-24 w-full" />
      </div>
    )

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">{OM_DIG_TEXT}</p>

      <Kommunfalt kod={varden.hemkommun} upptagen={sparar} onValj={(hemkommun) => spara({ hemkommun })} />

      <fieldset className="space-y-1" disabled={sparar}>
        <legend className="mb-1 font-medium">Vandringsnivå</legend>
        {NIVAER.map((n) => (
          <label key={n.nyckel} className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
            <input type="radio" name={`${id}-niva`} checked={varden.vandringsniva === n.nyckel} onChange={() => spara({ vandringsniva: n.nyckel })} className="mt-0.5 size-5 shrink-0 accent-primary" />
            <span>
              <span className="block">{n.namn}</span>
              <span className="block text-sm text-muted-foreground">{n.text}</span>
            </span>
          </label>
        ))}
        {varden.vandringsniva && (
          <Button variant="ghost" className="text-primary" onClick={() => spara({ vandringsniva: null })}>
            Töm vandringsnivån
          </Button>
        )}
      </fieldset>

      <fieldset className="space-y-2" disabled={sparar} aria-describedby={`${id}-modell`}>
        <legend className="mb-1 font-medium">Visa i första hand</legend>
        <div className="grid grid-cols-3 gap-1 rounded-md bg-muted p-1">
          {MODELLVAL.map((m) => (
            <label key={m.nyckel} className={segment}>
              <input type="radio" name={`${id}-modell`} checked={(varden.modellval ?? 'bada') === m.nyckel} onChange={() => spara({ modellval: m.nyckel })} className="sr-only" />
              {m.namn}
            </label>
          ))}
        </div>
        <p id={`${id}-modell`} className="text-sm text-muted-foreground">
          När katalogen och Mitt förråd har ett plagg som herr- och dammodell är ditt val förvalt.
        </p>
      </fieldset>

      <p role="status" className="text-sm">
        {besked === 'sparat' && <span className="font-medium text-primary">Sparat.</span>}
        {besked === 'fel' && <span className="text-destructive">Det gick inte att spara. Kontrollera uppkopplingen och försök igen.</span>}
      </p>
    </div>
  )
}
