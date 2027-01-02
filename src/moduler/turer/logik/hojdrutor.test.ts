import { describe, expect, it } from 'vitest'
import { HOJDZOOM, hojderUrFarger, hojderUrRuta, hojdrutorFor, profilForLinje } from '@/moduler/turer/logik/hojdrutor'
import type { Punkt } from '@/moduler/turer/logik/karta'

/** En ruta där höjden bara beror på bildpunktens x: 4 meter högre för varje steg åt öster. */
function sluttning(): number[] {
  return Array.from({ length: 256 * 256 }, (_, i) => 400 + (i % 256) * 4)
}

describe('höjder utanför lederna', () => {
  it('läser höjden ur färgen', () => {
    // Den sista är under havets yta.
    expect([...hojderUrFarger([128, 0, 0, 255, 131, 232, 128, 255, 127, 0, 0, 255])]).toEqual([0, 1000.5, 0])
  })

  it('läser höjden ur våra egna rutor', () => {
    // Skillnaden mot grannen, där 2 är ett upp: första punkten är 500 och varje kolumn åt öster 1 meter högre.
    const bytes = new Uint8Array(256 * 256 * 2)
    bytes[0] = 1000 & 255
    bytes[256 * 256] = 1000 >> 8
    for (let x = 1; x < 256; x++) bytes[x] = 2
    const h = hojderUrRuta(bytes)
    expect([h[0], h[1], h[255], h[256 * 200 + 3]]).toEqual([500, 501, 755, 503])
    expect(() => hojderUrRuta(new Uint8Array(10))).toThrow()
  })

  it('följer en sluttning upp och ner', () => {
    // Mitt i rutan 554/234 vid zoom 10.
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

  it('hämtar aldrig zoom 11, där ArcticDEM ligger 30 meter för högt och ger kanter i kartan', () => expect(HOJDZOOM).toBe(10))

  it('ger ingen kurva när en ruta saknas', () => expect(profilForLinje([[15, 60], [15.1, 60]], new Map())).toBeNull())
})
