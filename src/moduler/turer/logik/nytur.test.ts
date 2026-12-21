import { describe, expect, it } from 'vitest'
import { tolkaNar, tolkaNyTur } from './nytur'

const tomt = { avresa: '', hemkomst: '', dagar: '' }

describe('ny tur', () => {
  it('kräver ett namn på högst 80 tecken, utan mellanslag runt om', () => {
    expect(tolkaNyTur('  ', tomt)).toEqual({ ok: false, falt: 'namn', fel: 'Skriv vad turen heter.' })
    expect(tolkaNyTur('a'.repeat(81), tomt)).toMatchObject({ ok: false, falt: 'namn' })
    expect(tolkaNyTur(' Sarek 2027 ', tomt)).toEqual({ ok: true, rad: { namn: 'Sarek 2027', avresa: null, hemkomst: null } })
  })

  it('räknar vandringsdagarna från datumen när antalet är tomt, båda dagarna inräknade', () => {
    expect(tolkaNyTur('Sarek', { ...tomt, avresa: '2027-08-12', hemkomst: '2027-08-18' })).toEqual({
      ok: true,
      rad: { namn: 'Sarek', avresa: '2027-08-12', hemkomst: '2027-08-18', dagar: 7 },
    })
    expect(tolkaNyTur('Dagstur', { ...tomt, avresa: '2027-08-12', hemkomst: '2027-08-12' })).toMatchObject({ ok: true, rad: { dagar: 1 } })
  })

  it('godtar datum och färre vandringsdagar samtidigt', () => {
    expect(tolkaNyTur('Sarek', { avresa: '2027-08-12', hemkomst: '2027-08-16', dagar: '3' })).toEqual({
      ok: true,
      rad: { namn: 'Sarek', avresa: '2027-08-12', hemkomst: '2027-08-16', dagar: 3 },
    })
    expect(tolkaNyTur('Sarek', { avresa: '2027-08-12', hemkomst: '2027-08-16', dagar: '5' })).toMatchObject({ ok: true, rad: { dagar: 5 } })
  })

  it('stoppar fler vandringsdagar än resans dagar', () => {
    expect(tolkaNar({ avresa: '2027-08-12', hemkomst: '2027-08-16', dagar: '6' })).toEqual({ ok: false, falt: 'dagar', fel: 'Vandringsdagarna kan inte vara fler än resans 5 dagar.' })
    expect(tolkaNar({ avresa: '2027-08-12', hemkomst: '2027-08-12', dagar: '2' })).toEqual({ ok: false, falt: 'dagar', fel: 'Vandringsdagarna kan inte vara fler än resans 1 dag.' })
  })

  it('godtar ett datum utan det andra, med eller utan dagar', () => {
    expect(tolkaNyTur('Sarek', { ...tomt, avresa: '2027-08-12' })).toEqual({ ok: true, rad: { namn: 'Sarek', avresa: '2027-08-12', hemkomst: null } })
    expect(tolkaNyTur('Sarek', { ...tomt, hemkomst: '2027-08-18' })).toEqual({ ok: true, rad: { namn: 'Sarek', avresa: null, hemkomst: '2027-08-18' } })
    expect(tolkaNyTur('Sarek', { avresa: '2027-08-12', hemkomst: '', dagar: '4' })).toEqual({ ok: true, rad: { namn: 'Sarek', avresa: '2027-08-12', hemkomst: null, dagar: 4 } })
  })

  it('stoppar hemkomst före avresan och turer över 30 dagar, som databasen', () => {
    expect(tolkaNyTur('Sarek', { ...tomt, avresa: '2027-08-18', hemkomst: '2027-08-12' })).toEqual({ ok: false, falt: 'datum', fel: 'Hemkomsten kan inte vara före avresan.' })
    expect(tolkaNyTur('Lång', { ...tomt, avresa: '2027-07-01', hemkomst: '2027-07-30' })).toMatchObject({ ok: true, rad: { dagar: 30 } })
    expect(tolkaNyTur('För lång', { ...tomt, avresa: '2027-07-01', hemkomst: '2027-07-31' })).toEqual({ ok: false, falt: 'datum', fel: 'En tur kan vara högst 30 dagar.' })
  })

  it('godtar antal dagar utan datum, 1 till 30 eller tomt', () => {
    expect(tolkaNyTur('Sarek', { ...tomt, dagar: '6' })).toEqual({ ok: true, rad: { namn: 'Sarek', avresa: null, hemkomst: null, dagar: 6 } })
    expect(tolkaNyTur('Sarek', { ...tomt, dagar: ' 30 ' })).toMatchObject({ ok: true, rad: { dagar: 30 } })
    for (const fel of ['0', '31', '2.5', '-1', 'tre']) expect(tolkaNyTur('Sarek', { ...tomt, dagar: fel })).toEqual({ ok: false, falt: 'dagar', fel: 'Ange 1 till 30 vandringsdagar.' })
  })
})
