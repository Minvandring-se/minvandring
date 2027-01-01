import { Plus } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { textlankStil } from '@/components/ui/knappStil'
import { SokFalt } from '@/components/ui/sokfalt'
import { sakerText, vikterSaknas } from '@/moduler/packning'
import { Ungefar } from '@/moduler/utrustning/komponenter/Kryssruta'
import { formateraVikt, summeraVikt, viktstatus } from '@/moduler/utrustning/logik/forrad'
import { uppskattadeText } from '@/moduler/utrustning/logik/fyllIVikter'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'

/**
 * Toppen på Mitt förråd: hela vikten stort, med "minst" eller ≈ när någon vikt saknas eller är uppskattad, antalet och
 * vikterna som saknas eller är uppskattade, som öppnar Fyll i vikter. Sökningen filtrerar listan direkt. Under
 * den står Lägg till utrustning och Välj till packlista bredvid varandra.
 */
export function Forradstopp({
  saker,
  hamtat,
  sok,
  onSok,
  onFyllIVikter,
  onLaggTill,
  val,
  markera,
  minimera,
}: {
  saker: readonly Forradssak[]
  /** Förrådet är hämtat, så att ett tomt förråd verkligen är tomt. */
  hamtat: boolean
  sok: string
  onSok: (sok: string) => void
  onFyllIVikter: () => void
  onLaggTill: () => void
  /** Knappen Visa och sortera. */
  val: ReactNode
  /** Knappen Välj till packlista, när det finns saker att välja. */
  markera: ReactNode
  /** Öppna alla eller Stäng alla, till höger på raden med antalet. */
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
  const uppskattade = saker.filter((s) => viktstatus(s) === 'uppskattad').length
  const tomt = saker.length === 0
  return (
    <div className="pt-4 pb-4 lg:grid lg:grid-cols-2 lg:items-end lg:gap-12 lg:pt-2 lg:pb-7">
      <div className="min-w-0">
        <h1 className={tomt ? 'text-[2.1875rem] leading-tight tracking-[-0.03em] lg:text-[2.75rem]' : 'mb-1 text-[1.375rem] leading-tight'}>Mitt förråd</h1>
        {tomt && hamtat && <p className="mt-1 max-w-prose text-muted-foreground">Lägg in dina saker en gång, så väljer du bland dem när du packar för nästa tur.</p>}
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
              {(utanVikt > 0 || uppskattade > 0) && (
                <>
                  <span aria-hidden>·</span>
                  <button type="button" aria-haspopup="dialog" onClick={onFyllIVikter} className={cn(textlankStil, utanVikt > 0 && 'text-accent-strong hover:text-accent-strong')}>
                    {utanVikt > 0 ? vikterSaknas(utanVikt) : uppskattadeText(uppskattade)}
                  </button>
                </>
              )}
              {minimera && <span className="ml-auto">{minimera}</span>}
            </p>
          </>
        )}
      </div>
      <div className={cn('space-y-2 lg:mb-1.5', tomt ? 'mt-4' : 'mt-2')}>
        {!tomt && (
          <div className="flex gap-2">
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
            {val}
          </div>
        )}
        {/* Båda ska synas utskrivna i mobil, så ikonerna visas först när de får plats. */}
        <div className={cn(!tomt && 'grid grid-cols-2 gap-2')}>
          <Button aria-haspopup="dialog" onClick={onLaggTill} className={cn('min-h-12 px-2 text-[0.9375rem]', tomt && 'px-4 max-sm:w-full')}>
            <Plus className={cn('size-5 shrink-0', !tomt && 'max-sm:hidden')} aria-hidden />
            Lägg till utrustning
          </Button>
          {!tomt && markera}
        </div>
      </div>
    </div>
  )
}
