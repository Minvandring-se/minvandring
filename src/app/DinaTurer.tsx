import { Plus } from 'lucide-react'
import { Link } from 'react-router'
import { Skelett } from '@/components/app/Laddar'
import { useNyTur, delaUppTurer, kortNedrakning, lokaltDatum, type TurIListan } from '@/moduler/turer'
import { cn } from '@/lib/utils'

/**
 * Från vilken fönsterhöjd varje tur i listan visas, så att menyn ryms utan att rullas. Nästa tur kommer först, och
 * resten finns på Mina turer. Höjderna räknar med att en grupp i menyn är öppen.
 */
const FRAN_HOJD = [
  '',
  'hidden [@media(min-height:820px)]:block',
  'hidden [@media(min-height:880px)]:block',
  'hidden [@media(min-height:970px)]:block',
  'hidden [@media(min-height:1040px)]:block',
]

/**
 * Sidomenyns lista över kommande turer, med dagar kvar. Nästa tur har en rostfärgad prick, de andra en grön.
 * Turen man har öppen är markerad. Sist en länk för att skapa en ny tur. I låga fönster visas färre turer, och i de
 * lägsta ingen lista alls.
 */
export function DinaTurer({ turer, oppenTurId }: { turer: TurIListan[] | null; oppenTurId: string | null }) {
  const nyTur = useNyTur().lank()
  const idag = lokaltDatum()
  const { nasta, kommande } = delaUppTurer(turer ?? [], idag)
  const lista = [nasta, ...kommande].filter((t): t is TurIListan => t !== null).slice(0, FRAN_HOJD.length)
  const radKlass =
    'flex min-h-11 items-center gap-2.5 rounded-md px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

  return (
    <nav aria-labelledby="dina-turer-rubrik" className="hidden space-y-1 [@media(min-height:670px)]:block">
      <h2 id="dina-turer-rubrik" className="px-3 pt-4 pb-1 font-sans text-xs font-semibold text-muted-foreground 3xl:text-[0.8125rem]">
        Dina turer
      </h2>
      {turer === null ? (
        <div className="space-y-2 px-3 py-1" aria-hidden>
          <Skelett className="h-4 w-36" />
          <Skelett className="h-4 w-28" />
        </div>
      ) : (
        <ul className="space-y-1">
          {lista.map((tur, i) => {
            const oppen = tur.id === oppenTurId
            return (
              <li key={tur.id} className={FRAN_HOJD[i]}>
                {/* Namnet på en rad (högst två) och nedräkningen under, så att namnet inte klipps. */}
                <Link
                  to={`/tur/${tur.id}`}
                  title={tur.namn}
                  aria-current={oppen ? 'page' : undefined}
                  className={cn(
                    'flex min-h-12 gap-2.5 rounded-md border px-3 py-1.5 text-sm transition-colors 3xl:text-[0.9375rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                    oppen ? 'border-border bg-background' : 'border-transparent text-foreground hover:bg-muted',
                  )}
                >
                  <span aria-hidden className={cn('mt-1.5 size-2 shrink-0 rounded-full', tur === nasta ? 'bg-accent' : 'bg-illustration/60')} />
                  <span className="min-w-0 flex-1">
                    {tur === nasta && <span className="sr-only">Nästa tur: </span>}
                    <span className={cn('line-clamp-1 break-words [@media(min-height:760px)]:line-clamp-2', (oppen || tur === nasta) && 'font-semibold')}>{tur.namn}</span>
                    <span className="block text-xs text-muted-foreground">{kortNedrakning(tur, idag)}</span>
                  </span>
                </Link>
              </li>
            )
          })}
          <li className="hidden [@media(min-height:760px)]:block">
            <Link to={nyTur.to} state={nyTur.state} className={cn(radKlass, 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
              <Plus className="size-4 shrink-0" aria-hidden />
              Ny tur
            </Link>
          </li>
        </ul>
      )}
    </nav>
  )
}
