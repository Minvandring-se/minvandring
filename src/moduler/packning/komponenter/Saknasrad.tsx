import { ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Saknas } from '@/moduler/packning/logik/packlista'
import type { PackradRad } from '@/lib/typer'
import { hallIhop } from '@/lib/texter'
import { cn } from '@/lib/utils'

const fokusring = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/**
 * Det viktigaste som saknas, i en låg rad ovanför packlistan. En gemensam sak som ingen tar med går att ta på sig
 * direkt, och allt annat öppnar Det gruppen behöver.
 */
export function Saknasrad({
  saknas,
  kanTaMed,
  sparar,
  onTaMed,
  onVisa,
}: {
  saknas: Saknas
  /** Den inloggade är med i turen och kan ta på sig en gemensam sak. */
  kanTaMed: boolean
  sparar: boolean
  onTaMed: (rad: PackradRad) => void
  onVisa: () => void
}) {
  const yta = saknas.typ === 'forslag' ? 'bg-muted' : 'border border-accent/25 bg-accent-soft text-accent-strong'
  const text = <span className="line-clamp-2 break-words">{hallIhop(saknas.text)}</span>

  if (saknas.typ !== 'barare' || !kanTaMed)
    return (
      <button type="button" onClick={onVisa} className={cn('group flex min-h-14 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors', fokusring, yta, saknas.typ === 'forslag' ? 'hover:bg-border' : 'hover:border-accent/60')}>
        <span className="min-w-0 flex-1">{text}</span>
        <span className="inline-flex shrink-0 items-center gap-1 underline-offset-4 group-hover:underline">
          Visa
          <ChevronRight className="size-4" aria-hidden />
        </span>
      </button>
    )

  return (
    <div className={cn('flex min-h-14 items-center gap-2 rounded-lg py-1.5 pr-1.5 pl-3 text-sm font-medium', yta)}>
      {saknas.mer ? (
        <button type="button" onClick={onVisa} className={cn('min-h-11 min-w-0 flex-1 rounded-sm text-left transition-colors hover:text-foreground', fokusring)}>
          {text}
          <span className="block text-xs underline underline-offset-4">{saknas.mer}</span>
        </button>
      ) : (
        <p className="min-w-0 flex-1">{text}</p>
      )}
      <Button variant="outline" className="shrink-0 px-3 whitespace-nowrap text-foreground" disabled={sparar} onClick={() => onTaMed(saknas.rad)}>
        Jag tar med den
        <span className="sr-only">: {saknas.rad.namn}</span>
      </Button>
    </div>
  )
}
