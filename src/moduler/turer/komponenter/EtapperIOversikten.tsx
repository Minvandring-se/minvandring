import { lazy, Suspense, useMemo } from 'react'
import { Link } from 'react-router'
import { Skelett } from '@/components/app/Laddar'
import { TomtLage } from '@/components/app/TomtLage'
import { Laddfel } from '@/components/app/Laddfel'
import { knappStil } from '@/components/ui/knappStil'
import { Sektion } from '@/components/ui/sektion'
import type { useEtapper } from '@/moduler/turer/hookar/useEtapper'
import { dagensDatum } from '@/lib/datum'
import { arPlanerad, bokningslage, BOKNINGSTEXT, etappdagar, etapprubrik, etappsumma, kmFran, kmText, nattText } from '@/moduler/turer/logik/etapper'
import { useLedlinjer } from '@/moduler/turer/hookar/useLedplan'
import { allaDagslinjer, dagslinjer } from '@/moduler/turer/logik/karta'
import { turdelAdress } from '@/moduler/turer/logik/turdelar'
import type { Tur } from '@/lib/typer'
import { cn } from '@/lib/utils'

// Leaflet laddas bara när turen har en ritad dag.
const OversiktKarta = lazy(() => import('@/moduler/turer/komponenter/OversiktKarta').then((m) => ({ default: m.OversiktKarta })))

const LANK = 'inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring transition-colors hover:text-primary-hover'

/**
 * Dagsetapperna i översikten: de planerade dagarna i korthet och länken till fliken Etapper. Översikten hämtar
 * etapperna en gång (useEtapper) och delar dem med Nästa steg, eftersom kanalen i Realtime bara får finnas en gång.
 */
export function EtapperIOversikten({ tur, kanAndra, etapper, className }: { tur: Tur; kanAndra: boolean; etapper: ReturnType<typeof useEtapper>; className?: string }) {
  const { lage, laddaOm } = etapper
  const adress = turdelAdress(tur.id, 'etapper')
  const rader = lage.lage === 'klar' ? lage.etapper : null
  const dagar = useMemo(() => (rader ? etappdagar(tur.dagar, rader).filter((d) => !d.efterTuren) : []), [tur.dagar, rader])
  const planerade = dagar.filter((d) => arPlanerad(d.etapp))
  const summa = etappsumma(dagar)
  const linjer = allaDagslinjer(dagslinjer(dagar), useLedlinjer(dagar))

  return (
    <Sektion
      rubrik="Etapper"
      atgard={
        planerade.length > 0 && (
          <Link to={adress} className={LANK}>
            Alla etapper
          </Link>
        )
      }
      className={className}
    >
      {lage.lage === 'fel' ? (
        <Laddfel vad="etapperna" onForsokIgen={laddaOm} />
      ) : lage.lage === 'laddar' ? null : planerade.length === 0 ? (
        <TomtLage
          kompakt
          text={tur.dagar ? 'Inga etapper än. Skriv var ni går varje dag, hur långt och var ni sover.' : 'Ange antalet vandringsdagar först, så kan ni planera etapperna dag för dag.'}
          knapp={
            kanAndra &&
            tur.dagar && (
              <Link to={adress} className={knappStil({ variant: 'outline' })}>
                Planera etapperna
              </Link>
            )
          }
        />
      ) : (
        <>
          {linjer.length > 0 && (
            <div className="mb-3">
              <Suspense fallback={<Skelett className="h-56 rounded-ruta sm:h-64" />}>
                <OversiktKarta linjer={linjer} />
              </Suspense>
            </div>
          )}
          {summa.km > 0 && <p className="text-sm text-muted-foreground">{kmText(summa.km)} på {summa.planerade} av {dagar.length} dagar.</p>}
          <ol>
            {dagar.map((d, i) => {
              const km = kmFran(d.etapp?.km)
              const natt = nattText(d.etapp)
              const bokning = bokningslage(d.etapp)
              const datum = dagensDatum(tur.avresa, d.dag)
              return (
                <li key={d.dag} className="grid grid-cols-[2.75rem_minmax(0,1fr)_auto] gap-3 py-2.5">
                  <div className="flex flex-col items-center">
                    <span
                      className={cn(
                        'flex size-8 items-center justify-center rounded-full text-sm font-semibold',
                        i === 0 ? 'bg-primary text-primary-foreground' : 'bg-primary-soft text-primary',
                      )}
                    >
                      {d.dag}
                    </span>
                    {i < dagar.length - 1 && <span className="mt-1.5 min-h-7 w-0.5 flex-1 bg-border" />}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold break-words">{etapprubrik(d.etapp) ?? (arPlanerad(d.etapp) ? 'Utan plats' : 'Inte planerad')}</p>
                    <p className="mt-0.5 text-sm break-words text-muted-foreground">
                      {[datum, natt].filter(Boolean).join('. ')}
                      {bokning && <span className={cn(bokning === 'inte-bokad' && 'font-semibold text-accent-strong')}>. {BOKNINGSTEXT[bokning]}</span>}
                    </p>
                  </div>
                  {km !== null ? <span className="shrink-0 text-sm font-semibold whitespace-nowrap tabular-nums">{kmText(km)}</span> : <span />}
                </li>
              )
            })}
          </ol>
        </>
      )}
    </Sektion>
  )
}
