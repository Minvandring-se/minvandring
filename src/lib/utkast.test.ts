import { afterEach, describe, expect, it } from 'vitest'
import { glomAllt, glomAndras, behallBara } from './utanNat'
import { glomMinnet, lasMinne, lasUtkast, skrivMinne, skrivUtkast, taBortUtkast, utkastnyckel } from './utkast'

function minne(full = false) {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (full) throw new Error('QuotaExceededError')
      m.set(k, v)
    },
    removeItem: (k: string) => void m.delete(k),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size
    },
  }
}
const text = (x: unknown): x is string => typeof x === 'string'
const mitt = utkastnyckel('jag', 'anteckning:ny:t1')

describe('utkast på telefonen', () => {
  it('ligger kvar tills det tas bort', () => {
    const l = minne()
    expect(skrivUtkast(l, mitt, 'Vadet är borta')).toBe(true)
    expect(lasUtkast(l, mitt, text)).toBe('Vadet är borta')
    taBortUtkast(l, mitt)
    expect(lasUtkast(l, mitt, text)).toBeNull()
  })

  it('säger att det inte är sparat när lagringen är full, avstängd eller ingen är inloggad', () => {
    expect(skrivUtkast(minne(true), mitt, 'a')).toBe(false)
    expect(skrivUtkast(null, mitt, 'a')).toBe(false)
    expect(skrivUtkast(minne(), utkastnyckel(null, 'x'), 'a')).toBe(false)
  })

  it('läses inte när innehållet är trasigt eller har en annan form', () => {
    const l = minne()
    l.setItem(mitt!, '{trasig')
    expect(lasUtkast(l, mitt, text)).toBeNull()
    skrivUtkast(l, mitt, { text: 'a' })
    expect(lasUtkast(l, mitt, text)).toBeNull()
  })

  it('raderas vid utloggning, för ett annat konto och aldrig av att turerna städas', () => {
    const l = minne()
    const annans = utkastnyckel('elis', 'anteckning:ny:t1')
    skrivUtkast(l, mitt, 'mitt')
    skrivUtkast(l, annans, 'annans')
    behallBara(l, 'jag', [], '2026-12-29')
    glomAndras(l, 'jag')
    expect([lasUtkast(l, mitt, text), lasUtkast(l, annans, text)]).toEqual(['mitt', null])
    glomAllt(l)
    expect(l.length).toBe(0)
  })
})

describe('formulär i minnet', () => {
  afterEach(glomMinnet)

  it('ligger kvar tills det är sparat eller slängt, och raderas vid utloggning', () => {
    skrivMinne('ny-tur:', '{"namn":"Sarek"}')
    expect(lasMinne('ny-tur:')).toEqual({ namn: 'Sarek' })
    skrivMinne('ny-tur:', null)
    expect(lasMinne('ny-tur:')).toBeNull()
    skrivMinne('ny-tur:', '1')
    glomAllt(null)
    expect(lasMinne('ny-tur:')).toBeNull()
  })
})
