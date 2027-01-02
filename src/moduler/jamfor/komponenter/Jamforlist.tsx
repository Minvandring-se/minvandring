import { Plus, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import { Jamforvy, LISTKNAPP } from '@/moduler/jamfor/komponenter/Jamforvy'
import { Sortikon } from '@/moduler/jamfor/komponenter/Sortikon'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { useJamfor } from '@/moduler/jamfor/hookar/useJamfor'
import { MAX_JAMFOR } from '@/moduler/jamfor/logik/jamfor'
import { ikonKnappStil } from '@/components/ui/knappStil'
import { cn } from '@/lib/utils'

/** Knappen man tryckte på försvinner: fokus går till knappen som öppnar jämförelsen, eller till sidan när listen är tom. */
function fokusEfterBorttagning() {
  requestAnimationFrame(() => (document.getElementById(LISTKNAPP) ?? document.querySelector('main'))?.focus({ preventScroll: true }))
}

/**
 * Jämförelselisten: fast längst ner i mobil, ovanför menyn, och nere till höger på dator. Den visar de valda sakerna med
 * ett kryss på var och en, Välj en till när bara en är vald, knappen Jämför och Rensa, som tar bort
 * alla val och stänger listen med ett tryck. Den syns i Utrustningskatalogen, Mitt
 * förråd och Matkatalogen, och valet följer med mellan dem. Här finns också frågan om vilken som ska ersättas när man
 * väljer en fjärde, och själva jämförelsen, som står i adressen (?jamfor=1) så att bakåtknappen stänger den.
 */
export function Jamforlist({ dold = false }: { dold?: boolean }) {
  const j = useJamfor()
  const detalj = useDetaljParam('jamfor')
  const visa = j.saker.length > 0 && !dold
  const { pathname, search } = useLocation()
  const list = useRef<HTMLElement>(null)
  const { meddelande, rensaMeddelande, finnsLista } = j

  useEffect(() => {
    finnsLista(true)
    return () => finnsLista(false)
  }, [finnsLista])

  // Meddelandet gäller det man just tryckte på. Det försvinner när man byter sida eller trycker någon annanstans, så
  // att det inte står kvar och talar om tält medan man tittar på kläder.
  useEffect(() => {
    rensaMeddelande()
  }, [pathname, search, rensaMeddelande])
  useEffect(() => {
    if (!meddelande) return
    const tryck = (e: PointerEvent) => {
      if (!(e.target instanceof Node) || !list.current?.contains(e.target)) rensaMeddelande()
    }
    document.addEventListener('pointerdown', tryck, true)
    return () => document.removeEventListener('pointerdown', tryck, true)
  }, [meddelande, rensaMeddelande])

  // Plats nedanför sidfoten, så att listen inte täcker det sista på sidan (också länkarna i sidfoten).
  useEffect(() => {
    if (!visa) return
    document.documentElement.dataset.jamforlist = ''
    return () => {
      delete document.documentElement.dataset.jamforlist
    }
  }, [visa])

  const jamforknapp = (
    <Button id={LISTKNAPP} className="h-full min-h-11 w-full" aria-haspopup="dialog" onClick={() => detalj.oppna('1')}>
      Jämför
    </Button>
  )

  return (
    <>
      {visa && (
        <>
          <section
            ref={list}
            aria-label="Jämförelse"
            // Samma höjd som fastRad i mobil, så att listen går fri från plusset (Ny tur).
            className="fixed inset-x-3 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-xl space-y-2 rounded-lg border border-border bg-card p-2 shadow-lyft lg:inset-x-auto lg:right-6 lg:bottom-6 lg:w-[32rem]"
          >
            <div className="flex items-center gap-2 pl-1">
              <p role="status" className={cn('min-w-0 flex-1 text-sm', j.meddelande ? 'text-accent-strong' : 'text-muted-foreground')}>
                {j.meddelande ?? `${j.saker.length} av ${MAX_JAMFOR} valda att jämföra`}
              </p>
              <Button
                variant="ghost"
                className="shrink-0 px-3 text-sm text-primary"
                aria-label="Rensa jämförelsen"
                onClick={() => {
                  j.rensa()
                  fokusEfterBorttagning()
                }}
              >
                Rensa
              </Button>
            </div>
            <ul className="grid grid-cols-2 gap-2">
              {Array.from({ length: Math.max(2, j.saker.length) }, (_, i) => j.saker[i]).map((sak, i) =>
                sak ? (
                  <li key={sak.id} className="flex min-h-14 items-center gap-2 rounded-ruta bg-muted/60 py-1 pl-2">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-card max-[22rem]:hidden">
                      <Sortikon sort={sak.sort} storlek={20} />
                    </span>
                    <span className="line-clamp-2 min-w-0 flex-1 text-sm font-medium break-words">{sak.namn}</span>
                    <button
                      type="button"
                      aria-label={`Ta bort ${sak.namn} ur jämförelsen`}
                      onClick={() => {
                        j.taBort(sak.id)
                        fokusEfterBorttagning()
                      }}
                      className={ikonKnappStil()}
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </li>
                ) : (
                  <li key={`tom-${i}`}>
                    <button
                      id={LISTKNAPP}
                      type="button"
                      aria-haspopup="dialog"
                      onClick={() => detalj.oppna('1')}
                      className="flex min-h-14 w-full cursor-pointer items-center gap-2 rounded-ruta border border-dashed border-muted-foreground/40 px-3 text-left text-sm font-medium text-primary transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <Plus className="size-4 shrink-0" aria-hidden />
                      Välj en till
                    </button>
                  </li>
                ),
              )}
              {/* Med tre valda är knappen den fjärde rutan, så att listen inte blir högre. */}
              {j.saker.length === MAX_JAMFOR && <li>{jamforknapp}</li>}
            </ul>
            {j.saker.length === 2 && jamforknapp}
          </section>
        </>
      )}

      {j.vantar && (
        <Dialog etikett="Vilken ska bytas ut?" onStang={j.avbrytVantan} className="w-[min(100%-2rem,28rem)]">
          <div className="space-y-4 rounded-yta bg-card p-5">
            <h2 className="text-xl">Jämför högst tre åt gången</h2>
            <p>Vilken vill du byta ut mot {j.vantar.namn}?</p>
            <div className="grid gap-2">
              {j.saker.map((s) => (
                <Button key={s.id} variant="outline" className="h-auto min-h-11 justify-start py-2 text-left whitespace-normal" onClick={() => j.ersatt(s.id)}>
                  Byt ut {s.namn}
                </Button>
              ))}
              <Button variant="ghost" onClick={j.avbrytVantan}>
                Avbryt
              </Button>
            </div>
          </div>
        </Dialog>
      )}

      {detalj.id && j.saker.length > 0 && <Jamforvy saker={j.saker} onStang={detalj.stang} />}
    </>
  )
}
