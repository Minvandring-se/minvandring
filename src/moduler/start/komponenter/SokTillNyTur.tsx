import { useNavigate } from 'react-router'
import { OrtSok, useLedlank, useNyTur } from '@/moduler/turer'

/** Sökningen efter en led, stuga eller plats på Hem och Hitta. En led visas på kartan, och en plats öppnar Ny tur med den ifylld. */
export function SokTillNyTur() {
  const nyTur = useNyTur()
  const ledlank = useLedlank()
  const navigate = useNavigate()
  const ga = ({ to, state }: { to: string; state: unknown }) => void navigate(to, { state })
  return (
    <OrtSok
      doldEtikett
      placeholder="Sök led, stuga eller plats"
      onValjLed={(l) => ga(ledlank(l.namn))}
      onValjStracka={(l, s) => ga(ledlank(l.namn, s.fran, s.till))}
      onValj={(p) => ga(nyTur.lankTill({ sort: 'plats', namn: p.namn, var: p.lan }))}
    />
  )
}
