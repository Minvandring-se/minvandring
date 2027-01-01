import { describe, expect, it } from 'vitest'
import { dagsAttPacka, lagesrad, lasPacklage, packaText, sparaPacklage, valtLage } from './packlage'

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

  it('öppnar Packa när det är dags att packa, om man inte har valt något annat', () => {
    expect(valtLage(null, '', null, true)).toBe('packa')
    expect(valtLage(null, '', 'planera', true)).toBe('planera')
    expect(valtLage('planera', '', null, true)).toBe('planera')
    expect(valtLage(null, '#vem-bar-maten', null, true)).toBe('planera')
    const { lagring } = minne()
    sparaPacklage(lagring, 'a', 'planera', true)
    expect(valtLage(null, '', lasPacklage(lagring, 'a'), true)).toBe('planera')
  })

  it('är dags att packa från två dagar före till och med avresedagen', () => {
    expect(['2027-07-02', '2027-07-03', '2027-07-04', '2027-07-05', '2027-07-06'].map((idag) => dagsAttPacka('2027-07-05', idag))).toEqual([false, true, true, true, false])
    expect(dagsAttPacka(null, '2027-07-05')).toBe(false)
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

describe('packaText', () => {
  it('säger hur många saker som är kvar', () => {
    expect(packaText({ packat: 0, totalt: 19 })).toBe('Packa, 19 kvar')
    expect(packaText({ packat: 18, totalt: 19 })).toBe('Packa, 1 kvar')
  })
  it('säger klart när allt är packat, och inget antal när det inte finns något att packa', () => {
    expect(packaText({ packat: 19, totalt: 19 })).toBe('Packa, klart')
    expect(packaText({ packat: 0, totalt: 0 })).toBe('Packa')
  })
})
