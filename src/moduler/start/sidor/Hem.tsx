import { HemVy, type Inspiration } from '@/moduler/start/komponenter/HemVy'
import { useApp } from '@/hooks/useApp'
import { useHem } from '@/moduler/start/hookar/useHem'
import { useLardomar } from '@/moduler/komihag'
import { useMinVanlank } from '@/moduler/vanner'
import { useReceptkatalog, guideFor } from '@/moduler/mat'
import { useSidtitel } from '@/hooks/useSidtitel'
import { arstidFor } from '@/lib/arstid'
import { TIPS_FOR_ARSTID, veckansRecept } from '@/moduler/start/logik/hem'
import { lokaltDatum, useEfterTuren } from '@/moduler/turer'

/**
 * Hem, första sidan efter inloggning. Hämtar turerna, Att göra för nästa tur, den senaste egna lärdomen,
 * receptkatalogen och vänlänken, och visar dem med HemVy. Tipset väljs efter årstiden för nästa tur, eller för i dag utan tur.
 */
export function Hem() {
  useSidtitel('Hem')
  const { anvandarId, namn } = useApp()
  const idag = lokaltDatum()
  const { turer, nasta, attgora } = useHem(anvandarId)
  const lardomar = useLardomar()
  const { lage } = lardomar
  const efter = useEfterTuren(anvandarId, Array.isArray(turer) ? turer : [], lardomar)
  const { recept } = useReceptkatalog()
  const vanlank = useMinVanlank(anvandarId)

  const senaste = lage.lage === 'klar' ? lage.lardomar[0] : undefined
  const veckans = Array.isArray(recept) ? veckansRecept(recept, idag) : null
  const tipsval = TIPS_FOR_ARSTID[arstidFor(nasta?.avresa ?? idag)]
  const guide = guideFor(tipsval.nyckel)
  const inspiration: Inspiration = {
    lardom: senaste ? { text: senaste.text } : null,
    recept: veckans ? { id: veckans.id, namn: veckans.namn } : null,
    tips: guide ? { nyckel: guide.nyckel, rubrik: guide.rubrik, etikett: tipsval.etikett } : null,
  }

  return <HemVy namn={namn} idag={idag} turer={turer} nasta={nasta} attgora={attgora} inspiration={inspiration} vanlank={vanlank} efterTuren={efter.tur && { id: efter.tur.id, namn: efter.tur.namn, inteNu: efter.inteNu }} />
}
