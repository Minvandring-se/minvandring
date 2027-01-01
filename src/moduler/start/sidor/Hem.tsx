import { HemVy } from '@/moduler/start/komponenter/HemVy'
import { useApp } from '@/hooks/useApp'
import { useSidtitel } from '@/hooks/useSidtitel'
import { useHem } from '@/moduler/start/hookar/useHem'
import { veckans } from '@/moduler/start/logik/hem'
import { useLardomar } from '@/moduler/komihag'
import { receptbildFri, useReceptkatalog } from '@/moduler/mat'
import { LEDFORSLAG, lokaltDatum, useEfterTuren } from '@/moduler/turer'
import { useGrunden } from '@/moduler/utrustning'
import { useMinaVanner } from '@/moduler/vanner'

/** Lederna som kan vara veckans led: de i Sverige med känd längd, så att höjdkurvan går att visa. En runda med två varv i höjdfilen är inte med. */
const VECKOLEDER = LEDFORSLAG.filter((l) => l.km && !l.land && !l.varv)

/** Hem, första sidan efter inloggning. Hämtar turerna, förrådet, recepten och vännerna, och visar dem med HemVy. */
export function Hem() {
  useSidtitel('Hem')
  const { anvandarId, namn } = useApp()
  const idag = lokaltDatum()
  const { turer, nasta, senast } = useHem(anvandarId)
  const efter = useEfterTuren(anvandarId, Array.isArray(turer) ? turer : [], useLardomar())
  const { recept } = useReceptkatalog()
  const grunden = useGrunden(anvandarId)
  const vanner = useMinaVanner(true)
  const receptet = Array.isArray(recept) ? veckans(recept, idag) : null

  return (
    <HemVy
      namn={namn}
      idag={idag}
      turer={turer}
      nasta={nasta}
      senast={senast}
      led={veckans(VECKOLEDER, idag)}
      recept={receptet && { id: receptet.id, namn: receptet.namn, bild: receptbildFri(receptet) }}
      grunden={grunden}
      vanner={Array.isArray(vanner) ? vanner.map((v) => v.namn) : []}
      efterTuren={efter.tur && { id: efter.tur.id, namn: efter.tur.namn, inteNu: efter.inteNu }}
    />
  )
}
