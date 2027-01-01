import { ArrowRight, Check } from 'lucide-react'
import { Link } from 'react-router'
import { Laddfel } from '@/components/app/Laddfel'
import { knappStil, textlankStil } from '@/components/ui/knappStil'
import { useSyns } from '@/hooks/useSyns'
import { arKlar, dagtext, inkopsadress, kortDatum, MALTIDER, maltidsAdress, type Matstatus, type Oversiktsdag } from '@/moduler/mat'
import { TAL } from '@/moduler/turer/komponenter/etappstil'
import { Hamtar, type Lage } from '@/moduler/turer/komponenter/OversiktSiffror'
import { turdelAdress } from '@/moduler/turer/logik/turdelar'
import { dagensDatum } from '@/lib/datum'
import { cn } from '@/lib/utils'

const etikett = (maltid: string) => MALTIDER.find((x) => x.nyckel === maltid)!.etikett

/** Så många dagar får hela orden Frukost, Lunch och Middag plats på en rad på datorn. */
const FA_DAGAR = 8

/**
 * Maten i korthet under kartan i översikten, i samma form som Turen i korthet men på en ljusblå yta: hur många måltider
 * som är planerade, nästa att planera och en ruta per dag, fylld för det som är klart. Vad det blir står på fliken Mat.
 */
export function MatIKorthet({ turId, avresa, kanAndra, lage }: { turId: string; avresa: string | null; kanAndra: boolean; lage: Lage<{ dagar: readonly Oversiktsdag[]; status: Matstatus }> }) {
  return (
    <section aria-labelledby="maten" className="rounded-yta bg-primary-soft p-5 sm:p-6">
      <h2 id="maten" className="text-2xl">
        Maten
      </h2>
      {lage.lage === 'laddar' && <Hamtar text="Hämtar matplanen" />}
      {lage.lage === 'fel' && <Laddfel vad="matplanen" onForsokIgen={lage.laddaOm} />}
      {lage.lage === 'klar' &&
        (lage.data.dagar.length === 0 ? (
          <p className="mt-2">Ange antalet vandringsdagar, så kan ni planera maten dag för dag.</p>
        ) : (
          <Innehall turId={turId} avresa={avresa} kanAndra={kanAndra} {...lage.data} />
        ))}
    </section>
  )
}

function Innehall({ turId, avresa, kanAndra, dagar, status }: { turId: string; avresa: string | null; kanAndra: boolean; dagar: readonly Oversiktsdag[]; status: Matstatus }) {
  const [rutor, syns] = useSyns<HTMLOListElement>()
  const nasta = kanAndra ? status.forsta : null
  return (
    <div className="mt-3 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,5fr)] lg:gap-10">
      <div className="flex flex-col gap-4">
        <p>
          <span className={cn(TAL, 'block text-4xl')}>
            {status.planerade} av {status.totalt}
          </span>
          <span className="text-muted-foreground">{status.saknas === 0 ? 'måltider, allt är planerat' : 'måltider planerade'}</span>
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 lg:mt-auto">
          <Link to={nasta ? maltidsAdress(turId, nasta.dag.dag, nasta.maltid) : turdelAdress(turId, 'mat')} className={knappStil({ variant: 'outline' })}>
            {nasta ? `Planera ${etikett(nasta.maltid).toLowerCase()} dag ${nasta.dag.dag}` : 'Visa matplanen'}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
          {status.planerade > 0 && (
            <Link to={inkopsadress(turId)} className={cn(textlankStil, 'text-sm')}>
              Inköpslista
            </Link>
          )}
        </div>
      </div>
      <div className="min-w-0 space-y-3">
        <ol ref={rutor} className="grid grid-cols-[repeat(auto-fit,minmax(3.25rem,1fr))] gap-x-2 gap-y-4" style={{ maxWidth: `${dagar.length * 9}rem` }}>
          {dagar.map((d, i) => (
            <Dag key={d.dag.dag} nr={i} syns={syns} turId={turId} avresa={avresa} dag={d} />
          ))}
        </ol>
        <p aria-hidden className={cn('text-sm text-muted-foreground', dagar.length <= FA_DAGAR && 'lg:hidden')}>
          F frukost, L lunch, M middag
        </p>
      </div>
    </div>
  )
}

/** nr är dagens plats i raden. Det som är klart fylls dag för dag första gången maten syns. */
function Dag({ turId, avresa, dag, nr, syns }: { nr: number; syns: boolean; turId: string; avresa: string | null; dag: Oversiktsdag }) {
  const datum = dag.dag.reserv ? null : dagensDatum(avresa, dag.dag.dag)
  const text = dagtext(dag, etikett)
  // Trycket öppnar det som saknas först, annars dagens frukost.
  const maltid = (dag.maltider.find((m) => !arKlar(m)) ?? dag.maltider[0]).maltid
  return (
    <li>
      <Link
        to={maltidsAdress(turId, dag.dag.dag, maltid)}
        aria-label={text}
        title={text}
        className="group @container block rounded-ruta focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      >
        <span className="block text-sm font-semibold whitespace-nowrap group-hover:underline">{dag.dag.reserv ? 'Reserv' : dag.dag.namn}</span>
        {datum && <span className="block text-xs text-muted-foreground first-letter:uppercase">{kortDatum(datum, false)}</span>}
        <span className="mt-1.5 grid gap-1">
          {dag.maltider.map((m, i) => {
            const klar = arKlar(m)
            const namn = etikett(m.maltid)
            return (
              <span
                key={m.maltid}
                style={{ transitionDelay: klar ? `${Math.min(nr, 9) * 60 + i * 40}ms` : undefined }}
                className={cn('flex h-7 items-center justify-center gap-1 rounded-md text-xs font-medium transition-colors duration-300 motion-reduce:transition-none sm:h-8', klar && syns ? 'bg-primary text-primary-foreground' : 'bg-card text-muted-foreground')}
              >
                {klar && <Check className="hidden size-3.5 @[4.75rem]:block" aria-hidden />}
                <span className="@[4rem]:hidden">{namn[0]}</span>
                <span className="hidden @[4rem]:inline">{namn}</span>
              </span>
            )
          })}
        </span>
      </Link>
    </li>
  )
}
