import { lazy, Suspense, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router'
import { Skelett } from '@/components/app/Laddar'
import type { useEtapper } from '@/moduler/turer/hookar/useEtapper'
import { useTurlinjer } from '@/moduler/turer/hookar/useTurrutt'
import { etappdagar } from '@/moduler/turer/logik/etapper'
import { turdelAdress } from '@/moduler/turer/logik/turdelar'
import type { Tur } from '@/lib/typer'

// Leaflet laddas bara när turen har en dag på kartan.
const Etappkartvy = lazy(() => import('@/moduler/turer/komponenter/Etappkartvy').then((m) => ({ default: m.Etappkartvy })))

const HOJD = 'h-72 rounded-yta sm:h-96'

/** Samma karta som på Etapper, överst i översikten. Ett tryck på en dag öppnar den på etappsidan. Syns när någon dag går att visa. */
export function OversiktKarta({ tur, etapper }: { tur: Tur; etapper: ReturnType<typeof useEtapper> }) {
  const navigera = useNavigate()
  const rader = etapper.lage.lage === 'klar' ? etapper.lage.etapper : null
  const dagar = useMemo(() => (rader ? etappdagar(tur.dagar, rader).filter((d) => !d.efterTuren) : []), [tur.dagar, rader])
  const { linjer, laddar } = useTurlinjer(dagar)
  const namn = useCallback((dag: number) => dagar.find((d) => d.dag === dag)?.etapp?.till ?? null, [dagar])
  if (linjer.length === 0) return laddar ? <Skelett className={HOJD} /> : null
  return (
    <Suspense fallback={<Skelett className={HOJD} />}>
      <Etappkartvy
        liten
        linjer={linjer}
        vald={null}
        onVald={(dag) => dag !== null && navigera(`${turdelAdress(tur.id, 'etapper')}?dag=${dag}`)}
        namn={namn}
        start={linjer[0].dag.etapp?.fran ?? null}
        className={HOJD}
      />
    </Suspense>
  )
}
