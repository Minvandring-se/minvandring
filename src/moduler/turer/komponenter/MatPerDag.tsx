import { ChevronRight, Plus } from 'lucide-react'
import { Link } from 'react-router'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { Framsteg } from '@/components/ui/framsteg'
import { knappStil, textlankStil } from '@/components/ui/knappStil'
import { Sektion } from '@/components/ui/sektion'
import { dagspann, formateraKcal, inkopsadress, kortDatum, MALTIDER, maltidsAdress, type Matstatus, type Oversiktsmaltid, type Oversiktsrad } from '@/moduler/mat'
import { Hamtar, type Lage } from '@/moduler/turer/komponenter/OversiktSiffror'
import { turdelAdress } from '@/moduler/turer/logik/turdelar'
import { dagensDatum } from '@/lib/datum'
import { cn } from '@/lib/utils'

const KOLUMNER = 'sm:grid-cols-[5.5rem_repeat(3,minmax(0,1fr))_6.75rem]'
const fokus = 'transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const etikett = (m: Oversiktsmaltid) => MALTIDER.find((x) => x.nyckel === m.maltid)!.etikett

/**
 * Maten dag för dag: vad det blir till frukost, lunch och middag och energin per person. Ett tryck på en måltid öppnar
 * den på fliken Mat. Det som saknas i en påbörjad dag står i rost, och dagar utan någon mat är en enda rad.
 */
export function MatPerDag({ turId, avresa, lage }: { turId: string; avresa: string | null; lage: Lage<{ rader: readonly Oversiktsrad[]; status: Matstatus }> }) {
  return (
    <Sektion
      rubrik="Mat per dag"
      atgard={
        <Link to={turdelAdress(turId, 'mat')} className={cn(textlankStil, 'text-sm')}>
          Matplanen
        </Link>
      }
    >
      {lage.lage === 'laddar' && <Hamtar text="Hämtar matplanen" />}
      {lage.lage === 'fel' && <Laddfel vad="matplanen" onForsokIgen={lage.laddaOm} />}
      {lage.lage === 'klar' &&
        (lage.data.rader.length === 0 ? (
          <TomtLage kompakt text="Ange antalet vandringsdagar, så kan ni planera maten dag för dag." />
        ) : (
          <Innehall turId={turId} avresa={avresa} {...lage.data} />
        ))}
    </Sektion>
  )
}

function Innehall({ turId, avresa, rader, status }: { turId: string; avresa: string | null; rader: readonly Oversiktsrad[]; status: Matstatus }) {
  const medMat = rader.some((r) => r.typ === 'dag')
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <p className="text-sm text-muted-foreground">
          <span className="font-semibold text-foreground tabular-nums">
            {status.planerade} av {status.totalt}
          </span>{' '}
          måltider planerade
        </p>
        <Framsteg varde={status.totalt > 0 ? status.planerade / status.totalt : 0} etikett="Planerade måltider" />
      </div>
      <div className="space-y-3 sm:space-y-2">
        {medMat && (
          <div aria-hidden className={cn('hidden gap-2 text-sm text-muted-foreground sm:grid', KOLUMNER)}>
            <span />
            <span className="px-3">Frukost</span>
            <span className="px-3">Lunch</span>
            <span className="px-3">Middag</span>
            <span className="text-right">Per person</span>
          </div>
        )}
        {rader.map((r) => (r.typ === 'dag' ? <Dag key={r.dag.dag} turId={turId} avresa={avresa} rad={r} /> : <Tomma key={r.dagar[0].dag} turId={turId} dagar={r.dagar} />))}
      </div>
      {medMat && (
        <Link to={inkopsadress(turId)} className={knappStil({ variant: 'outline' })}>
          Inköpslista
        </Link>
      )}
    </div>
  )
}

function Dag({ turId, avresa, rad }: { turId: string; avresa: string | null; rad: Extract<Oversiktsrad, { typ: 'dag' }> }) {
  const datum = rad.dag.reserv ? null : dagensDatum(avresa, rad.dag.dag)
  const kcal = rad.kcal > 0 ? `${rad.minst ? 'minst ' : ''}${formateraKcal(rad.kcal)}` : null
  return (
    <div className={cn('grid grid-cols-3 gap-2', KOLUMNER)}>
      <div className="col-span-3 flex items-baseline justify-between gap-2 sm:col-span-1 sm:flex-col sm:justify-center sm:gap-0">
        <p>
          <span className="font-semibold">{rad.dag.reserv ? rad.dag.namn.replace('Reservdag', 'Reserv') : rad.dag.namn}</span>
          {datum && <span className="text-sm text-muted-foreground max-sm:ml-2 sm:block sm:text-xs sm:first-letter:uppercase">{kortDatum(datum)}</span>}
        </p>
        {kcal && <p className="text-sm text-muted-foreground tabular-nums sm:hidden">{kcal} per person</p>}
      </div>
      {rad.maltider.map((m) => (
        <Maltid key={m.maltid} turId={turId} rad={rad} m={m} />
      ))}
      <p className="hidden self-center text-right text-sm tabular-nums sm:block">{kcal ?? <span className="sr-only">Ingen energi</span>}</p>
    </div>
  )
}

function Maltid({ turId, rad, m }: { turId: string; rad: Extract<Oversiktsrad, { typ: 'dag' }>; m: Oversiktsmaltid }) {
  const tom = m.text === null
  return (
    <Link
      to={maltidsAdress(turId, rad.dag.dag, m.maltid)}
      className={cn(
        'flex min-h-12 min-w-0 flex-col justify-center rounded-md px-2 py-1.5 text-xs sm:px-3 sm:text-sm',
        fokus,
        !tom ? 'bg-primary-soft hover:bg-muted' : cn('border border-dashed hover:bg-muted', rad.dag.reserv ? 'border-border' : 'border-accent'),
      )}
    >
      <span className="text-muted-foreground sm:sr-only">{etikett(m)}</span>
      {tom ? (
        <span className={cn('flex items-center gap-1', rad.dag.reserv ? 'text-muted-foreground' : 'font-medium text-accent-strong')}>
          <Plus className="size-3.5 shrink-0" aria-hidden />
          Saknas
        </span>
      ) : (
        <span title={m.text!} className={cn('line-clamp-2 leading-snug hyphens-auto', m.annanstans ? 'text-muted-foreground' : 'font-medium')}>
          {m.text}
        </span>
      )}
      {m.saknar > 0 && <span className="font-medium text-accent-strong">{m.saknar} saknar mat</span>}
      <span className="sr-only">, {rad.dag.namn.toLowerCase()}</span>
    </Link>
  )
}

function Tomma({ turId, dagar }: { turId: string; dagar: Extract<Oversiktsrad, { typ: 'tomma' }>['dagar'] }) {
  return (
    <Link to={maltidsAdress(turId, dagar[0].dag, 'frukost')} className={cn('flex min-h-13 items-center gap-3 rounded-md border border-dashed border-border px-3 py-2 hover:bg-muted', fokus)}>
      <Plus className="size-4 shrink-0 text-hjortron-ikon" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{dagspann(dagar)}</span>
        <span className="block text-sm text-muted-foreground">Ingen mat planerad</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  )
}
