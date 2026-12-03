import { describe, expect, it } from 'vitest'
import { forstaTraff, photonAdress, tolkaFraga, traffar } from './platssok'

const traff = (lon: unknown, lat: unknown, properties: Record<string, unknown>) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties })

describe('platssök', () => {
  it('tar en rimlig fråga', () => {
    expect(tolkaFraga('  Nynäshamn  ')).toBe('Nynäshamn')
    expect(tolkaFraga('Abisko   turiststation')).toBe('Abisko turiststation')
    expect(tolkaFraga('x')).toBeNull()
    expect(tolkaFraga('x'.repeat(101))).toBeNull()
    expect(tolkaFraga(42)).toBeNull()
  })

  it('frågar Photon om Norden, utan språk och inget annat', () => {
    const a = new URL(photonAdress('Nynäshamn'))
    expect(a.origin).toBe('https://photon.komoot.io')
    expect(a.pathname).toBe('/api/')
    expect(Object.fromEntries(a.searchParams)).toEqual({ q: 'Nynäshamn', limit: '1', bbox: '4,54.5,31.7,71.3' })
    expect(new URL(photonAdress('Nynäshamn', 5)).searchParams.get('limit')).toBe('5')
  })

  it('läser första träffen', () => {
    expect(forstaTraff({ features: [traff(17.9478912, 58.9034567, { name: 'Nynäshamn', countrycode: 'SE' })] })).toEqual({
      lat: 58.90346,
      lon: 17.94789,
      namn: 'Nynäshamn',
      lan: '',
    })
    expect(forstaTraff({ features: [] })).toBeNull()
    expect(forstaTraff({ features: [traff('x', 1, { name: 'Fel' })] })).toBeNull()
    expect(forstaTraff([])).toBeNull()
    expect(forstaTraff(null)).toBeNull()
  })
})

describe('traffar', () => {
  it('ger namn och län, annars landet, och visar samma ort i samma län en gång', () => {
    const svar = {
      features: [
        traff(17.9, 58.9, { name: 'Nynäshamn', state: 'Stockholms län', country: 'Sverige', countrycode: 'SE' }),
        traff(17.95, 58.91, { name: 'Nynäshamn', state: 'Stockholms län', countrycode: 'SE' }),
        traff(17.4, 68.4, { name: 'Narvik', state: 'Nordland', county: 'x', countrycode: 'NO' }),
        traff(25, 60, { name: 'Borgå', country: 'Finland', countrycode: 'FI' }),
        traff(18.8, 68.35, { street: 'Abiskovägen', countrycode: 'SE' }),
        traff(1, 'x', { name: 'Fel' }),
        traff(16, 60, { countrycode: 'SE' }),
      ],
    }
    expect(traffar(svar)).toEqual([
      { lat: 58.9, lon: 17.9, namn: 'Nynäshamn', lan: 'Stockholms län' },
      { lat: 68.4, lon: 17.4, namn: 'Narvik', lan: 'Nordland' },
      { lat: 60, lon: 25, namn: 'Borgå', lan: 'Finland' },
      { lat: 68.35, lon: 18.8, namn: 'Abiskovägen', lan: '' },
    ])
  })

  it('hoppar över träffar utanför Norden', () => {
    expect(traffar({ features: [traff(24.7, 59.4, { name: 'Tallinn', countrycode: 'EE' }), traff(10.7, 59.9, { name: 'Oslo', countrycode: 'no' })] })).toEqual([
      { lat: 59.9, lon: 10.7, namn: 'Oslo', lan: '' },
    ])
  })
})
