import { useOutletContext } from 'react-router'
import type { Roll } from '@/moduler/turer/logik/roller'
import type { DeltagareRad, Tur } from '@/lib/typer'

/** Det som turens delsidor får från ramen (TurRam): turen, deltagarna och den inloggades roll. */
export interface TurKontext {
  tur: Tur
  deltagare: DeltagareRad[]
  /** null om den inloggade inte finns bland deltagarna. */
  minRoll: Roll | null
  mittUserId: string
  /** När turen sparades på telefonen, när det är den kopian som visas. null när turen är hämtad från databasen. */
  sparad: string | null
  /** Uppdaterar turen i ramen efter att den har sparats. */
  setTur: (tur: Tur) => void
  /** Hämtar om deltagarna efter en ändring. */
  uppdateraDeltagare: () => Promise<void>
}

export function useTur(): TurKontext {
  return useOutletContext<TurKontext>()
}
