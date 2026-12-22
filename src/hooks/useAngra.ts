import { useCallback, useEffect, useState } from 'react'
import { ANGRA_SEKUNDER } from '@/hooks/useBortagning'

/**
 * Ångra efter något som redan är sparat, till exempel ett byte i packlistan. Går att trycka på en stund, och bara för
 * det senaste. För det som inte ska sparas förrän tiden har gått finns useBortagning.
 */
export function useAngra(): { text: string | null; sekunder: number; visa: (text: string, angra: () => void) => void; angra: () => void } {
  const [vantar, setVantar] = useState<{ text: string; angra: () => void } | null>(null)
  const [sekunder, setSekunder] = useState(0)

  useEffect(() => {
    if (!vantar) return
    const tick = window.setInterval(() => setSekunder((s) => Math.max(0, s - 1)), 1000)
    const klar = window.setTimeout(() => setVantar(null), ANGRA_SEKUNDER * 1000)
    return () => {
      window.clearInterval(tick)
      window.clearTimeout(klar)
    }
  }, [vantar])

  const visa = useCallback((text: string, angra: () => void) => {
    setSekunder(ANGRA_SEKUNDER)
    setVantar({ text, angra })
  }, [])

  return {
    text: vantar?.text ?? null,
    sekunder,
    visa,
    angra: () => {
      setVantar(null)
      vantar?.angra()
    },
  }
}
