import { describe, expect, it } from 'vitest'
import { medDatum, tolkaNar, tolkaNyTur, forstaSidan, turnamn } from './nytur'

const tomt = { avresa: '', hemkomst: '', dagar: '' }

describe('ny tur', () => {
  it('kräver ett namn på högst 80 tecken, utan mellanslag runt om', () => {
    expect(tolkaNyTur('  ', tomt)).toEqual({ ok: false, falt: 'namn', fel: 'Skriv vad turen heter.' })
    expect(tolkaNyTur('a'.repeat(81), tomt)).toMatchObject({ ok: false, falt: 'namn' })
    expect(tolkaNyTur(' Sarek 2027 ', tomt)).toEqual({ ok: true, rad: { namn: 'Sarek 2027', avresa: null, hemkomst: null, reservdagar: 0 } })
  })

  it('räknar vandringsdagarna från datumen när antalet är tomt, båda dagarna inräknade', () => {
    expect(tolkaNyTur('Sarek', { ...tomt, avresa: '2027-08-12', hemkomst: '2027-08-18' })).toEqual({
      ok: true,
      rad: { namn: 'Sarek', avresa: '2027-08-12', hemkomst: '2027-08-18', dagar: 7, reservdagar: 0 },
    })
    expect(tolkaNyTur('Dagstur', { ...tomt, avresa: '2027-08-12', hemkomst: '2027-08-12' })).toMatchObject({ ok: true, rad: { dagar: 1 } })
  })

  it('godtar datum och färre vandringsdagar samtidigt', () => {
    expect(tolkaNyTur('Sarek', { avresa: '2027-08-12', hemkomst: '2027-08-16', dagar: '3' })).toEqual({
      ok: true,
      rad: { namn: 'Sarek', avresa: '2027-08-12', hemkomst: '2027-08-16', dagar: 3, reservdagar: 0 },
    })
    expect(tolkaNyTur('Sarek', { avresa: '2027-08-12', hemkomst: '2027-08-16', dagar: '5' })).toMatchObject({ ok: true, rad: { dagar: 5 } })
  })

  it('stoppar fler vandringsdagar än resans dagar', () => {
    expect(tolkaNar({ avresa: '2027-08-12', hemkomst: '2027-08-16', dagar: '6' })).toEqual({ ok: false, falt: 'dagar', fel: 'Vandringsdagarna kan inte vara fler än resans 5 dagar.' })
    expect(tolkaNar({ avresa: '2027-08-12', hemkomst: '2027-08-12', dagar: '2' })).toEqual({ ok: false, falt: 'dagar', fel: 'Vandringsdagarna kan inte vara fler än resans 1 dag.' })
  })

  it('godtar ett datum utan det andra, med eller utan dagar', () => {
    expect(tolkaNyTur('Sarek', { ...tomt, avresa: '2027-08-12' })).toEqual({ ok: true, rad: { namn: 'Sarek', avresa: '2027-08-12', hemkomst: null, reservdagar: 0 } })
    expect(tolkaNyTur('Sarek', { ...tomt, hemkomst: '2027-08-18' })).toEqual({ ok: true, rad: { namn: 'Sarek', avresa: null, hemkomst: '2027-08-18', reservdagar: 0 } })
    expect(tolkaNyTur('Sarek', { avresa: '2027-08-12', hemkomst: '', dagar: '4' })).toEqual({ ok: true, rad: { namn: 'Sarek', avresa: '2027-08-12', hemkomst: null, dagar: 4, reservdagar: 0 } })
  })

  it('stoppar hemkomst före avresan och turer över 30 dagar, som databasen', () => {
    expect(tolkaNyTur('Sarek', { ...tomt, avresa: '2027-08-18', hemkomst: '2027-08-12' })).toEqual({ ok: false, falt: 'datum', fel: 'Hemkomsten kan inte vara före avresan.' })
    expect(tolkaNyTur('Lång', { ...tomt, avresa: '2027-07-01', hemkomst: '2027-07-30' })).toMatchObject({ ok: true, rad: { dagar: 30 } })
    expect(tolkaNyTur('För lång', { ...tomt, avresa: '2027-07-01', hemkomst: '2027-07-31' })).toEqual({ ok: false, falt: 'datum', fel: 'En tur kan vara högst 30 dagar.' })
  })

  it('godtar antal dagar utan datum, 1 till 30 eller tomt', () => {
    expect(tolkaNyTur('Sarek', { ...tomt, dagar: '6' })).toEqual({ ok: true, rad: { namn: 'Sarek', avresa: null, hemkomst: null, dagar: 6, reservdagar: 0 } })
    expect(tolkaNyTur('Sarek', { ...tomt, dagar: ' 30 ' })).toMatchObject({ ok: true, rad: { dagar: 30 } })
    for (const fel of ['0', '31', '2.5', '-1', 'tre']) expect(tolkaNyTur('Sarek', { ...tomt, dagar: fel })).toEqual({ ok: false, falt: 'dagar', fel: 'Ange 1 till 30 vandringsdagar.' })
  })

  it('börjar med 0 reservdagar och platsen som destination', () => {
    expect(tolkaNyTur('Sarek', tomt, { sort: 'plats', namn: 'Kvikkjokk', var: 'Norrbottens län' })).toMatchObject({ ok: true, rad: { reservdagar: 0, destination: 'Kvikkjokk' } })
  })

  it('ger turen namn efter platsen och året', () => {
    expect(turnamn(null, '2027-07-05')).toBe('')
    expect(turnamn({ namn: 'Jämtlandstriangeln' }, '')).toBe('Jämtlandstriangeln')
    expect(turnamn({ namn: 'Jämtlandstriangeln' }, '2027-07-05')).toBe('Jämtlandstriangeln 2027')
    expect(turnamn({ namn: 'x'.repeat(90) }, '2027-07-05')).toHaveLength(80)
  })

  it('öppnar leden direkt, etapperna för en plats och annars översikten', () => {
    expect(forstaSidan('t1', { sort: 'led', namn: 'Höga Kusten-leden', var: 'Sverige' })).toBe('/tur/t1/etapper?led=H%C3%B6ga%20Kusten-leden')
    expect(forstaSidan('t1', { sort: 'plats', namn: 'Kvikkjokk', var: '' })).toBe('/tur/t1/etapper')
    expect(forstaSidan('t1', null)).toBe('/tur/t1')
    expect(forstaSidan('t1', { sort: 'led', namn: 'Kungsleden', var: '', fran: 'Saltoluokta', till: 'Kvikkjokk' })).toBe('/tur/t1/etapper?led=Kungsleden%7CSaltoluokta%7CKvikkjokk')
  })

  it('fyller i vandringsdagarna från datumen och följer med när de ändras', () => {
    const start = medDatum(tomt, { avresa: '2027-07-05' }, false)
    expect(start.dagar).toBe('')
    const hel = medDatum(start, { hemkomst: '2027-07-10' }, false)
    expect(hel).toEqual({ avresa: '2027-07-05', hemkomst: '2027-07-10', dagar: '6' })
    expect(medDatum(hel, { hemkomst: '2027-07-12' }, false).dagar).toBe('8')
    expect(medDatum(hel, { hemkomst: '' }, false).dagar).toBe('')
    expect(medDatum(hel, { hemkomst: '2027-09-10' }, false).dagar).toBe('')
  })

  it('ändrar aldrig vandringsdagar man har skrivit själv', () => {
    expect(medDatum({ avresa: '2027-07-05', hemkomst: '2027-07-10', dagar: '4' }, { hemkomst: '2027-07-12' }, true).dagar).toBe('4')
  })
})
