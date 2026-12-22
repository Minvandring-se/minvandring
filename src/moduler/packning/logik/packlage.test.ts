import { describe, expect, it } from 'vitest'
import { lasPacklage, sparaPacklage, valtLage } from './packlage'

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
})
