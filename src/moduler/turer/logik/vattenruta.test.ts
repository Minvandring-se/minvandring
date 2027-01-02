import { describe, expect, it } from 'vitest'
import { backbredd, laggIBanan, vattenlage } from '@/moduler/turer/logik/vattenruta'

describe('vattnet i terrängkartan', () => {
  it('hittar rutan och läget i den', () => {
    expect(vattenlage(10, 562, 237, 512)).toEqual({ nyckel: '562/237', skala: 0.125, dx: 0, dy: 0 })
    expect(vattenlage(12, 562 * 4 + 3, 237 * 4 + 1, 512)).toEqual({ nyckel: '562/237', skala: 0.5, dx: -1536, dy: -512 })
  })

  it('följer en rad med steg', () => {
    const ut: (number[] | string)[] = []
    laggIBanan({ moveTo: (x, y) => ut.push([x, y]), lineTo: (x, y) => ut.push([x, y]), closePath: () => ut.push('slut') }, [3, 10, 20, 5, 0, 0, -5], 1, true)
    expect(ut).toEqual([[10, 20], [15, 20], [15, 15], 'slut'])
  })

  it('visar små bäckar först på nära håll', () => {
    expect(backbredd(1, 12)).toBe(0)
    expect(backbredd(1, 13)).toBeGreaterThan(0)
    expect(backbredd(3, 12)).toBeGreaterThan(backbredd(2, 12))
  })
})
