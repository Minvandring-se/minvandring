import { useMemo, useState } from 'react'
import { useHojdprofiler } from '@/moduler/turer/hookar/useHojdprofiler'
import { Visa3D } from '@/moduler/turer/komponenter/Visa3D'
import { somDagar, type Etapplista } from '@/moduler/turer/logik/ledetapper'
import type { Omrade3D } from '@/moduler/turer/logik/rutor3d'
import type { Tur } from '@/lib/typer'

/** En led i 3D innan turen finns. Man tittar bara, och inget sparas. Hämtas först när man öppnar den. */
export function Led3D({ led, etapper, omrade, platt, onPlatt, onStang }: { led: string; etapper: Etapplista; omrade: Omrade3D | null; platt: boolean; onPlatt: (platt: boolean) => void; onStang: () => void }) {
  const { dagar, linjer } = useMemo(() => somDagar(etapper, led), [etapper, led])
  const profiler = useHojdprofiler(linjer)
  const [vald, setVald] = useState<number | null>(null)
  const tur = { id: '', namn: led, dagar: dagar.length, avresa: null, hemkomst: null } as unknown as Tur
  return <Visa3D omrade={omrade} tur={tur} dagar={dagar} linjer={linjer} profiler={profiler} valdDag={vald} onVald={setVald} avLeden hundparker={[]} angra={null} onSpara={null} onRita={null} platt={platt} onPlatt={onPlatt} onStang={onStang} />
}
