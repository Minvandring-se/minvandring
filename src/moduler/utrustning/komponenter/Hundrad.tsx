import { useRef } from 'react'
import { Ikon } from '@/components/ikoner/Ikon'
import { Delval } from '@/components/ui/delval'
import { textlankStil } from '@/components/ui/knappStil'
import { HUNDVAL, type Hundval } from '@/moduler/utrustning/logik/forradshund'
import { cn } from '@/lib/utils'

/** Raden under bilden av förrådet: lägg till en hund, välj vad den har på sig eller ta bort den. Ändrar bara bilden. */
export function Hundrad({ hund, onValj, className }: { hund: Hundval | null; onValj: (hund: Hundval | 'utan') => void; className?: string }) {
  const rad = useRef<HTMLDivElement>(null)
  /** Knappen man tryckte på försvinner, så fokus går till raden. */
  function byt(nytt: Hundval | 'utan') {
    onValj(nytt)
    rad.current?.focus({ preventScroll: true })
  }
  return (
    <div ref={rad} tabIndex={-1} role="group" aria-label="Hund i bilden" className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 outline-none', className)}>
      {hund === null ? (
        <button type="button" onClick={() => byt('klovjevaska')} className={cn(textlankStil, 'inline-flex items-center gap-2 text-sm')}>
          <Ikon namn="hund" storlek={20} className="text-primary" />
          Lägg till en hund
        </button>
      ) : (
        <>
          <Delval etikett="Hunden har på sig" delar={HUNDVAL} vald={hund} onValj={onValj} className="w-full sm:w-96" />
          <button type="button" onClick={() => byt('utan')} className={cn(textlankStil, 'text-sm')}>
            Ta bort hunden
          </button>
        </>
      )}
    </div>
  )
}
