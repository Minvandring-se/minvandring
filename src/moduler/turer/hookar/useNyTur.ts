import { useLocation, useSearchParams } from 'react-router'
import { useDetaljParam, type Detaljlage } from '@/hooks/useDetaljParam'

/**
 * Ny tur öppnas där man står, med ?ny=1 i adressen och frivilligt ?grupp= (Ny tur med gruppen på Vänner). Bygger på
 * useDetaljParam: länken lägger ett steg i historiken, så att bakåtknappen och krysset stänger rutan och man står
 * kvar. Öppnades rutan från en länk utifrån tas parametrarna bort ur adressen.
 */
export function useNyTur() {
  const ny = useDetaljParam('ny')
  const [parametrar, setParametrar] = useSearchParams()
  const lage = useLocation().state as Partial<Detaljlage> | null
  const oppen = ny.id === '1'

  return {
    oppen,
    grupp: oppen ? parametrar.get('grupp') : null,
    /** En länk som öppnar Ny tur på sidan man är på, för Link med to och state. */
    lank(grupp?: string) {
      const l = ny.lank('1')
      return grupp ? { ...l, to: `${l.to}&grupp=${encodeURIComponent(grupp)}` } : l
    },
    stang() {
      if (lage?.panel) return ny.stang()
      const p = new URLSearchParams(parametrar)
      p.delete('ny')
      p.delete('grupp')
      setParametrar(p, { replace: true })
    },
  }
}
