import { X } from 'lucide-react'
import { Jamforvy } from '@/components/jamfor/Jamforvy'
import { Sortikon } from '@/components/jamfor/Sortikon'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { useJamfor } from '@/hooks/useJamfor'
import { MAX_JAMFOR } from '@/lib/jamfor'
import { cn } from '@/lib/utils'

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/**
 * Jämförelselisten: fast längst ner i mobil, ovanför menyn, och nere till höger på dator. Den visar de valda sakerna med
 * ett kryss på var och en, en tom plats tills två är valda och knappen Jämför. Den syns i Utrustningskatalogen, Mitt
 * förråd och Matkatalogen, och valet följer med mellan dem. Här finns också frågan om vilken som ska ersättas när man
 * väljer en tredje, och själva jämförelsen, som står i adressen (?jamfor=1) så att bakåtknappen stänger den.
 */
export function Jamforlist({ dold = false }: { dold?: boolean }) {
  const j = useJamfor()
  const detalj = useDetaljParam('jamfor')
  const visa = j.saker.length > 0 && !dold

  return (
    <>
      {visa && (
        <>
          {/* Plats längst ner på sidan, så att listen inte täcker det sista i listan. */}
          <div aria-hidden className="h-44 lg:h-36" />
          <section
            aria-label="Jämförelse"
            className="fixed inset-x-3 bottom-[calc(4rem+1px+env(safe-area-inset-bottom)+0.75rem)] z-30 mx-auto max-w-xl space-y-2 rounded-lg border border-border bg-card p-2 shadow-lyft lg:inset-x-auto lg:right-6 lg:bottom-6 lg:w-[32rem]"
          >
            <ul className="grid grid-cols-2 gap-2">
              {Array.from({ length: MAX_JAMFOR }, (_, i) => j.saker[i]).map((sak, i) =>
                sak ? (
                  <li key={sak.id} className="flex min-h-14 items-center gap-2 rounded-ruta bg-muted/60 py-1 pl-2">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-card">
                      <Sortikon sort={sak.sort} storlek={20} />
                    </span>
                    <span className="line-clamp-2 min-w-0 flex-1 text-sm font-medium break-words">{sak.namn}</span>
                    <button
                      type="button"
                      aria-label={`Ta bort ${sak.namn} ur jämförelsen`}
                      onClick={() => j.taBort(sak.id)}
                      className={cn('flex size-11 shrink-0 items-center justify-center rounded-knapp text-muted-foreground hover:bg-muted hover:text-foreground', fokus)}
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </li>
                ) : (
                  <li key={`tom-${i}`} className="flex min-h-14 items-center rounded-ruta border border-dashed border-muted-foreground/40 px-3 text-sm text-muted-foreground">
                    Välj en till att jämföra med
                  </li>
                ),
              )}
            </ul>
            <p role="status" className={cn('text-sm', j.meddelande ? 'px-1 text-accent-strong' : 'sr-only')}>
              {j.meddelande ?? `${j.saker.length} av ${MAX_JAMFOR} valda att jämföra.`}
            </p>
            {j.saker.length === MAX_JAMFOR && (
              <Button className="w-full" aria-haspopup="dialog" onClick={() => detalj.oppna('1')}>
                Jämför
              </Button>
            )}
          </section>
        </>
      )}

      {j.vantar && (
        <Dialog etikett="Vilken ska bytas ut?" onStang={j.avbrytVantan} className="w-[min(100%-2rem,28rem)]">
          <div className="space-y-4 rounded-yta bg-card p-5">
            <h2 className="text-xl">Jämför två åt gången</h2>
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
