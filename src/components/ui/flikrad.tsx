import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { FlikAntal } from '@/components/ui/bricka'
import { Snart } from '@/components/ui/snart'
import { useAktivFlikSynlig } from '@/hooks/useAktivFlikSynlig'
import { cn } from '@/lib/utils'

export interface Flik {
  nyckel: string
  namn: string
  /** Adressen. En flik utan adress är en del som inte finns än: den visas med "Snart" och går inte att öppna. */
  till?: string
  /** En del som finns som sida men inte är byggd. Skärmläsare får "(kommer snart)". */
  kommerSnart?: boolean
  antal?: number
  /** En ikon före namnet, dekor. Bara i segmentraden. */
  ikon?: ReactNode
  /** Något i fliken behöver göras: en liten prick i rost efter namnet. Skärmläsare får "(något att göra)". */
  prick?: boolean
}

/**
 * Flikar som byter del av en sida: turens delar, Matplaneringens delar och förrådets delar. Text med en rostfärgad
 * linje under den aktiva fliken, på en tunn linje över hela raden. I mobil går raden att svepa och skrollas fram till
 * den aktiva fliken. Turens delar är en segmentrad (segment): flikarna med ikon på en tonad bana och den aktiva fylld i
 * primary, som Segmentval. Flikarna överst på en sida (topp) sitter i mobil ihop med sidhuvudet, i full bredd och så
 * tätt att fem flikar får plats i 360 px.
 */
export function Flikrad({
  etikett,
  flikar,
  aktiv,
  lank,
  radbryt = false,
  segment = false,
  topp = false,
  className,
}: {
  etikett: string
  flikar: readonly Flik[]
  aktiv: string | null
  /** Det som följer med varje länk, till exempel replace och state. */
  lank?: Pick<LinkProps, 'replace' | 'state'>
  /** Raden sveps inte i mobil. Flikarna står tätare, och bryts på två rader om de ändå inte ryms, så att alla syns (turens delar). */
  radbryt?: boolean
  /** Segmentraden för turens delar. Går att svepa i mobil. */
  segment?: boolean
  /** Raden står överst på sidan, direkt under sidhuvudet i mobil. */
  topp?: boolean
  className?: string
}) {
  const rad = useAktivFlikSynlig<HTMLElement>(aktiv)
  const [lista, markor] = useMarkor(segment ? aktiv : null)
  if (segment)
    return (
      <nav ref={rad} aria-label={etikett} className={cn('relative min-w-0 overflow-x-auto [scrollbar-width:none]', className)}>
        <ul ref={lista} className="relative isolate flex w-max gap-0.5 rounded-md bg-muted p-1">
          {/* Den fyllda markeringen glider till fliken man väljer. */}
          {markor && (
            <li
              aria-hidden
              className="absolute inset-y-1 left-0 -z-10 rounded-[0.625rem] bg-primary shadow-soft transition-[translate,width] duration-300 ease-out motion-reduce:transition-none"
              style={{ translate: `${markor.x}px`, width: markor.bredd }}
            />
          )}
          {flikar.map((f) => (
            <li key={f.nyckel} className="shrink-0">
              <Link
                to={f.till ?? '#'}
                {...lank}
                aria-current={aktiv === f.nyckel ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center gap-2 rounded-[0.625rem] px-2.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                  aktiv === f.nyckel ? cn('font-semibold text-primary-foreground', !markor && 'bg-primary shadow-soft') : 'text-muted-foreground hover:bg-card hover:text-foreground',
                )}
              >
                {f.ikon}
                {f.namn}
                {f.prick && <Prick />}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    )
  return (
    // relative: de dolda texterna för skärmläsare är absolut placerade och ska klippas av raden, inte göra sidan bredare.
    <nav
      ref={rad}
      aria-label={etikett}
      data-toppflikar={topp || undefined}
      className={cn(
        'relative',
        topp && 'max-sm:border-b max-sm:border-border max-sm:bg-card',
        className,
        !radbryt && '-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-6 sm:px-6 md:mx-0 md:overflow-visible md:px-0',
        topp && 'max-sm:px-2',
      )}
    >
      {/* Linjen ligger på listan och fliken lägger sin linje över den, så att inget sticker ut under raden som skrollar. */}
      <ul className={cn('flex gap-2 border-b border-border md:gap-x-3', radbryt ? 'flex-wrap max-sm:gap-0' : 'w-max min-w-full md:w-auto md:flex-wrap', topp && 'max-sm:border-b-0', topp && flikar.length > 3 && 'max-sm:gap-0')}>
        {flikar.map((f) => (
          <li key={f.nyckel} className={cn('-mb-px shrink-0', topp && 'max-sm:mb-0', topp && flikar.length > 3 && 'max-sm:grow')}>
            {f.till ? (
              <Link
                to={f.till}
                {...lank}
                aria-current={aktiv === f.nyckel ? 'page' : undefined}
                className={cn(
                  bas,
                  radbryt && 'max-sm:px-1.5 max-sm:text-sm',
                  // Mindre text under 375 px, så att alla får plats också där.
                  topp && cn('max-sm:text-sm max-[23.4rem]:text-[0.8125rem]', flikar.length > 3 ? 'max-sm:px-1' : 'max-sm:px-2'),
                  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                  aktiv === f.nyckel ? 'border-accent font-semibold text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                <Innehall flik={f} />
                {f.kommerSnart && <span className="sr-only"> (kommer snart)</span>}
              </Link>
            ) : (
              // En del som inte finns än. Ingen länk, eftersom den inte går att öppna.
              <span className={cn(bas, 'border-transparent text-muted-foreground')}>
                <Innehall flik={f} />
                <Snart />
              </span>
            )}
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** Var den aktiva fliken ligger i listan. null tills den är mätt, och då är fliken själv fylld. */
function useMarkor(aktiv: string | null) {
  const lista = useRef<HTMLUListElement>(null)
  const [markor, setMarkor] = useState<{ x: number; bredd: number } | null>(null)
  useLayoutEffect(() => {
    const ul = lista.current
    if (!ul) return
    const mat = () => {
      const flik = ul.querySelector<HTMLElement>('[aria-current]')
      setMarkor(flik && flik.offsetWidth > 0 ? { x: flik.offsetLeft, bredd: flik.offsetWidth } : null)
    }
    mat()
    // Bredden ändras när typsnittet har laddats och när en prick kommer till.
    const vakt = new ResizeObserver(mat)
    vakt.observe(ul)
    return () => vakt.disconnect()
  }, [aktiv])
  return [lista, markor] as const
}

const bas =
  'flex min-h-12 min-w-11 items-center justify-center gap-2 border-b-2 px-2 text-[0.9375rem] whitespace-nowrap transition-colors'

/** Något i fliken behöver göras. */
function Prick({ className = '-ml-0.5 size-2 shrink-0' }: { className?: string }) {
  return (
    <>
      <span aria-hidden className={cn('rounded-full bg-accent', className)} />
      <span className="sr-only"> (något att göra)</span>
    </>
  )
}

function Innehall({ flik }: { flik: Flik }): ReactNode {
  return (
    <>
      <span className="relative">
        {flik.namn}
        {/* Pricken ligger utanför texten, så att den inte tar någon bredd i mobil. */}
        {flik.prick && <Prick className="absolute top-0.5 -right-2 size-1.5" />}
      </span>
      {flik.antal !== undefined && <FlikAntal antal={flik.antal} />}
    </>
  )
}
