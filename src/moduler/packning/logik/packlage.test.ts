import { describe, expect, it } from 'vitest'
import { lagesrad, lasPacklage, sparaPacklage, valtLage } from './packlage'

function minne() {
  const m = new Map<string, string>()
  return {
    storlek: () => m.size,
    lagring: () => ({ getItem: (n: string) => m.get(n) ?? null, setItem: (n: string, v: string) => void m.set(n, v), removeItem: (n: string) => void m.delete(n) }),
  }
}
const sparrad = () => {
  throw new Error('blockerad')
}

describe('Planera eller Packa', () => {
  it('visar det adressen säger, sedan det man valde senast, annars Planera', () => {
    expect(valtLage('packa', '', null)).toBe('packa')
    expect(valtLage('planera', '', 'packa')).toBe('planera')
    expect(valtLage(null, '', 'packa')).toBe('packa')
    expect(valtLage(null, '', null)).toBe('planera')
    expect(valtLage('nagot-annat', '', null)).toBe('planera')
  })

  it('visar Planera när länken leder till Vem bär maten', () => {
    expect(valtLage(null, '#vem-bar-maten', 'packa')).toBe('planera')
  })

  it('sparar valet per tur, och bara när det är Packa', () => {
    const { lagring, storlek } = minne()
    sparaPacklage(lagring, 'a', 'packa')
    expect([lasPacklage(lagring, 'a'), lasPacklage(lagring, 'b')]).toEqual(['packa', null])
    sparaPacklage(lagring, 'a', 'planera')
    expect(lasPacklage(lagring, 'a')).toBeNull()
    expect(storlek()).toBe(0)
  })

  it('klarar sig utan lagring', () => {
    expect(() => sparaPacklage(sparrad, 'a', 'packa')).not.toThrow()
    expect(lasPacklage(sparrad, 'a')).toBeNull()
  })

  it('säger under valet vad som väntar och vad som inte går utan nät', () => {
    expect(lagesrad('packa', 0, false)).toBeNull()
    expect(lagesrad('planera', 0, false)).toBeNull()
    expect(lagesrad('packa', 0, true)).toBe('Utan nät sparas det du bockar av på telefonen.')
    expect(lagesrad('packa', 3, true)).toBe('3 ändringar sparas när du är uppkopplad igen.')
    expect(lagesrad('planera', 3, true)).toBe('Utan nät kan du bocka av i Packa, men inte ändra listan.')
  })
})
