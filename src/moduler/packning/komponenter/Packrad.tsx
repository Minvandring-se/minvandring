import { formateraVikt, listnamn, versionstext } from '@/moduler/utrustning'
import { behoverInte, statusnyckel, vantarPaMig, visadRadvikt } from '@/moduler/packning/logik/packlista'
import { radknappId, radtext } from '@/moduler/packning/logik/radandring'
import type { PackradRad, PackstatusRad } from '@/lib/typer'
import { hallIhop } from '@/lib/texter'
import { cn } from '@/lib/utils'

/**
 * En rad i packlistan i Planera: namnet och vikten, och under namnet bara det man inte redan vet, till exempel vem som
 * tar med saken när det inte är jag. Det jag inte har valt min sak på än är dämpat, med en streckad Välj din. Samma Välj
 * din står på det gruppen behöver och ingen tar med än, när man får välja sin sak till raden. Hela raden öppnar panelen
 * där saken ändras (RadPanel). Bockarna finns i Packa.
 */
export function Packrad({
  rad,
  mittId,
  status,
  namn,
  bararMitt,
  kanFyllas,
  onOppna,
  className,
}: {
  rad: PackradRad
  mittId: string | null
  status: ReadonlyMap<string, PackstatusRad>
  namn: ReadonlyMap<string, string>
  /** Listan visar bara mitt, så "du" och "Din" behöver inte sägas. */
  bararMitt: boolean
  /** Ingen tar med saken än, och jag får välja min sak till raden. */
  kanFyllas: boolean
  onOppna: () => void
  className?: string
}) {
  const min = rad.alla && mittId ? status.get(statusnyckel(rad.id, mittId)) : undefined
  const vikt = visadRadvikt(rad, status, mittId)
  // Alla har var sin, och jag har inte valt min än.
  const behovsInte = mittId !== null && behoverInte(rad, status, mittId)
  const valjDin = vantarPaMig(rad, status, mittId)
  const version = versionstext(rad)
  const under = radtext(rad, {
    mittId,
    namn,
    egenModell: min?.namn ? [listnamn({ namn: min.namn, produkter: min.produkter }), versionstext({ namn: min.namn, produkter: min.produkter })].filter(Boolean).join(', ') : null,
    bararMitt,
  })

  return (
    <li className={className}>
      <button
        type="button"
        id={radknappId(rad.id)}
        onClick={onOppna}
        className="-mx-4 flex min-h-12 w-[calc(100%+2rem)] items-center justify-between gap-3 px-4 py-1.5 sm:-mx-6 sm:w-[calc(100%+3rem)] sm:px-6 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <span className="min-w-0">
          {/* Ord bryts aldrig mitt i, och bindestreck är hårda (U+2011), som i förrådet. */}
          <span className={cn('line-clamp-2 [overflow-wrap:normal]', (valjDin || behovsInte) && 'text-muted-foreground')}>
            {rad.antal > 1 && `${rad.antal} × `}
            {hallIhop(listnamn(rad).replaceAll('-', '‑'))}
          </span>
          {version && <span className="block text-sm text-muted-foreground">{version}</span>}
          {under && !(valjDin && bararMitt) && <span className={cn('block text-sm break-words', rad.gemensam && !rad.bars_av ? 'font-medium text-accent-strong' : 'text-muted-foreground')}>{under}</span>}
        </span>
        {valjDin || kanFyllas ? (
          <span className="inline-flex min-h-9 shrink-0 items-center rounded-full border border-dashed border-muted-foreground/70 px-3 text-sm font-medium text-primary">Välj din</span>
        ) : behovsInte ? (
          <span className="shrink-0 text-sm text-muted-foreground">Behövs inte</span>
        ) : (
          <span className={cn('shrink-0 text-sm tabular-nums', vikt === null && 'text-muted-foreground')}>{vikt === null ? 'Ingen vikt' : formateraVikt(vikt)}</span>
        )}
      </button>
    </li>
  )
}
