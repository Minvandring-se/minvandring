import { useState } from 'react'
import { skrivUtkast, lasUtkast, utkastnyckel } from '@/lib/utkast'
import { telefonen } from '@/lib/utanNat'
import { useLardomar } from '@/moduler/komihag'
import { turAttFraga, type Avslutad } from '@/moduler/turer/logik/efterTuren'
import { lokaltDatum } from '@/moduler/turer/logik/turlista'

const arSant = (x: unknown): x is true => x === true

/**
 * Turen som frågorna gäller, eller null. Krysset och Vill inte svara sparas på enheten, som utkasten, och raderas vid utloggning.
 * Går lärdomarna inte att hämta frågar appen inte, eftersom man kanske redan har svarat.
 */
export function useEfterTuren<T extends Avslutad>(anvandarId: string, turer: readonly T[], lardomar: ReturnType<typeof useLardomar>): { tur: T | null; inteNu: () => void } {
  const nyckel = (turId: string) => utkastnyckel(anvandarId, `efter-turen-inte-nu:${turId}`)
  const [dolda, setDolda] = useState<readonly string[]>([])
  const { lage } = lardomar
  const tur = lage.lage === 'klar' ? turAttFraga(turer, lage.lardomar, lokaltDatum(), (id) => dolda.includes(id) || lasUtkast(telefonen(), nyckel(id), arSant) === true) : null
  return {
    tur,
    inteNu() {
      if (!tur) return
      skrivUtkast(telefonen(), nyckel(tur.id), true)
      setDolda((d) => [...d, tur.id])
    },
  }
}
