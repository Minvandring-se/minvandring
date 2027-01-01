import { describe, expect, it } from 'vitest'
import { attVaga, skrivnaVikter, sparadeText, uppskattadeText, vaghjalp } from './fyllIVikter'
import type { ForradsProdukt, Forradssak } from '@/lib/typer'

const sak = (s: Partial<Forradssak> = {}): Forradssak => ({ id: 's', produkt_id: null, namn: 'Kåsa', kategori: 'kok', underkategori: 'kasa', antal: 1, vikt_g: null, typ: 'ryggsack', notering: null, ...s })
const uppskattad = (id: string, g: number, s: Partial<Forradssak> = {}) =>
  sak({ id, namn: id, vikt_g: g, produkt_id: 'p', produkter: { id: 'p', packvikt_g: g, kontrollerad: null, granskad: null, kalla_typ: 'butik' } as ForradsProdukt, ...s })

describe('attVaga', () => {
  it('tar sakerna utan vikt efter namn och de uppskattade med den tyngsta först, aldrig de säkra', () => {
    const r = attVaga([uppskattad('lätt', 100), sak({ id: 'b', namn: 'Ö' }), uppskattad('tung', 900), sak({ id: 'a', namn: 'A' }), sak({ id: 'k', vikt_g: 0 }), uppskattad('vägd', 500, { vagd_g: 500 })])
    expect(r.saknas.map((s) => s.id)).toEqual(['a', 'b'])
    expect(r.uppskattade.map((s) => s.id)).toEqual(['tung', 'lätt'])
  })
})

describe('vaghjalp', () => {
  it('säger vad katalogen har, och att man väger en eller ett par', () => {
    expect(vaghjalp(sak())).toBeNull()
    expect(vaghjalp(sak({ antal: 3 }))).toBe('Väg en, du har 3')
    expect(vaghjalp(sak({ underkategori: 'stavar', antal: 2 }))).toBe('Väg ett par')
    expect(vaghjalp(uppskattad('x', 430))).toBe('Katalogen säger 430 g')
  })
})

describe('skrivnaVikter', () => {
  const saker = [sak({ id: 'a' }), sak({ id: 'b' }), sak({ id: 'c' })]
  it('tolkar gram och kilo, hoppar över tomma och räknar 0 g som en vikt', () => {
    const r = skrivnaVikter(saker, { a: '1,2 kg', b: ' ', c: '0' })
    expect(r.vikter.map((v) => [v.sak.id, v.g])).toEqual([['a', 1200], ['c', 0]])
    expect(r.fel).toBe(false)
  })
  it('säger till om ett fält är fel, och tar aldrig med det', () => {
    expect(skrivnaVikter(saker, { a: 'tung', b: '50' })).toMatchObject({ fel: true, vikter: [{ g: 50 }] })
  })
})

it('texterna har rätt numerus', () => {
  expect([sparadeText(1), sparadeText(2), uppskattadeText(1), uppskattadeText(3)]).toEqual(['1 vikt sparad.', '2 vikter sparade.', '1 uppskattad vikt', '3 uppskattade vikter'])
})
