import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { Ikon, type IkonNamn } from '@/components/ikoner/Ikon'
import { Bricka } from '@/components/ui/bricka'
import { cn } from '@/lib/utils'

/**
 * Ett kort för en packlista: ikonen i en rund bricka, namnet, en kort text och fakta (antal saker, vikt) längst ner.
 * Alla kort är lika höga: texten är högst två rader och fakta står längst ner. Egna listor får en grön bricka, MinVandrings färdiga listor en hjortronbricka.
 */
export function Listkort({ till, ikon, namn, text, fakta, fran = false }: { till: string; ikon: IkonNamn; namn: string; text?: string | null; fakta: string[]; fran?: boolean }) {
  return (
    <li className="h-full">
      <Link
        to={till}
        className="group flex h-full min-h-[9.5rem] flex-col gap-3 rounded-lg border border-border bg-card p-4 shadow-soft transition-colors hover:border-primary/40 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="flex items-start gap-3">
          <span
            aria-hidden
            className={cn('flex size-12 shrink-0 items-center justify-center rounded-full', fran ? 'bg-hjortron-soft text-hjortron-strong' : 'bg-primary-soft text-primary')}
          >
            <Ikon namn={ikon} storlek={28} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-heading text-xl font-semibold break-words">{namn}</span>
            {text && <span className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{text}</span>}
          </span>
          <ChevronRight className="mt-1 size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
        {fakta.length > 0 && (
          <span className="mt-auto flex flex-wrap gap-1.5 pl-15">
            {fakta.map((f) => (
              <Bricka key={f}>{f}</Bricka>
            ))}
          </span>
        )}
      </Link>
    </li>
  )
}
