import { Check, ChevronRight } from 'lucide-react'
import { useId } from 'react'
import { Link } from 'react-router'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Hojdkurvor } from '@/components/ui/sokruta'
import { cn } from '@/lib/utils'
import type { Steg } from '@/moduler/turer/logik/nastaSteg'

/**
 * Turens riktiga nästa steg, först på översikten (nastaSteg): ett mörkgrönt band, sidans enda, med höjdkurvorna och
 * stora rader. Varje steg är en länk dit man gör det. Välj datum öppnar rutan med datumen där man står, så att
 * bakåtknappen stänger den. null medan packlistan, matplanen, etapperna och uppgifterna hämtas. När inget är kvar
 * krymper bandet till en smal rad med en grön bock.
 */
export function NastaSteg({ steg, className }: { steg: readonly Steg[] | null; className?: string }) {
  const id = useId()
  if (steg?.length === 0)
    return (
      <section aria-labelledby={id} className={cn('flex min-h-11 items-center gap-3 rounded-ruta border border-border bg-card px-4 py-2.5', className)}>
        <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
          <Check className="size-4" strokeWidth={2.5} />
        </span>
        <h2 id={id} className="font-sans text-base font-medium">
          <span className="sr-only">Nästa steg: </span>Allt klart just nu
        </h2>
      </section>
    )
  return (
    <section aria-labelledby={id} className={cn('@container relative overflow-hidden rounded-yta bg-yta-stark text-yta-stark-foreground', className)}>
      <Hojdkurvor variant="band" />
      <div className="relative space-y-4 px-5 py-6 sm:px-8 sm:py-7">
        <div className="space-y-1">
          <h2 id={id} className="text-2xl text-yta-stark-foreground lg:text-[2rem]">
            Nästa steg
          </h2>
          <p className="text-yta-stark-muted">Det här är det viktigaste att göra i turen just nu.</p>
        </div>
        {steg === null ? (
          <Laddar text="Hämtar turens nästa steg" className="space-y-2">
            <Skelett className="h-16 rounded-ruta bg-yta-stark-linje/40" />
            <Skelett className="h-16 rounded-ruta bg-yta-stark-linje/40" />
          </Laddar>
        ) : (
          <ol className="grid gap-2 @3xl:grid-cols-2">
            {steg.map((s, i) => (
              <li key={s.nyckel}>
                <Link
                  to={s.till}
                  state={s.nyckel === 'datum' ? { panel: true, djup: 1 } : undefined}
                  className="group flex min-h-16 items-center gap-4 rounded-ruta bg-yta-stark-linje/35 px-4 py-3 transition-colors hover:bg-yta-stark-linje/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yta-stark-foreground"
                >
                  <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-hjortron text-sm font-semibold text-hjortron tabular-nums">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg leading-snug font-semibold break-words group-hover:underline">{s.text}</span>
                    {s.under && <span className="block text-sm break-words text-yta-stark-muted">{s.under}</span>}
                  </span>
                  <ChevronRight className="size-6 shrink-0 text-hjortron" aria-hidden />
                </Link>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}
