import type { Platsforslag } from '@/moduler/turer/hookar/usePlatsforslag'
import { Forslagsfalt } from '@/moduler/turer/komponenter/Forslagsfalt'
import { kmText } from '@/moduler/turer/logik/etapper'
import { hojdText } from '@/moduler/turer/logik/ledhojd'
import { PLATSTYPER } from '@/moduler/turer/logik/platsnamn'

/**
 * Fältet för en plats i en dag, med stugor och platser som förslag. Förslagen visas när fältet får fokus, med hur
 * långt det är dit och hur mycket det går uppför. Pilarna flyttar i listan, Enter väljer och Esc stänger. Man kan
 * alltid skriva en egen plats.
 */
export function Platsfalt({
  id,
  varde,
  forslag,
  onAndra,
  onValj,
  placeholder,
  autoFocus = false,
}: {
  id: string
  varde: string
  forslag: readonly Platsforslag[]
  onAndra: (text: string) => void
  onValj: (plats: Platsforslag) => void
  placeholder?: string
  autoFocus?: boolean
}) {
  return (
    <Forslagsfalt
      id={id}
      varde={varde}
      forslag={forslag.map((f) => ({
        ...f,
        nyckel: `${f.ort} ${f.punkt.join()}`,
        under: `${PLATSTYPER[f.typ]}${f.vag?.profil ? `, ${hojdText(f.vag.profil.upp)} upp` : ''}`,
        ...(f.vag && { hoger: kmText(Math.round(f.vag.langd * 10) / 10) }),
      }))}
      onAndra={onAndra}
      onValj={onValj}
      placeholder={placeholder}
      autoFocus={autoFocus}
    />
  )
}
