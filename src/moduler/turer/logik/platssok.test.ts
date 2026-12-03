import { describe, expect, it } from 'vitest'
import { forstaTraff, nominatimAdress, tolkaFraga, traffar } from './platssok'

describe('platssök', () => {
  it('tar en rimlig fråga', () => {
    expect(tolkaFraga('  Nynäshamn  ')).toBe('Nynäshamn')
    expect(tolkaFraga('Abisko   turiststation')).toBe('Abisko turiststation')
    expect(tolkaFraga('x')).toBeNull()
    expect(tolkaFraga('x'.repeat(101))).toBeNull()
    expect(tolkaFraga(42)).toBeNull()
  })

  it('frågar Nominatim om Norden, på svenska och efter en träff', () => {
    const a = new URL(nominatimAdress('Nynäshamn'))
    expect(a.host).toBe('nominatim.openstreetmap.org')
    expect(Object.fromEntries(a.searchParams)).toEqual({ q: 'Nynäshamn', format: 'jsonv2', limit: '1', countrycodes: 'se,no,fi,dk', 'accept-language': 'sv', addressdetails: '1' })
    expect(new URL(nominatimAdress('Nynäshamn', 5)).searchParams.get('limit')).toBe('5')
  })

  it('läser första träffen', () => {
    expect(forstaTraff([{ lat: '58.9034567', lon: '17.9478912', name: 'Nynäshamn', display_name: 'Nynäshamn, Stockholms län, Sverige' }])).toEqual({
      lat: 58.90346,
      lon: 17.94789,
      namn: 'Nynäshamn',
      lan: '',
    })
    expect(forstaTraff([{ lat: '68.35', lon: '18.79', display_name: 'Abisko, Kiruna kommun' }])).toEqual({ lat: 68.35, lon: 18.79, namn: 'Abisko', lan: '' })
    expect(forstaTraff([])).toBeNull()
    expect(forstaTraff([{ lat: 'x', lon: '1' }])).toBeNull()
    expect(forstaTraff({})).toBeNull()
  })
})

describe('traffar', () => {
  it('ger namn och län, annars landet, och visar samma ort i samma län en gång', () => {
    const svar = [
      { lat: '58.9', lon: '17.9', name: 'Nynäshamn', address: { state: 'Stockholms län', country: 'Sverige' } },
      { lat: '58.91', lon: '17.95', name: 'Nynäshamn', address: { state: 'Stockholms län' } },
      { lat: '68.4', lon: '17.4', name: 'Narvik', address: { state: 'Nordland', county: 'x' } },
      { lat: '60', lon: '25', name: 'Borgå', address: { country: 'Finland' } },
      { lat: 'x', lon: '1', name: 'Fel' },
    ]
    expect(traffar(svar)).toEqual([
      { lat: 58.9, lon: 17.9, namn: 'Nynäshamn', lan: 'Stockholms län' },
      { lat: 68.4, lon: 17.4, namn: 'Narvik', lan: 'Nordland' },
      { lat: 60, lon: 25, namn: 'Borgå', lan: 'Finland' },
    ])
    expect(traffar(null)).toEqual([])
  })
})
