import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useTema } from '@/moduler/konto/hookar/useTema'
import type { Temaval } from '@/moduler/konto/logik/tema'

const VAL: { val: Temaval; namn: string; ikon: LucideIcon }[] = [
  { val: 'ljus', namn: 'Ljust', ikon: Sun },
  { val: 'mork', namn: 'Mörkt', ikon: Moon },
  { val: 'system', namn: 'Som enheten', ikon: Monitor },
]

/**
 * Valet av ljust, mörkt eller som enheten, på en rad. Riktiga radioknappar, så att piltangenterna flyttar valet och
 * skärmläsare säger vilket som är valt. Valet sparas på kontot och gäller på alla enheter.
 */
export function Utseende({ anvandarId }: { anvandarId: string }) {
  const id = useId()
  const { val, valj } = useTema()
  const [fel, setFel] = useState(false)

  async function valjOchSpara(nytt: Temaval) {
    valj(nytt)
    if (!supabase || !anvandarId) return
    const { error } = await supabase.from('profiler').update({ tema: nytt }).eq('id', anvandarId)
    setFel(!!error)
  }

  return (
    <fieldset className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-4">
      <legend className="sr-only">Utseende</legend>
      <span aria-hidden className="font-medium">
        Utseende
      </span>
      <div className="grid grid-cols-3 gap-1 rounded-md bg-muted p-1 sm:min-w-[22rem]">
        {VAL.map(({ val: v, namn, ikon: Ikon }) => (
          <label
            key={v}
            className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[0.625rem] px-1 text-center text-sm min-[22.5rem]:whitespace-nowrap font-medium text-muted-foreground transition-colors hover:text-foreground has-checked:bg-card has-checked:font-semibold has-checked:ring-1 has-checked:ring-primary/40 mork:has-checked:bg-background has-checked:text-foreground has-checked:shadow-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring sm:text-base"
          >
            <input type="radio" name={`${id}-tema`} value={v} checked={val === v} onChange={() => valjOchSpara(v)} className="sr-only" />
            <Ikon className="hidden size-4 shrink-0 sm:block" aria-hidden />
            {namn}
          </label>
        ))}
      </div>
      {fel && (
        <p role="alert" className="text-sm text-destructive sm:basis-full">
          Valet gäller här men gick inte att spara på kontot. Försök igen.
        </p>
      )}
    </fieldset>
  )
}
