import { describe, expect, it } from 'vitest'
import { hojdrutorFor, hojdUrFarg, profilForLinje } from '@/moduler/turer/logik/hojdrutor'
import type { Punkt } from '@/moduler/turer/logik/karta'

/** En ruta där höjden bara beror på bildpunktens x: 2 meter högre för varje steg åt öster. */
function sluttning(): number[] {
  const ut: number[] = []
  for (let i = 0; i < 256 * 256; i++) {
    const h = 32768 + 400 + (i % 256) * 2
    ut.push(Math.floor(h / 256), h % 256, 0, 255)
  }
  return ut
}

describe('höjder utanför lederna', () => {
  it('läser höjden ur färgen', () => {
    expect(hojdUrFarg(128, 0, 0)).toBe(0)
    expect(hojdUrFarg(131, 232, 128)).toBe(1000.5)
  })

  it('följer en sluttning upp och ner', () => {
    // Mitt i rutan 1109/469 vid zoom 11.
    const linje: Punkt[] = [[14.98, 68.03], [15.04, 68.03]]
    const rutor = hojdrutorFor(linje)
    expect(rutor).toHaveLength(1)
    const data = new Map([[rutor[0], sluttning()]])
    const upp = profilForLinje(linje, data)!
    expect(upp.langd).toBeCloseTo(2.5, 1)
    expect(upp.ner).toBe(0)
    expect(upp.upp).toBeGreaterThan(130)
    const ner = profilForLinje(linje.toReversed(), data)!
    expect(ner.ner).toBeCloseTo(upp.upp, -1)
  })

  it('ger ingen kurva när en ruta saknas', () => expect(profilForLinje([[15, 60], [15.1, 60]], new Map())).toBeNull())
})
