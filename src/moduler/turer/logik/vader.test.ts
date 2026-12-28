import { dagslinjer } from '@/moduler/turer/logik/karta'
import { describe, expect, it } from 'vitest'
import { dagsvader, svenskTid, symbolText, vaderdagar, type Prognospunkt } from './vader'

const punkt = (t: string, o: Partial<Prognospunkt> = {}): Prognospunkt => ({ t, temp: null, vind: null, n1: null, s1: null, n6: null, s6: null, ...o })

describe('svenskTid', () => {
  it('räknar i svensk tid, med sommartid', () => {
    expect(svenskTid('2027-08-03T22:30:00Z')).toEqual(['2027-08-04', 0])
    expect(svenskTid('2027-01-10T12:00:00Z')).toEqual(['2027-01-10', 13])
  })
})

describe('dagsvader', () => {
  it('ger lägsta och högsta temperatur, nederbörd, vind och symbolen mitt på dagen', () => {
    const p = [
      punkt('2027-08-02T22:00:00Z', { temp: 20 }), // 3 augusti kl. 00 i svensk tid
      punkt('2027-08-03T04:00:00Z', { temp: 3.6, vind: 2, n1: 0, s1: 'cloudy' }),
      punkt('2027-08-03T10:00:00Z', { temp: 9.4, vind: 7.6, n1: 1.2, s1: 'rainshowers_day' }),
      punkt('2027-08-03T16:00:00Z', { temp: 7, vind: 4, n1: 0.5, s1: 'rain' }),
      punkt('2027-08-04T10:00:00Z', { temp: 30 }),
    ]
    expect(dagsvader(p, '2027-08-03')).toEqual({ min: 4, max: 20, nederbord: 1.7, vind: 8, symbol: 'rainshowers' })
  })

  it('använder sextimmarsvärden där timvärden saknas', () => {
    const p = [punkt('2027-08-09T04:00:00Z', { temp: 2, n6: 1.5, s6: 'snow' }), punkt('2027-08-09T10:00:00Z', { temp: 5, n6: 0.5, s6: 'cloudy' })]
    expect(dagsvader(p, '2027-08-09')).toEqual({ min: 2, max: 5, nederbord: 2, vind: null, symbol: 'cloudy' })
  })

  it('saknas när prognosen inte når dagen', () => {
    expect(dagsvader([punkt('2027-08-03T10:00:00Z', { temp: 5 })], '2027-08-20')).toBeNull()
  })
})

describe('symbolText', () => {
  it('översätter METs symboler och åska', () => {
    expect(symbolText('partlycloudy')).toBe('Växlande molnighet')
    expect(symbolText('heavyrainshowersandthunder')).toBe('Kraftiga regnskurar och åska')
    expect(symbolText('nytt')).toBeNull()
    expect(symbolText(null)).toBeNull()
  })
})

describe('vaderdagar', () => {
  const etapp = (dag: number, linje: [number, number][] | null, natt: string | null) =>
    ({ id: `e${dag}`, tur_id: 't', dag, fran: null, till: 'Till', km: null, natt, boende: null, bokad: false, notering: null, linje }) as never
  const dagar = [
    { dag: 1, etapp: etapp(1, [[18.79, 68.35], [18.59, 68.29]], 'Abiskojaure'), efterTuren: false },
    { dag: 2, etapp: etapp(2, null, null), efterTuren: false },
    { dag: 3, etapp: null, efterTuren: false },
    { dag: 4, etapp: null, efterTuren: true },
  ]

  it('tar dagarna inom prognosen med platsen där ni sover', () => {
    expect(vaderdagar('2027-08-01', dagar, dagslinjer(dagar), '2027-07-25')).toEqual([
      { dag: 1, datum: '2027-08-01', plats: [18.59, 68.29], platsnamn: 'Abiskojaure' },
      { dag: 2, datum: '2027-08-02', plats: null, platsnamn: 'Till' },
      { dag: 3, datum: '2027-08-03', plats: null, platsnamn: null },
    ].filter((d) => d.datum <= '2027-08-03'))
  })

  it('hoppar över dagar som har varit och dagar bortom prognosen', () => {
    expect(vaderdagar('2027-08-01', dagar, dagslinjer(dagar), '2027-08-02').map((d) => d.dag)).toEqual([2, 3])
    expect(vaderdagar('2027-08-01', dagar, dagslinjer(dagar), '2027-07-20')).toEqual([])
    expect(vaderdagar(null, dagar, [], '2027-07-31')).toEqual([])
  })
})
