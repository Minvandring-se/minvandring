import { lazy, Suspense } from 'react'
import { useLocation } from 'react-router'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { visasDarManStar } from '@/lib/detaljvy'

const Vyerna = lazy(() => import('@/components/app/DetaljvyerDarManStar').then((m) => ({ default: m.DetaljvyerDarManStar })))

/**
 * Detaljvyn där man står: en påse, en vara, ett livsmedel eller ett av MinVandrings recept öppnas på sidan man är på,
 * med samma parameter som i katalogen (?pase=, ?vara=, ?livsmedel=, ?recept=). Bakåtknappen och krysset stänger vyn,
 * och man står kvar. Katalogsidorna visar sina egna vyer, så där gör den här ingenting. Ligger i ramen för inloggade,
 * så att den finns på alla sidor, och vyerna laddas först när en öppnas.
 */
export function DetaljerDarManStar() {
  const { pathname } = useLocation()
  const pase = useDetaljParam('pase')
  const vara = useDetaljParam('vara')
  const livsmedel = useDetaljParam('livsmedel')
  const recept = useDetaljParam('recept')
  const oppna = {
    pase: visasDarManStar('pase', pathname) ? pase : null,
    vara: visasDarManStar('vara', pathname) ? vara : null,
    livsmedel: visasDarManStar('livsmedel', pathname) ? livsmedel : null,
    recept: visasDarManStar('recept', pathname) ? recept : null,
  }
  if (!oppna.pase?.id && !oppna.vara?.id && !oppna.livsmedel?.id && !oppna.recept?.id) return null
  return (
    <Suspense fallback={null}>
      <Vyerna oppna={oppna} />
    </Suspense>
  )
}
