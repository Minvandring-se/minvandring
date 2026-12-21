import { useSearchParams } from 'react-router'
import { Naringsvy, Pasvy, Receptvy, useMatkatalog, useReceptkatalog, useSkafferi } from '@/moduler/mat'
import type { useDetaljParam } from '@/hooks/useDetaljParam'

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
  const { recept: katalog } = useReceptkatalog()
  const [adress] = useSearchParams()
  const recept = Array.isArray(katalog) ? katalog.find((r) => r.id === detalj.id) : undefined
  if (!recept) return null
  return <Receptvy recept={recept} startTur={adress.get('tur') ?? ''} onByt={detalj.byt} onStang={detalj.stang} />
}
