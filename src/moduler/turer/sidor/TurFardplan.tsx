import { ArrowLeft, Printer } from 'lucide-react'
import { lazy, Suspense, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { Button } from '@/components/ui/button'
import { knappStil } from '@/components/ui/knappStil'
import { useTur } from '@/moduler/turer/komponenter/turKontext'
import { useEtapper } from '@/moduler/turer/hookar/useEtapper'
import { Del, Etapper } from '@/moduler/turer/sidor/TurUtskrift'
import { etappdagar } from '@/moduler/turer/logik/etapper'
import { LARMTID, larm as raknaLarm } from '@/moduler/turer/logik/fardplan'
import { useLedlinjer } from '@/moduler/turer/hookar/useLedplan'
import { allaDagslinjer, dagslinjer } from '@/moduler/turer/logik/karta'
import { turdelAdress } from '@/moduler/turer/logik/turdelar'
import { utskriftsdatum } from '@/moduler/turer/logik/utskrift'
import { datumText } from '@/lib/datum'

const OversiktKarta = lazy(() => import('@/moduler/turer/komponenter/OversiktKarta').then((m) => ({ default: m.OversiktKarta })))

/** En rad att fylla i för hand på papperet. */
function Fyllrad({ etikett }: { etikett: string }) {
  return (
    <div className="flex items-end gap-2">
      <span className="shrink-0">{etikett}</span>
      <span className="mb-1 min-w-0 flex-1 border-b border-foreground/60" aria-hidden />
    </div>
  )
}

/**
 * Färdplanen till någon hemma: vart gruppen går, var den sover varje natt, när den räknar med att vara hemma och när
 * den hemma ska ringa 112. Skrivs ut eller sparas som PDF och skickas till en anhörig. Telefonnummer och bilens plats
 * fylls i för hand, eftersom appen inte sparar dem.
 */
export function TurFardplan() {
  const { tur, deltagare } = useTur()
  const etapper = useEtapper(tur.id)
  const [nu] = useState(() => new Date())
  const larm = raknaLarm(tur.hemkomst, tur.reservdagar)
  const rader = etapper.lage.lage === 'klar' ? etapper.lage.etapper : null
  const etappDagarna = useMemo(() => (rader ? etappdagar(tur.dagar, rader) : []), [tur.dagar, rader])
  const linjer = allaDagslinjer(dagslinjer(etappDagarna), useLedlinjer(etappDagarna))

  return (
    <div className="mx-auto max-w-2xl space-y-8 wrap-anywhere print:max-w-none print:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link to={turdelAdress(tur.id, 'oversikt')} className={knappStil({ variant: 'ghost' })}>
          <ArrowLeft className="size-4" aria-hidden />
          Till turen
        </Link>
        {etapper.lage.lage === 'klar' && (
          <Button onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden />
            Skriv ut eller spara som PDF
          </Button>
        )}
      </div>

      <header className="space-y-2">
        <p className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">Färdplan</p>
        <h1 className="text-3xl break-words print:text-2xl">{tur.namn}</h1>
        {tur.destination && <p className="text-muted-foreground">{tur.destination}</p>}
        <p className="text-sm text-muted-foreground print:hidden">
          Skriv ut eller spara som PDF och ge till någon hemma. Telefonnummer och var bilen står fyller ni i för hand.
        </p>
        <p className="text-sm text-muted-foreground">{utskriftsdatum(nu)}. Det som ändras i appen efter det syns inte här.</p>
      </header>

      <section className="space-y-3 rounded-yta border-2 border-foreground p-4 break-inside-avoid">
        <h2 className="text-xl">Om ni inte hör av oss</h2>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
          <dt className="text-muted-foreground">Avresa</dt>
          <dd>{datumText(tur.avresa) || 'Inte bestämd'}</dd>
          <dt className="text-muted-foreground">Planerad hemkomst</dt>
          <dd>{datumText(tur.hemkomst) || 'Inte bestämd'}</dd>
          {tur.reservdagar > 0 && (
            <>
              <dt className="text-muted-foreground">Reservdagar</dt>
              <dd>{tur.reservdagar}, om vädret eller något annat gör oss sena</dd>
              {larm && (
                <>
                  <dt className="text-muted-foreground">Senaste hemkomst</dt>
                  <dd>{larm.senastHemma}</dd>
                </>
              )}
            </>
          )}
        </dl>
        {larm ? (
          <p className="font-semibold">
            Har ni inte hört av oss senast {larm.larmdag} kl. {LARMTID}: ring 112, säg att vi är försenade på en vandring och läs upp färdplanen.
          </p>
        ) : (
          <>
            <p className="font-semibold">Har ni inte hört av oss efter {tur.reservdagar > 0 ? 'planerad hemkomst och reservdagarna' : 'planerad hemkomst'}: ring 112, säg att vi är försenade på en vandring och läs upp färdplanen.</p>
            <Fyllrad etikett="Ring 112 om vi inte hört av oss senast:" />
          </>
        )}
        {larm && tur.reservdagar > 0 && (
          <p className="text-sm text-muted-foreground print:hidden">
            Larmet är dagen efter planerad hemkomst och reservdagarna. Är reservdagarna redan inräknade i er hemkomst blir larmet för sent. Ändra då hemkomsten till dagen ni är hemma om ni inte använder dem.
          </p>
        )}
      </section>

      <Del rubrik="Vilka som är med">
        <ul className="space-y-3">
          {deltagare.map((d) => (
            <li key={d.id} className="space-y-1 break-inside-avoid">
              <p className="font-semibold">{d.typ === 'hund' ? `${d.namn} (hund)` : d.namn}</p>
              {d.typ !== 'hund' && <Fyllrad etikett="Telefon:" />}
            </li>
          ))}
        </ul>
      </Del>

      <Del rubrik="Bilen och annat">
        <div className="space-y-4">
          <Fyllrad etikett="Bilen står vid:" />
          <Fyllrad etikett="Registreringsnummer:" />
          <Fyllrad etikett="Övrigt:" />
        </div>
      </Del>

      {etapper.lage.lage === 'fel' ? (
        <Laddfel vad="etapperna" onForsokIgen={etapper.laddaOm} />
      ) : etapper.lage.lage === 'laddar' ? (
        <Laddar text="Hämtar etapperna" className="space-y-3">
          <Skelett className="h-6 w-40" />
          <Skelett className="h-40 rounded-ruta" />
        </Laddar>
      ) : (
        <>
          {linjer.length > 0 && (
            <Del rubrik="Leden">
              <Suspense fallback={<Skelett className="h-56 rounded-ruta sm:h-64" />}>
                <OversiktKarta linjer={linjer} />
              </Suspense>
            </Del>
          )}
          <Etapper tur={tur} etapper={etapper.lage.etapper} />
        </>
      )}
    </div>
  )
}
