import { ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Saknas } from '@/moduler/packning/logik/packlista'
import type { PackradRad } from '@/lib/typer'
import { hallIhop } from '@/lib/texter'
import { cn } from '@/lib/utils'

const fokusring = 'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'

/**
 * Det viktigaste som behöver ett svar, i ett band överst i packlistan. En gemensam sak som ingen tar med går att ta på
 * sig direkt, eller öppnar raden när man får välja sin egen sak till den. Allt annat öppnar Det gruppen behöver.
 */
export function Saknasrad({
  saknas,
  kanTaMed,
  kanFyllas,
  sparar,
  onTaMed,
  onValj,
  onVisa,
}: {
  saknas: Saknas
  /** Den inloggade är med i turen och kan ta på sig en gemensam sak. */
  kanTaMed: boolean
  /** Raden är bara ett behov, och jag får välja min sak till den. */
  kanFyllas: (rad: PackradRad) => boolean
  sparar: boolean
  onTaMed: (rad: PackradRad) => void
  /** Öppnar raden med ens egna saker att välja bland. */
  onValj: (rad: PackradRad) => void
  onVisa: () => void
}) {
  const yta = 'flex min-h-13 w-full items-center gap-3 bg-accent-soft py-1 text-left text-sm font-medium text-accent-strong'
  const text = <span className="line-clamp-2 break-words">{hallIhop(saknas.text)}</span>

  if (saknas.typ !== 'barare' || !kanTaMed)
    return (
      <button type="button" onClick={onVisa} className={cn('group px-4 transition-colors hover:text-foreground sm:px-6', fokusring, yta)}>
        <span className="min-w-0 flex-1">{text}</span>
        <span className="inline-flex shrink-0 items-center gap-1 underline-offset-4 group-hover:underline">
          Visa
          <ChevronRight className="size-4" aria-hidden />
        </span>
      </button>
    )

  const valj = kanFyllas(saknas.rad)
  return (
    <div className={cn('pr-2 pl-4 sm:pr-4 sm:pl-6', yta)}>
      {saknas.mer ? (
        <button type="button" onClick={onVisa} className={cn('min-h-11 min-w-0 flex-1 rounded-sm text-left transition-colors hover:text-foreground', fokusring)}>
          {text}
          <span className="block text-xs underline underline-offset-4">{saknas.mer}</span>
        </button>
      ) : (
        <p className="min-w-0 flex-1">{text}</p>
      )}
      <Button variant="outline" className="shrink-0 px-4 whitespace-nowrap text-foreground" disabled={sparar} onClick={() => (valj ? onValj : onTaMed)(saknas.rad)}>
        {valj ? 'Välj din' : 'Ta med'}
        <span className="sr-only">{valj ? ' sak till' : ''} {saknas.rad.namn}</span>
      </Button>
    </div>
  )
}
