import { BadgeCheck, Check } from 'lucide-react'
import { useId, useState } from 'react'
import { granskning, type Granskningsuppgifter } from '@/moduler/utrustning/logik/granskning'
import { cn } from '@/lib/utils'

/** Brickans utseende. Den högre nivån har fylld bakgrund, den lägre en ram i primärfärgen (minst 3 till 1 mot bakgrunden). */
function brickklass(niva: 'stickprov' | 'granskad') {
  return cn(
    'inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-primary',
    niva === 'stickprov' ? 'bg-primary-soft' : 'border border-primary',
  )
}

/**
 * Granskningsmärket: en liten bricka med bock och texten Granskad, sist i brickraden. Ett tryck visar förklaringen med
 * nivån och datumet på en egen rad under brickorna. Brickan är liten, men tryckytan är 44 px hög. En produkt utan nivå
 * får inget märke. Det står i stället i detaljvyn i förrådet.
 */
export function Granskad({ produkt, className }: { produkt: Granskningsuppgifter; className?: string }) {
  const id = useId()
  const [oppen, setOppen] = useState(false)
  const { niva, marke, forklaring } = granskning(produkt)

  if (!marke || niva === 'ingen') return null
  const Ikon = niva === 'stickprov' ? BadgeCheck : Check

  return (
    <>
      <button
        type="button"
        aria-expanded={oppen}
        aria-controls={id}
        onClick={() => setOppen((o) => !o)}
        className={cn(
          // Tryckytan sträcker sig 11 px över och under brickan, så att den blir 44 px hög utan att raden blir högre.
          'group relative inline-flex rounded-full before:absolute before:-inset-x-1 before:-inset-y-[11px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          className,
        )}
      >
        <span className={cn(brickklass(niva), niva === 'stickprov' ? 'group-hover:bg-primary-soft/70' : 'group-hover:bg-primary-soft/40')}>
          <Ikon className="size-3.5" aria-hidden />
          Granskad
          <span className="sr-only">: {marke}</span>
        </span>
      </button>
      <p id={id} hidden={!oppen} role="status" className="basis-full text-sm text-muted-foreground">
        {marke}. {forklaring}
      </p>
    </>
  )
}

/** Samma bricka utan förklaring, där den står inne i en annan knapp, till exempel en rad i förrådet. */
export function GranskadBricka({ produkt }: { produkt: Granskningsuppgifter }) {
  const { niva, marke } = granskning(produkt)
  if (!marke || niva === 'ingen') return null
  const Ikon = niva === 'stickprov' ? BadgeCheck : Check
  return (
    <span className={brickklass(niva)}>
      <Ikon className="size-3.5" aria-hidden />
      Granskad
      <span className="sr-only">: {marke}</span>
    </span>
  )
}
