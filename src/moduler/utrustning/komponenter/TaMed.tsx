import { MoreHorizontal, Trash2, Undo2, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { textlankStil } from '@/components/ui/knappStil'
import { fastRad } from '@/components/app/fastRad'
import { sakerText } from '@/moduler/packning'
import { Viktsumma } from '@/moduler/utrustning/komponenter/Viktsumma'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'

const valdaText = (antal: number) => `${sakerText(antal)} ${antal === 1 ? 'vald' : 'valda'}`

interface Val {
  /** Sakerna man har valt att ta med. */
  saker: readonly Forradssak[]
  onTom: () => void
  onTaBort: () => void
  onPacklista: () => void
}

/** Ta med på tur på dator, under kategorierna: det valdas vikt och antal, och vägen till packlistan. Syns också när kategorierna är högre än skärmen. */
export function TaMedRuta({ saker, onTom, onTaBort, onPacklista }: Val) {
  const id = useId()
  const antal = saker.length
  return (
    <section aria-labelledby={id} className="sticky bottom-0 mt-3 shrink-0 border-t border-border bg-background pt-4 pb-3 max-lg:hidden">
      <h2 id={id} className="text-xl tracking-[-0.02em]">
        Ta med på tur
      </h2>
      <div aria-live="polite" className="pt-1 pb-3 leading-snug text-muted-foreground">
        {antal === 0 ? (
          <p>Tryck på Ta med vid det du vill packa.</p>
        ) : (
          <>
            <p className="text-[1.75rem] leading-tight font-bold tracking-[-0.03em] text-primary tabular-nums">
              <Viktsumma saker={saker} />
            </p>
            <p>{valdaText(antal)}</p>
          </>
        )}
      </div>
      {antal > 0 && (
        <>
          <Button className="w-full" onClick={onPacklista}>
            Till packlistan
          </Button>
          <div className="flex flex-wrap justify-between gap-x-4">
            <button type="button" onClick={onTom} className={cn(textlankStil, 'text-[0.9375rem]')}>
              Töm
            </button>
            <button type="button" onClick={onTaBort} className={cn(textlankStil, 'text-[0.9375rem] text-destructive hover:text-destructive')}>
              Ta bort ur förrådet
            </button>
          </div>
        </>
      )}
    </section>
  )
}

/** Samma val i mobil, som en rad längst ner: antal och vikt, en meny med Ta bort, Till packlistan och ett kryss som tömmer valet. */
export function TaMedRad({ saker, onTom, onTaBort, onPacklista, angra }: Val & { /** En borttagning som går att ångra medan något är valt. */ angra: { text: string; sekunder: number; onAngra: () => void } | null }) {
  const antal = saker.length
  return (
    <div role="region" aria-label="Ta med på tur" className={cn(fastRad, 'gap-1 bg-primary-soft lg:hidden')}>
      <p className="mr-auto min-w-0 flex-1 leading-tight" aria-live="polite">
        <span className="block font-semibold tabular-nums">{valdaText(antal)}</span>
        <span className="block text-[0.9375rem]">
          <Viktsumma saker={saker} enRad utanAntal />
        </span>
      </p>
      <Valmeny antal={antal} onTaBort={onTaBort} />
      <Button onClick={onPacklista} className="px-4 max-[359px]:order-last max-[359px]:w-full">
        Till packlistan
      </Button>
      <IkonKnapp etikett="Töm valet" onClick={onTom}>
        <X className="size-5" aria-hidden />
      </IkonKnapp>
      {angra && (
        <div role="status" className="flex w-full items-center justify-between gap-2 border-t border-border pt-1">
          <p className="min-w-0 text-sm">{angra.text}</p>
          <Button variant="outline" onClick={angra.onAngra}>
            <Undo2 className="size-4" aria-hidden />
            Ångra ({angra.sekunder})
          </Button>
        </div>
      )}
    </div>
  )
}

/** Menyn i raden för valda saker, med Ta bort. Stängs med Esc, ett val eller ett tryck utanför. */
function Valmeny({ antal, onTaBort }: { antal: number; onTaBort: () => void }) {
  const id = useId()
  const [oppen, setOppen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!oppen) return
    const utanfor = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOppen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOppen(false)
    document.addEventListener('pointerdown', utanfor)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', utanfor)
      document.removeEventListener('keydown', esc)
    }
  }, [oppen])
  return (
    <div ref={ref} className="relative">
      <IkonKnapp etikett="Fler val för valda saker" aria-haspopup="menu" aria-expanded={oppen} aria-controls={`${id}-meny`} onClick={() => setOppen((o) => !o)}>
        <MoreHorizontal className="size-5" aria-hidden />
      </IkonKnapp>
      {oppen && (
        <div id={`${id}-meny`} role="menu" className="absolute right-0 bottom-full mb-2 w-56 rounded-ruta border border-border bg-card p-1 text-foreground shadow-[var(--shadow-lyft)]">
          <button
            type="button"
            role="menuitem"
            className="flex min-h-11 w-full items-center gap-2 rounded-knapp px-3 text-left text-[0.9375rem] text-destructive hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            onClick={() => {
              setOppen(false)
              onTaBort()
            }}
          >
            <Trash2 className="size-4" aria-hidden />
            Ta bort {sakerText(antal)}
          </button>
        </div>
      )}
    </div>
  )
}
