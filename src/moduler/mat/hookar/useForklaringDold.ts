import { useState } from 'react'

const NYCKEL = 'minvandring.matsedel.forklaring'

/**
 * Om förklaringen av rutorna i matsedeln (vem som bär och äter) är stängd. Valet sparas på enheten, så att den inte
 * kommer tillbaka. Utan lagring (privat läge) gäller valet tills sidan laddas om.
 */
export function useForklaringDold(): [boolean, () => void] {
  const [dold, setDold] = useState(() => {
    try {
      return window.localStorage.getItem(NYCKEL) === 'dold'
    } catch {
      return false
    }
  })
  function stang() {
    setDold(true)
    try {
      window.localStorage.setItem(NYCKEL, 'dold')
    } catch {
      // Valet gäller ändå tills sidan laddas om.
    }
  }
  return [dold, stang]
}
