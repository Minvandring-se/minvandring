import { describe, expect, it } from 'vitest'
import { forenklaMet, metAdress, sparasSekunder, tolkaPlats, USER_AGENT } from './met'

describe('platsen', () => {
  it('avrundas till två decimaler och kontrolleras', () => {
    expect(tolkaPlats(68.35842, 18.79361)).toEqual({ lat: 68.36, lon: 18.79 })
    expect(tolkaPlats('68.3', '18.7')).toEqual({ lat: 68.3, lon: 18.7 })
    expect(tolkaPlats(91, 18)).toBeNull()
    expect(tolkaPlats('x', 18)).toBeNull()
    expect(tolkaPlats(undefined, 18)).toBeNull()
    expect(metAdress({ lat: 68.36, lon: 18.79 })).toBe('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=68.36&lon=18.79')
  })

  it('säger vem appen är, som MET kräver', () => {
    expect(USER_AGENT).toMatch(/^MinVandring\/\d/)
    expect(USER_AGENT).toContain('@')
  })
})

describe('forenklaMet', () => {
  it('tar temperatur, vind, nederbörd och symbol för timmen och sex timmar', () => {
    const svar = {
      properties: {
        timeseries: [
          {
            time: '2027-08-03T10:00:00Z',
            data: {
              instant: { details: { air_temperature: 8.4, wind_speed: 5.1 } },
              next_1_hours: { summary: { symbol_code: 'rainshowers_day' }, details: { precipitation_amount: 0.4 } },
              next_6_hours: { summary: { symbol_code: 'rain' }, details: { precipitation_amount: 2.1 } },
            },
          },
          { time: '2027-08-12T12:00:00Z', data: { instant: { details: { air_temperature: 3 } } } },
          { data: {} },
        ],
      },
    }
    expect(forenklaMet(svar)).toEqual([
      { t: '2027-08-03T10:00:00Z', temp: 8.4, vind: 5.1, n1: 0.4, s1: 'rainshowers_day', n6: 2.1, s6: 'rain' },
      { t: '2027-08-12T12:00:00Z', temp: 3, vind: null, n1: null, s1: null, n6: null, s6: null },
    ])
    expect(forenklaMet(null)).toEqual([])
    expect(forenklaMet({ properties: {} })).toEqual([])
  })
})

describe('sparasSekunder', () => {
  it('följer METs Expires inom en minut och en timme', () => {
    const nu = Date.parse('2027-08-03T10:00:00Z')
    expect(sparasSekunder('Tue, 03 Aug 2027 10:20:00 GMT', nu)).toBe(1200)
    expect(sparasSekunder('Tue, 03 Aug 2027 12:00:00 GMT', nu)).toBe(3600)
    expect(sparasSekunder('Tue, 03 Aug 2027 09:00:00 GMT', nu)).toBe(60)
    expect(sparasSekunder(null, nu)).toBe(600)
  })
})
