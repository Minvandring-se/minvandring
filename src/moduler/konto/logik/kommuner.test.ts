import { describe, expect, it } from 'vitest'
import { KOMMUNER, LAN } from './kommunlista'
import { kommunMedKod, lanFor, sokKommuner } from './kommuner'

describe('kommunlistan från SCB', () => {
  it('har 290 kommuner och 21 län med unika koder', () => {
    expect(KOMMUNER).toHaveLength(290)
    expect(LAN).toHaveLength(21)
    expect(new Set(KOMMUNER.map((k) => k.kod)).size).toBe(290)
    expect(new Set(LAN.map((l) => l.kod)).size).toBe(21)
  })

  it('har fyrsiffriga kommunkoder och tvåsiffriga länskoder, och varje kommun ligger i ett län', () => {
    for (const k of KOMMUNER) expect(k.kod, k.namn).toMatch(/^[0-9]{4}$/)
    for (const l of LAN) expect(l.kod, l.namn).toMatch(/^[0-9]{2}$/)
    const lan = new Set(LAN.map((l) => l.kod))
    for (const k of KOMMUNER) expect(lan.has(k.kod.slice(0, 2)), k.namn).toBe(true)
  })
})

describe('sokKommuner', () => {
  it('ger Umeå först för "Um", utan hänsyn till stora och små bokstäver', () => {
    expect(sokKommuner('Um')[0].namn).toBe('Umeå')
    expect(sokKommuner('um')[0].namn).toBe('Umeå')
  })

  it('sätter samma namn först, sedan början av namnet, början av ett ord och sist resten', () => {
    expect(sokKommuner('Sala').map((k) => k.namn)[0]).toBe('Sala')
    expect(sokKommuner('sälen').map((k) => k.namn)).toEqual(['Malung-Sälen'])
    expect(sokKommuner('väsby').map((k) => k.namn)).toEqual(['Upplands Väsby'])
  })

  it('ger inget för tom text och högst max förslag', () => {
    expect(sokKommuner('  ')).toEqual([])
    expect(sokKommuner('a', 5)).toHaveLength(5)
  })
})

describe('kommunMedKod och lanFor', () => {
  it('ger kommunen och länet för en kod, och null för en kod som saknas', () => {
    const umea = kommunMedKod('2480')!
    expect(umea.namn).toBe('Umeå')
    expect(lanFor(umea)).toBe('Västerbottens län')
    expect(kommunMedKod('9999')).toBeNull()
    expect(kommunMedKod(null)).toBeNull()
  })
})
