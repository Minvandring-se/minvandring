import { useNavigate } from 'react-router'
import { varLeden, OrtSok, useNyTur, type Turplats } from '@/moduler/turer'

/** Sökningen efter en led, stuga eller plats på Hem och Hitta. Det man väljer öppnar Ny tur med det ifyllt. */
export function SokTillNyTur() {
  const nyTur = useNyTur()
  const navigate = useNavigate()
  const valj = (plats: Turplats) => {
    const { to, state } = nyTur.lankTill(plats)
    void navigate(to, { state })
  }
  return (
    <OrtSok
      doldEtikett
      placeholder="Sök led, stuga eller plats"
      onValjLed={(l) => valj({ sort: 'led', namn: l.namn, var: varLeden(l) })}
      onValjStracka={(l, s) => valj({ sort: 'led', namn: l.namn, var: varLeden(l), fran: s.fran, ...(s.till && { till: s.till }) })}
      onValj={(p) => valj({ sort: 'plats', namn: p.namn, var: p.lan })}
    />
  )
}
