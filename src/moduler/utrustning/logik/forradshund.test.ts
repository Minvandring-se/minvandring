import { describe, expect, it } from 'vitest'
import { HUNDVAL, hundIBilden, lasHund, sparaHund } from './forradshund'

describe('hunden i bilden', () => {
  it('syns bara när man har valt den eller har hundsaker, och går alltid att ta bort', () => {
    expect(hundIBilden(null, false)).toBeNull()
    expect(hundIBilden(null, true)).toBe('klovjevaska')
    expect(hundIBilden('tacke', false)).toBe('tacke')
    expect(hundIBilden('utan', true)).toBeNull()
  })

  it('minns valet på enheten, och klarar trasiga värden och spärrad lagring', () => {
    let sparat: string | null = null
    const l = { getItem: () => sparat, setItem: (_: string, v: string) => void (sparat = v) }
    expect(lasHund(() => l)).toBeNull()
    sparaHund(() => l, 'sele')
    expect(lasHund(() => l)).toBe('sele')
    sparat = 'katt'
    expect(lasHund(() => l)).toBeNull()
    const sparrad = () => {
      throw new Error('blockerad')
    }
    expect(lasHund(sparrad)).toBeNull()
    expect(() => sparaHund(sparrad, 'utan')).not.toThrow()
  })

  it('har en bild för varje val', () => {
    const bilder = Object.keys(import.meta.glob('/public/illustrationer/forrad-hund-*.webp'))
    expect(bilder.sort()).toEqual(HUNDVAL.map((h) => `/public/illustrationer/forrad-hund-${h.nyckel}.webp`).sort())
  })
})
