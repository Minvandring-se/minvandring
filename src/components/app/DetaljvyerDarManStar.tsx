import { useSearchParams } from 'react-router'
import { Naringsvy } from '@/components/mat/Naringsvy'
import { Pasvy } from '@/components/mat/Pasvy'
import { Receptvy } from '@/components/mat/Receptvy'
import type { useDetaljParam } from '@/hooks/useDetaljParam'
import { useMatkatalog } from '@/hooks/useMatplan'
import { useReceptkatalog } from '@/hooks/useReceptkatalog'
import { useSkafferi } from '@/hooks/useSkafferi'

type Detalj = ReturnType<typeof useDetaljParam>

/**
 * Vyerna som DetaljerDarManStar öppnar, med det de behöver hämta: påsarna och skafferiet för en påse, och
 * receptkatalogen för ett recept. Varor och livsmedel hämtar sin rad själva.
 */
export function DetaljvyerDarManStar({ oppna }: { oppna: { pase: Detalj | null; vara: Detalj | null; livsmedel: Detalj | null; recept: Detalj | null } }) {
  return (
    <>
      {oppna.pase?.id && <PasDarManStar detalj={oppna.pase} />}
      {oppna.vara?.id && <Naringsvy del="varor" id={oppna.vara.id} onByt={oppna.vara.byt} onStang={oppna.vara.stang} />}
      {oppna.livsmedel?.id && <Naringsvy del="livsmedel" id={oppna.livsmedel.id} onByt={oppna.livsmedel.byt} onStang={oppna.livsmedel.stang} />}
      {oppna.recept?.id && <ReceptDarManStar detalj={oppna.recept} />}
    </>
  )
}

function PasDarManStar({ detalj }: { detalj: Detalj }) {
  const { katalog } = useMatkatalog()
  const { skafferi, laddaOm } = useSkafferi()
  const pase = Array.isArray(katalog) ? katalog.find((p) => p.id === detalj.id) : undefined
  if (!pase) return null
  return <Pasvy pase={pase} skafferi={skafferi} laddaOm={laddaOm} onByt={detalj.byt} onStang={detalj.stang} />
}

function ReceptDarManStar({ detalj }: { detalj: Detalj }) {
  const katalog = useReceptkatalog()
  const [adress] = useSearchParams()
  const recept = Array.isArray(katalog) ? katalog.find((r) => r.id === detalj.id) : undefined
  if (!recept) return null
  return <Receptvy recept={recept} startTur={adress.get('tur') ?? ''} onByt={detalj.byt} onStang={detalj.stang} />
}
