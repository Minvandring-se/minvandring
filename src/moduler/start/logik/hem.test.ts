import { describe, expect, it } from 'vitest'
import { fornamn, hemruta, veckans, veckonummer } from './hem'

describe('rutan på Hem', () => {
  const tur = (avresa: string | null) => ({ namn: 'Halvön', avresa })
  it('räknar ner till nästa tur och öppnar den', () => {
    expect(hemruta(tur('2027-02-11'), null, '2027-01-01')).toEqual({ rad: '41 dagar till', stort: 'Halvön', till: 'turen' })
    expect(hemruta(tur('2027-01-02'), null, '2027-01-01').rad).toBe('1 dag till')
    expect(hemruta(tur('2027-01-01'), null, '2027-01-01').rad).toBe('I dag börjar')
    expect(hemruta(tur('2026-12-30'), null, '2027-01-01').rad).toBe('Pågår nu')
    expect(hemruta(tur(null), null, '2027-01-01').rad).toBe('Inget datum än')
  })
  it('leder till Ny tur när ingen tur är på gång', () => {
    expect(hemruta(null, { namn: 'Halvön' }, '2027-01-01')).toEqual({ rad: 'Halvön är avklarad', stort: 'Vart går du nästa gång?', till: 'ny' })
    expect(hemruta(null, null, '2027-01-01')).toEqual({ rad: 'Kul att du är här', stort: 'Planera din första vandring', till: 'ny' })
  })
})

describe('veckans led och recept', () => {
  it('räknar veckan enligt ISO 8601', () => {
    expect(veckonummer('2026-11-26')).toBe(48)
    expect(veckonummer('2027-01-01')).toBe(53)
    expect(veckonummer('2027-01-04')).toBe(1)
  })
  it('är samma hela veckan och byts nästa vecka', () => {
    const lista = ['a', 'b', 'c']
    expect(veckans(lista, '2026-11-23')).toBe(veckans(lista, '2026-11-29'))
    expect(veckans(lista, '2026-11-30')).not.toBe(veckans(lista, '2026-11-29'))
    expect(veckans([], '2026-11-23')).toBeNull()
  })
})

it('tar förnamnet ur namnet', () => {
  expect(fornamn('  Oscar Edmelin ')).toBe('Oscar')
  expect(fornamn('')).toBe('')
})
