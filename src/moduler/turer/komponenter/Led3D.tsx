import { useState } from 'react'
import { useHojdprofiler } from '@/moduler/turer/hookar/useHojdprofiler'
import { Visa3D } from '@/moduler/turer/komponenter/Visa3D'
import type { Leddagar } from '@/moduler/turer/logik/ledetapper'
import type { Omrade3D } from '@/moduler/turer/logik/rutor3d'
import type { Tur } from '@/lib/typer'

/** En led över hela skärmen innan turen finns. Man tittar bara, och inget sparas. Hämtas först när man öppnar den. */
export function Led3D({ led, leden: { dagar, linjer, forslag }, omrade, platt, onPlatt, onPlanera = null, onStang }: { led: string; leden: Leddagar; omrade: Omrade3D | null; platt: boolean; onPlatt: (platt: boolean) => void; onPlanera?: (() => void) | null; onStang: () => void }) {
  const profiler = useHojdprofiler(linjer)
  const [vald, setVald] = useState<number | null>(null)
  const tur = { id: '', namn: led, dagar: dagar.length, avresa: null, hemkomst: null } as unknown as Tur
  return <Visa3D omrade={omrade} tur={tur} dagar={dagar} linjer={linjer} profiler={profiler} valdDag={vald} onVald={setVald} avLeden={forslag ? 'dagar' : 'etapper'} hundparker={[]} angra={null} onSpara={null} onRita={null} platt={platt} onPlatt={onPlatt} onPlanera={onPlanera} onStang={onStang} />
}
