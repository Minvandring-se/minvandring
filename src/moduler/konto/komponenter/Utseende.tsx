import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { Segmentval } from '@/components/ui/segmentval'
import { supabase } from '@/lib/supabase'
import { useTema } from '@/moduler/konto/hookar/useTema'
import type { Temaval } from '@/moduler/konto/logik/tema'

const VAL: { val: Temaval; namn: string; ikon: LucideIcon }[] = [
  { val: 'ljus', namn: 'Ljust', ikon: Sun },
  { val: 'mork', namn: 'Mörkt', ikon: Moon },
  { val: 'system', namn: 'Som enheten', ikon: Monitor },
]

/**
 * Valet av ljust, mörkt eller som enheten, på en rad med Segmentval. Valet sparas på kontot och gäller på alla enheter.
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
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-4">
      <span id={`${id}-rubrik`} className="font-medium">
        Utseende
      </span>
      <Segmentval
        aria-labelledby={`${id}-rubrik`}
        className="sm:min-w-[22rem]"
        segment={VAL.map(({ val: v, namn, ikon: Ikon }) => ({ varde: v, namn, ikon: <Ikon className="hidden size-4 shrink-0 sm:block" aria-hidden /> }))}
        vald={val}
        onValj={(v) => void valjOchSpara(v)}
      />
      {fel && (
        <p role="alert" className="text-sm text-destructive sm:basis-full">
          Valet gäller här men gick inte att spara på kontot. Försök igen.
        </p>
      )}
    </div>
  )
}
