import { useState } from 'react'
import { Link } from 'react-router'
import { textlankStil } from '@/components/ui/knappStil'
import { Button } from '@/components/ui/button'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { useLardomar } from '@/moduler/komihag'
import { useEfterTuren } from '@/moduler/turer/hookar/useEfterTuren'
import { EfterTurenKort } from '@/moduler/turer/komponenter/EfterTurenKort'
import { EfterTurenPanel } from '@/moduler/turer/komponenter/EfterTurenPanel'
import { useTur } from '@/moduler/turer/komponenter/turKontext'
import { EFTERAT_PARAM } from '@/moduler/turer/logik/turdelar'
import { lage, lokaltDatum } from '@/moduler/turer/logik/turlista'

/** Frågorna i översikten när turen är slut: kortet, rutan (?efterat=1) och tacket när svaren är sparade. */
export function EfterTuren() {
  const { tur, mittUserId } = useTur()
  const lardomar = useLardomar()
  const efter = useEfterTuren(mittUserId, [tur], lardomar)
  const ruta = useDetaljParam(EFTERAT_PARAM)
  const [tack, setTack] = useState(false)
  if (lage(tur, lokaltDatum()) !== 'tidigare') return null

  return (
    <>
      {tack ? (
        <p role="status" className="rounded-ruta bg-primary-soft px-4 py-3">
          Tack! Svaren finns under{' '}
          <Link to="/kom-ihag" className={textlankStil}>
            Kom ihåg
          </Link>{' '}
          och visas i din nästa tur.
        </p>
      ) : (
        efter.tur && <EfterTurenKort namn={tur.namn} onInteNu={efter.inteNu} knapp={<Button onClick={() => ruta.oppna('1')}>Svara på frågorna</Button>} />
      )}
      {ruta.id && (
        <EfterTurenPanel
          onStang={ruta.stang}
          onVillInte={() => {
            efter.inteNu()
            ruta.stang()
          }}
          onSparat={() => {
            setTack(true)
            void lardomar.laddaOm()
          }}
        />
      )}
    </>
  )
}
