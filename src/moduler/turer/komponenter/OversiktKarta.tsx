import { useState } from 'react'
import { Kartvy } from '@/moduler/turer/komponenter/Kartvy'
import { forvaldKalla, kartkallor, type Dagslinje } from '@/moduler/turer/logik/karta'

/** De ritade dagarna på en liten karta i översikten. Ritar gör man på etappsidan. */
export function OversiktKarta({ linjer }: { linjer: readonly Dagslinje[] }) {
  // Kartan väljs en gång, så att bakgrunden inte laddas om när etapperna ändras.
  const [kalla] = useState(() => forvaldKalla(kartkallor(import.meta.env.VITE_THUNDERFOREST_KEY), linjer.map((l) => l.linje)))
  return <Kartvy linjer={linjer} kalla={kalla} className="h-56 sm:h-64" etikett="Karta över de ritade etapperna" />
}
