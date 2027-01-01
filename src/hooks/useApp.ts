import { useOutletContext } from 'react-router'
import type { Modellval, Notiser } from '@/lib/typer'

/** Det som de inloggade sidorna får från ramen (AppSkal): användaren och namnet från profilen. */
export interface AppKontext {
  anvandarId: string
  epost: string
  /** Namnet i profilen. Tom sträng medan det hämtas eller om det saknas. */
  namn: string
  /** true när profilen (namn och bild) har hämtats en gång. Innan dess visas platshållare i stället för namn och bild. */
  profilHamtad: boolean
  /** Uppdaterar namnet i ramen efter att profilen har sparats. */
  setNamn: (namn: string) => void
  /** När den egna profilbilden senast byttes. null när bild saknas eller inte är hämtad än. */
  bildUppdaterad: string | null
  /** Uppdaterar ramen efter att bilden har sparats eller tagits bort. */
  setBildUppdaterad: (bildUppdaterad: string | null) => void
  /** Visa i första hand under Om dig: herr- eller dammodeller förvalda i katalogen och Mitt förråd. null när inget är valt. */
  modellval: Modellval | null
  /** Uppdaterar ramen efter att valet har sparats. */
  setModellval: (val: Modellval | null) => void
  /** Notiserna i klockan, så att en sida kan hämta om dem efter en ändring och följa när nya kommer. */
  notiser: Notiser
  /** Platsen i mobilens sidhuvud där en sida kan visa sin egen rubrik i stället för logotypen (Turtopp). null tills ramen är ritad. */
  sidhuvud: HTMLElement | null
}

export function useApp(): AppKontext {
  return useOutletContext<AppKontext>()
}
