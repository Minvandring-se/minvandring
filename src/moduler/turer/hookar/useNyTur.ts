import { useLocation, useSearchParams } from 'react-router'
import type { Turplats } from '@/moduler/turer/logik/nytur'
import { ledadress, tolkaLedadress } from '@/moduler/turer/logik/strackor'
import { useDetaljParam, type Detaljlage } from '@/hooks/useDetaljParam'

function platsFranAdress(p: URLSearchParams): Turplats | null {
  const sort = p.get('led') ? 'led' : 'plats'
  const varde = p.get(sort)?.trim().slice(0, 250) ?? ''
  const { led: namn, fran, till } = sort === 'led' ? tolkaLedadress(varde) : { led: varde.slice(0, 80), fran: null, till: null }
  return namn ? { sort, namn, var: p.get('var')?.slice(0, 80) ?? '', ...(fran && { fran }), ...(till && { till }) } : null
}

/**
 * Ny tur öppnas där man står, med ?ny=1 i adressen och frivilligt ?grupp= (Ny tur med gruppen på Vänner) eller leden eller platsen som redan är vald (?led= eller ?plats=, från Hem och Hitta). Bygger på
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
    plats: oppen ? platsFranAdress(parametrar) : null,
    /** En länk som öppnar Ny tur på sidan man är på, för Link med to och state. */
    lank(grupp?: string) {
      const l = ny.lank('1')
      return grupp ? { ...l, to: `${l.to}&grupp=${encodeURIComponent(grupp)}` } : l
    },
    /** En länk som öppnar Ny tur med en led eller plats redan vald. */
    lankTill(plats: Turplats) {
      const l = ny.lank('1')
      return { ...l, to: `${l.to}&${new URLSearchParams({ [plats.sort]: ledadress(plats.namn, plats.fran, plats.till), ...(plats.var ? { var: plats.var } : {}) })}` }
    },
    stang() {
      if (lage?.panel) return ny.stang()
      const p = new URLSearchParams(parametrar)
      p.delete('ny')
      for (const n of ['grupp', 'led', 'plats', 'var']) p.delete(n)
      setParametrar(p, { replace: true })
    },
  }
}
