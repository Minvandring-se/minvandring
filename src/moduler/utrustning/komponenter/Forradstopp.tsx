import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { textlankStil } from '@/components/ui/knappStil'
import { sakerText, vikterSaknas } from '@/moduler/packning'
import { Viktsumma } from '@/moduler/utrustning/komponenter/Viktsumma'
import { summeraVikt, viktstatus } from '@/moduler/utrustning/logik/forrad'
import { uppskattadeText } from '@/moduler/utrustning/logik/fyllIVikter'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'

const delare = 'flex items-center gap-3 before:h-5 before:border-l before:border-border'

/**
 * Toppen på Mitt förråd: namnet, antalet saker, vikten (med "minst" eller ≈ när någon vikt saknas eller är uppskattad)
 * och vikterna som saknas, som öppnar Fyll i vikter. Lägg till utrustning är fylld bara i ett tomt förråd. Annars är
 * det viktigaste att ta med saker på en tur.
 */
export function Forradstopp({
  saker,
  hamtat,
  onFyllIVikter,
  onLaggTill,
}: {
  saker: readonly Forradssak[]
  /** Förrådet är hämtat, så att ett tomt förråd verkligen är tomt. */
  hamtat: boolean
  onFyllIVikter: () => void
  onLaggTill: () => void
}) {
  const { utanVikt, allaSaknas } = summeraVikt(saker)
  const uppskattade = saker.filter((s) => viktstatus(s) === 'uppskattad').length
  const tomt = saker.length === 0
  return (
    <div className={cn('pt-3 lg:pt-7', !tomt && 'flex flex-wrap items-center justify-between gap-x-3 lg:items-end')}>
      <h1 className="text-[1.75rem] leading-tight tracking-[-0.03em] lg:text-5xl">Mitt förråd</h1>
      {tomt && hamtat && <p className="mt-2 max-w-prose text-muted-foreground">Lägg in dina saker en gång, så väljer du bland dem när du packar för nästa tur.</p>}
      <Button variant={tomt ? 'default' : 'outline'} aria-haspopup="dialog" aria-label="Lägg till utrustning" onClick={onLaggTill} className={cn('h-12', tomt ? 'mt-4 max-sm:w-full' : 'pr-4.5 pl-3.5 max-lg:h-11')}>
        <Plus className="size-5 shrink-0" aria-hidden />
        <span>
          Lägg till<span className={cn(!tomt && 'max-sm:hidden')}> utrustning</span>
        </span>
      </Button>
      {!tomt && (
        <p className="flex min-h-11 w-full flex-wrap items-center gap-x-3 text-muted-foreground tabular-nums max-lg:text-[0.9375rem]">
          <strong className="text-foreground">{sakerText(saker.length)}</strong>
          {!allaSaknas && (
            <span className={delare}>
              <span>
                <Viktsumma saker={saker} utanAntal />
              </span>
            </span>
          )}
          {(utanVikt > 0 || uppskattade > 0) && (
            <span className={delare}>
              <button type="button" aria-haspopup="dialog" onClick={onFyllIVikter} className={cn(textlankStil, utanVikt > 0 && 'text-accent-strong hover:text-accent-strong')}>
                {utanVikt > 0 ? vikterSaknas(utanVikt) : uppskattadeText(uppskattade)}
              </button>
            </span>
          )}
        </p>
      )}
    </div>
  )
}
