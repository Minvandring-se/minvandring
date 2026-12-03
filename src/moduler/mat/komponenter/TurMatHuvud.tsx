import { ArrowLeftRight } from 'lucide-react'
import { Link } from 'react-router'
import { Namnbrickor } from '@/components/app/Namnbricka'
import { Skelett } from '@/components/app/Laddar'
import { knappStil } from '@/components/ui/knappStil'
import { useApp } from '@/hooks/useApp'
import { arstidFor, arstidsbild } from '@/lib/arstid'
import { arProfilbildHamtad, useProfilbilder } from '@/moduler/konto'
import type { Matstatus } from '@/moduler/mat/logik/mat'
import { datumIntervall } from '@/moduler/turer'
import type { DeltagareRad, Tur } from '@/lib/typer'
import { cn } from '@/lib/utils'

/**
 * Turens kompakta huvud på fliken Mat: den mörkgröna ytan med Byt tur, turens namn, datum, vandringsdagar och
 * personerna, och hur många måltider som är planerade med en tunn förloppslist i hjortron. Årstidsbilden ligger till
 * höger på dator och som en smal remsa överst i mobil, så att texten aldrig ligger på den. Ersätter det stora huvudet på den här fliken,
 * så att maten syns direkt i mobil.
 */
export function TurMatHuvud({ tur, deltagare, status }: { tur: Tur; deltagare: readonly DeltagareRad[]; status: Matstatus | null }) {
  const { bildUppdaterad } = useApp()
  const bilder = useProfilbilder(
    deltagare.map((d) => d.user_id),
    bildUppdaterad,
  )
  const personer = deltagare
    .filter((d) => d.typ === 'person')
    .map((d) => ({ namn: d.namn, bild: d.user_id ? bilder[d.user_id] : null, laddar: !!d.user_id && !arProfilbildHamtad(d.user_id) }))
  return (
    <section aria-labelledby="tur-namn" className="relative overflow-hidden rounded-yta bg-yta-stark text-yta-stark-foreground">
      <div aria-hidden className="relative h-20 lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-2/5">
        <img {...arstidsbild(arstidFor(tur.avresa))} sizes="(min-width: 1024px) 40vw, 100vw" alt="" className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-yta-stark to-transparent lg:bg-gradient-to-r lg:to-60%" />
      </div>
      <div className="relative flex flex-col gap-5 p-5 pt-3 sm:px-7 lg:max-w-[60%] lg:p-7">
        <div className="flex min-w-0 flex-col gap-3">
          <Link to="/matplanering" className={cn(knappStil({ variant: 'kant-stark' }), 'self-start px-3.5')}>
            <ArrowLeftRight className="size-4" aria-hidden />
            Byt tur
          </Link>
          {/* Långa ord avstavas på svenska (lang="sv") i stället för att brytas mitt i. */}
          <h1 id="tur-namn" className="text-[2rem] leading-tight break-words hyphens-auto lg:text-4xl">
            {tur.namn}
          </h1>
          <ul className="flex flex-col gap-y-1 text-[0.9375rem] text-yta-stark-muted min-[23.75rem]:flex-row lg:text-base">
            <li className="min-[23.75rem]:pr-4">{datumIntervall(tur.avresa, tur.hemkomst)}</li>
            {tur.dagar !== null && (
              <li className="min-[23.75rem]:border-l min-[23.75rem]:border-yta-stark-linje min-[23.75rem]:pl-4">
                {tur.dagar} {tur.dagar === 1 ? 'vandringsdag' : 'vandringsdagar'}
              </li>
            )}
          </ul>
        </div>
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:gap-8">
          {personer.length > 0 && (
            // I mobil räcker turens översikt, så att matsedeln kommer högre upp.
            <div className="hidden shrink-0 lg:block">
              <Namnbrickor personer={personer} />
            </div>
          )}
          {status === null ? (
            <Skelett className="h-14 w-full bg-yta-stark-linje lg:w-80" />
          ) : (
            status.totalt > 0 && <Planerade planerade={status.planerade} totalt={status.totalt} />
          )}
        </div>
      </div>
    </section>
  )
}

function Planerade({ planerade, totalt }: { planerade: number; totalt: number }) {
  const andel = Math.round((planerade / totalt) * 100)
  const text = `${planerade} av ${totalt} måltider planerade`
  return (
    <div className="flex w-full min-w-0 flex-col gap-2.5 lg:max-w-80">
      <p className="flex items-baseline justify-between gap-4">
        <span className="text-sm text-yta-stark-muted lg:text-[0.9375rem]">Måltider planerade</span>
        <span className="font-heading text-2xl font-semibold whitespace-nowrap text-hjortron tabular-nums lg:text-[1.75rem]" aria-hidden>
          {planerade} av {totalt}
        </span>
        <span className="sr-only">{text}</span>
      </p>
      <div role="progressbar" aria-label="Måltider planerade" aria-valuemin={0} aria-valuemax={totalt} aria-valuenow={planerade} aria-valuetext={text} className="h-2 overflow-hidden rounded-full bg-yta-stark-linje">
        <div className="h-full rounded-full bg-hjortron transition-[width]" style={{ width: `${andel}%` }} />
      </div>
    </div>
  )
}
