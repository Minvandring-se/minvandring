import { Plus } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { textlankStil } from '@/components/ui/knappStil'
import { SokFalt } from '@/components/ui/sokfalt'
import { sakerText, vikterSaknas } from '@/moduler/packning'
import { Ungefar } from '@/moduler/utrustning/komponenter/Kryssruta'
import { formateraVikt, summeraVikt } from '@/moduler/utrustning/logik/forrad'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'

/**
 * Toppen på Mitt förråd: hela vikten stort, med "minst" eller ≈ när någon vikt saknas eller är uppskattad, antalet och
 * vikterna som saknas, som visar just de sakerna. Sökningen filtrerar listan direkt, och Lägg till står bredvid.
 */
export function Forradstopp({
  saker,
  sok,
  onSok,
  baraUtanVikt,
  onUtanVikt,
  onLaggTill,
  val,
  minimera,
}: {
  saker: readonly Forradssak[]
  sok: string
  onSok: (sok: string) => void
  /** Listan visar bara sakerna utan vikt. */
  baraUtanVikt: boolean
  onUtanVikt: () => void
  onLaggTill: () => void
  /** Knappen Visa och sortera. */
  val: ReactNode
  /** Minimera alla eller Öppna alla, till höger på raden med antalet. */
  minimera?: ReactNode
}) {
  // Söktexten hålls i fältet medan man skriver, eftersom adressen uppdateras efter fältet. Ändras sökningen utifrån
  // (till exempel Visa hela förrådet) medan fältet inte har fokus följer fältet med.
  const [text, setText] = useState(sok)
  const sokdel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!sokdel.current?.contains(document.activeElement)) setText(sok)
  }, [sok])
  const { viktG, utanVikt, uppskattad, allaSaknas } = summeraVikt(saker)
  const tomt = saker.length === 0
  return (
    <div className="pt-4 pb-4 lg:grid lg:grid-cols-2 lg:items-end lg:gap-12 lg:pt-2 lg:pb-7">
      <div className="min-w-0">
        <h1 className={tomt ? 'text-[2.1875rem] leading-tight tracking-[-0.03em] lg:text-[2.75rem]' : 'mb-1 text-[1.375rem] leading-tight'}>Mitt förråd</h1>
        {!tomt && (
          <>
            <p className="text-[3.5rem] leading-none font-bold tracking-[-0.045em] text-primary tabular-nums max-[359px]:text-5xl lg:text-7xl">
              {allaSaknas ? (
                <span className="text-4xl tracking-[-0.03em]">Inga vikter än</span>
              ) : (
                <>
                  {utanVikt > 0 && !uppskattad && <span className="text-2xl font-medium tracking-normal">minst </span>}
                  {uppskattad && <Ungefar />}
                  <span className="whitespace-nowrap">{formateraVikt(viktG)}</span>
                </>
              )}
            </p>
            <p className="flex min-h-11 flex-wrap items-center gap-x-1.5 text-muted-foreground">
              {sakerText(saker.length)}
              {(utanVikt > 0 || baraUtanVikt) && (
                <>
                  <span aria-hidden>·</span>
                  <button type="button" onClick={onUtanVikt} className={cn(textlankStil, !baraUtanVikt && 'text-accent-strong hover:text-accent-strong')}>
                    {baraUtanVikt ? 'Visa alla saker' : vikterSaknas(utanVikt)}
                  </button>
                </>
              )}
              {minimera && <span className="ml-auto">{minimera}</span>}
            </p>
          </>
        )}
      </div>
      <div className="mt-2 flex gap-2 lg:mb-1.5">
        {!tomt && (
          <div ref={sokdel} className="min-w-0 flex-1">
            <SokFalt
              etikett="Sök i förrådet"
              doldEtikett
              varde={text}
              onAndra={(t) => {
                setText(t)
                onSok(t)
              }}
              placeholder="Sök"
            />
          </div>
        )}
        {!tomt && val}
        <Button aria-haspopup="dialog" onClick={onLaggTill} className={cn('h-14 shrink-0 px-4', tomt && 'max-sm:w-full')}>
          <Plus className="size-5 shrink-0" aria-hidden />
          <span>
            Lägg till<span className={tomt ? undefined : 'sr-only'}> utrustning</span>
          </span>
        </Button>
      </div>
    </div>
  )
}
