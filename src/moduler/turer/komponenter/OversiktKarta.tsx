import { ArrowRight } from 'lucide-react'
import { lazy, Suspense, useCallback, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Skelett } from '@/components/app/Laddar'
import { knappStil } from '@/components/ui/knappStil'
import { TAL } from '@/moduler/turer/komponenter/etappstil'
import { Hojdkurva } from '@/moduler/turer/komponenter/Hojdkurva'
import { Hojdmeter } from '@/moduler/turer/komponenter/Hojdmeter'
import type { useEtapper } from '@/moduler/turer/hookar/useEtapper'
import { useTurrutt } from '@/moduler/turer/hookar/useTurrutt'
import { etappdagar, etappsumma, kmText } from '@/moduler/turer/logik/etapper'
import { boendetext, helaTuren, hogstaDagen, punktITuren, turrubrik } from '@/moduler/turer/logik/etappvy'
import { hojdText } from '@/moduler/turer/logik/ledhojd'
import { stangdaNatter } from '@/moduler/turer/logik/stugtider'
import { turdelAdress } from '@/moduler/turer/logik/turdelar'
import { uppraknade } from '@/lib/texter'
import type { Tur } from '@/lib/typer'
import { cn } from '@/lib/utils'

// Leaflet laddas bara när turen har en dag på kartan.
const Etappkartvy = lazy(() => import('@/moduler/turer/komponenter/Etappkartvy').then((m) => ({ default: m.Etappkartvy })))

const KARTA = 'h-80 sm:h-96 lg:h-full lg:min-h-[30rem]'

/**
 * Turen i korthet överst i översikten: samma karta som på Etapper, och bredvid den (under i mobil) sträckan, höjderna
 * och det viktigaste om dagarna och nätterna. Ett tryck på en dag öppnar den på Etapper. Syns när någon dag går att visa.
 */
export function OversiktKarta({ tur, etapper }: { tur: Tur; etapper: ReturnType<typeof useEtapper> }) {
  const navigera = useNavigate()
  const rader = etapper.lage.lage === 'klar' ? etapper.lage.etapper : null
  const dagar = useMemo(() => (rader ? etappdagar(tur.dagar, rader).filter((d) => !d.efterTuren) : []), [tur.dagar, rader])
  const { linjer, laddar, profiler } = useTurrutt(dagar)
  const [andel, setAndel] = useState<number | null>(null)
  const namn = useCallback((dag: number) => dagar.find((d) => d.dag === dag)?.etapp?.till ?? null, [dagar])
  const medProfil = useMemo(() => linjer.filter((l) => profiler.has(l.dag.dag)), [linjer, profiler])
  const prick = useMemo(() => (andel === null ? null : punktITuren(medProfil, profiler, andel)), [medProfil, profiler, andel])
  if (linjer.length === 0) return laddar ? <Skelett className="h-80 rounded-yta sm:h-96 lg:h-[30rem]" /> : null

  const adress = turdelAdress(tur.id, 'etapper')
  const summa = etappsumma(dagar)
  const hela = helaTuren(dagar, profiler)
  const hogst = hela && hogstaDagen(profiler)
  const boende = boendetext(dagar)
  const stangda = stangdaNatter(tur.avresa, dagar)
  // En stängd stuga går inte att boka, så den natten sägs bara en gång.
  const obokade = summa.obokade.filter((d) => !stangda.includes(d))

  return (
    <section aria-label="Turen i korthet" className="overflow-hidden rounded-yta border border-border bg-card lg:grid lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
      <Suspense fallback={<Skelett className={cn(KARTA, 'rounded-none')} />}>
        <Etappkartvy
          liten
          linjer={linjer}
          vald={null}
          prick={prick}
          onVald={(dag) => dag !== null && navigera(`${adress}?dag=${dag}`)}
          namn={namn}
          start={linjer[0].dag.etapp?.fran ?? null}
          className={KARTA}
        />
      </Suspense>
      <div className="flex flex-col p-4 sm:p-6">
        <h2 className="text-2xl text-balance">{turrubrik(dagar)}</h2>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-7 gap-y-1">
          <p className={cn(TAL, 'w-full text-4xl')}>{summa.km > 0 ? kmText(summa.km) : 'Ingen sträcka än'}</p>
          {hela && <Hojdmeter profil={hela.profil} />}
        </div>
        {hela && <Hojdkurva profil={hela.profil} dagar={hela.dagar} onAndel={setAndel} />}
        <dl className="mt-4 divide-y divide-border border-y border-border">
          {summa.langsta && (
            <Fakta namn="Längsta dagen">
              Dag {summa.langsta.dag}, {kmText(summa.langsta.km)}
            </Fakta>
          )}
          {hogst && (
            <Fakta namn="Högsta punkten">
              Ungefär {hojdText(hogst.hojd)}, dag {hogst.dag}
            </Fakta>
          )}
          {boende && <Fakta namn="Ni sover">{boende}</Fakta>}
          {obokade.length > 0 && (
            <Fakta namn="Inte bokat" varning>
              {dagarna(obokade)}
            </Fakta>
          )}
          {stangda.length > 0 && (
            <Fakta namn="Stugan är stängd" varning>
              {dagarna(stangda)}
            </Fakta>
          )}
        </dl>
        <div className="mt-auto pt-4">
          <Link to={adress} className={knappStil({ variant: 'outline' })}>
            Visa dag för dag
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  )
}

const dagarna = (tal: readonly number[]) => `${tal.length === 1 ? 'Dag' : 'Dagarna'} ${uppraknade(tal.map(String))}`

function Fakta({ namn, varning = false, children }: { namn: string; varning?: boolean; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-muted-foreground">{namn}</dt>
      <dd className={cn('text-right font-semibold', varning && 'text-accent-strong')}>{children}</dd>
    </div>
  )
}
