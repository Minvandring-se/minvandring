import { describe, expect, it } from 'vitest'
import { forstaTraff, nominatimAdress, tolkaFraga, USER_AGENT } from './sok'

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
    expect(Object.fromEntries(a.searchParams)).toEqual({ q: 'Nynäshamn', format: 'jsonv2', limit: '1', countrycodes: 'se,no,fi,dk', 'accept-language': 'sv' })
    expect(USER_AGENT).toMatch(/^MinVandring\/\d/)
  })

  it('läser första träffen', () => {
    expect(forstaTraff([{ lat: '58.9034567', lon: '17.9478912', name: 'Nynäshamn', display_name: 'Nynäshamn, Stockholms län, Sverige' }])).toEqual({
      lat: 58.90346,
      lon: 17.94789,
      namn: 'Nynäshamn',
    })
    expect(forstaTraff([{ lat: '68.35', lon: '18.79', display_name: 'Abisko, Kiruna kommun' }])).toEqual({ lat: 68.35, lon: 18.79, namn: 'Abisko' })
    expect(forstaTraff([])).toBeNull()
    expect(forstaTraff([{ lat: 'x', lon: '1' }])).toBeNull()
    expect(forstaTraff({})).toBeNull()
  })
})
