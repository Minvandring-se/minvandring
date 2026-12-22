import { describe, expect, it } from 'vitest'
import { dagarMellan, dagensDatum, datumText, dagarFran, KORTA_MANADER, laggTillDagar, MANADER, klockslag } from './datum'

describe('dagarMellan', () => {
  it('räknar båda dagarna', () => {
    expect(dagarMellan('2027-07-10', '2027-07-15')).toBe(6)
    expect(dagarMellan('2027-07-10', '2027-07-10')).toBe(1)
  })

  it('klarar månadsskifte', () => {
    expect(dagarMellan('2027-07-30', '2027-08-02')).toBe(4)
  })

  it('ger null när ett datum saknas eller hemkomsten är före avresan', () => {
    expect(dagarMellan('2027-07-10', null)).toBeNull()
    expect(dagarMellan('2027-07-15', '2027-07-10')).toBeNull()
  })
})

describe('datumText', () => {
  it('skriver datumet på svenska', () => {
    expect(datumText('2027-07-10')).toBe('10 juli 2027')
    expect(datumText(null)).toBe('')
  })
})

describe('dagensDatum', () => {
  it('ger veckodag och datum, med dag 1 som avresedagen', () => {
    expect(dagensDatum('2026-12-04', 1)).toBe('fredag 4 december')
    expect(dagensDatum('2026-12-04', 3)).toBe('söndag 6 december')
  })

  it('går över månads- och årsskiften', () => {
    expect(dagensDatum('2026-12-31', 2)).toBe('fredag 1 januari')
  })

  it('är null utan avresa eller med en dag före turen', () => {
    expect(dagensDatum(null, 1)).toBeNull()
    expect(dagensDatum('2026-12-04', 0)).toBeNull()
    expect(dagensDatum('inte ett datum', 1)).toBeNull()
  })
})

describe('månader och dagar', () => {
  it('har tolv månader, och skriver ut mars, juni och juli i den korta formen', () => {
    expect(MANADER).toHaveLength(12)
    expect(KORTA_MANADER).toHaveLength(12)
    expect([KORTA_MANADER[2], KORTA_MANADER[5], KORTA_MANADER[6], KORTA_MANADER[7]]).toEqual(['mars', 'juni', 'juli', 'aug'])
  })

  it('räknar kalenderdagar mellan två datum, också över månads- och årsskiften', () => {
    expect(dagarFran('2027-07-10', '2027-07-10')).toBe(0)
    expect(dagarFran('2027-07-30', '2027-08-02')).toBe(3)
    expect(dagarFran('2027-08-02', '2027-07-30')).toBe(-3)
    expect(dagarFran('2026-12-31', '2027-01-01')).toBe(1)
    // Över sommartiden räknas det fortfarande i hela dagar.
    expect(dagarFran('2027-03-27', '2027-03-29')).toBe(2)
  })

  it('lägger till och drar ifrån dagar', () => {
    expect(laggTillDagar('2027-07-30', 3)).toBe('2027-08-02')
    expect(laggTillDagar('2027-01-01', -1)).toBe('2026-12-31')
    expect(laggTillDagar('2028-02-28', 1)).toBe('2028-02-29')
  })
})

describe('klockslag', () => {
  const nu = new Date(2026, 11, 22, 12, 0)
  it('säger i dag eller datumet, med tid', () => {
    expect(klockslag(new Date(2026, 11, 22, 9, 4).toISOString(), nu)).toBe('i dag kl. 09.04')
    expect(klockslag(new Date(2026, 11, 20, 18, 2).toISOString(), nu)).toBe('20 december kl. 18.02')
  })
})
