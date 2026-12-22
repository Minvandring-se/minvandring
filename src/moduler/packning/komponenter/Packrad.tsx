import { formateraVikt, listnamn, versionstext } from '@/moduler/utrustning'
import { somPackar, statusnyckel, visadRadvikt } from '@/moduler/packning/logik/packlista'
import { radtext } from '@/moduler/packning/logik/radandring'
import type { DeltagareRad, PackradRad, PackstatusRad } from '@/lib/typer'
import { hallIhop } from '@/lib/texter'
import { cn } from '@/lib/utils'

/**
 * En rad i packlistan i Planera: namnet och vikten, och under namnet bara det man inte redan vet, till exempel vem som
 * tar med saken när det inte är jag. Hela raden öppnar panelen där saken ändras (RadPanel). Bockarna finns i Packa.
 */
export function Packrad({
  rad,
  mittId,
  status,
  deltagare,
  namn,
  onOppna,
  className,
}: {
  rad: PackradRad
  mittId: string | null
  status: ReadonlyMap<string, PackstatusRad>
  deltagare: readonly DeltagareRad[]
  namn: ReadonlyMap<string, string>
  onOppna: () => void
  className?: string
}) {
  const packare = somPackar(rad, deltagare)
  const min = rad.alla && mittId ? status.get(statusnyckel(rad.id, mittId)) : undefined
  const vikt = visadRadvikt(rad, status, mittId)
  // Alla har var sin, och jag har inte valt min än.
  const valjDin = rad.alla && mittId !== null && vikt === null && !min?.namn
  const version = versionstext(rad)
  const under = radtext(rad, {
    mittId,
    namn,
    egenModell: min?.namn ? [listnamn({ namn: min.namn, produkter: min.produkter }), versionstext({ namn: min.namn, produkter: min.produkter })].filter(Boolean).join(', ') : null,
    packadeAv: packare.filter((id) => status.get(statusnyckel(rad.id, id))?.packad).length,
    packare: packare.length,
  })

  return (
    <li className={className}>
      <button
        type="button"
        onClick={onOppna}
        className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <span className="min-w-0">
          {/* Ord bryts aldrig mitt i, och bindestreck är hårda (U+2011), som i förrådet. */}
          <span className="line-clamp-2 [overflow-wrap:normal]">
            {rad.antal > 1 && `${rad.antal} × `}
            {hallIhop(listnamn(rad).replaceAll('-', '‑'))}
          </span>
          {version && <span className="block text-sm text-muted-foreground">{version}</span>}
          {under && <span className={cn('block text-sm break-words', rad.gemensam && !rad.bars_av ? 'font-medium text-accent-strong' : 'text-muted-foreground')}>{under}</span>}
        </span>
        {valjDin ? (
          <span className="shrink-0 text-sm font-medium text-primary underline underline-offset-4">Välj din</span>
        ) : (
          <span className={cn('shrink-0 text-sm tabular-nums', vikt === null && 'text-muted-foreground')}>{vikt === null ? 'Ingen vikt' : formateraVikt(vikt)}</span>
        )}
      </button>
    </li>
  )
}
