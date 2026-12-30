import { describe, expect, it } from 'vitest'
import { kostinfoForVara, rangordnaVaror, varumonster, varunamnFor, visningsnamn } from './varukatalog'

const v = (marke: string, namn: string) => ({ marke, namn })

describe('varunamnFor', () => {
  it('är märke och namn, högst 80 tecken', () => {
    expect(varunamnFor(v('Polarbröd', 'Sarek 375 g'))).toBe('Polarbröd Sarek 375 g')
    expect(varunamnFor(v('M', 'x'.repeat(100))).length).toBe(80)
  })
})

describe('kostinfoForVara', () => {
  it('tar allergener, spår och kostval, och okänt stannar okänt', () => {
    expect(kostinfoForVara({ vegetarisk: true, vegansk: null, glutenfri: false, laktosfri: true, allergener: null, spar: ['notter'], fler_allergener: ['bovete'] })).toEqual({
      vegetarisk: true,
      vegansk: null,
      glutenfri: false,
      laktosfri: true,
      allergener: null,
      spar: ['notter'],
      fler_allergener: ['bovete'],
    })
  })
})

describe('rangordnaVaror', () => {
  const kandidater = [v('Wasa', 'Husman knäckebröd'), v('Polarbröd', 'Sarek 375 g'), v('Polarbröd', 'Sarek 422 g'), v('Leksands', 'Knäcke runda')]

  it('kräver alla ord i märke eller namn, och sätter det som börjar med sökningen först', () => {
    expect(rangordnaVaror(kandidater, 'sarek').map((k) => k.namn)).toEqual(['Sarek 375 g', 'Sarek 422 g'])
    expect(rangordnaVaror(kandidater, 'polarbröd 422').map((k) => k.namn)).toEqual(['Sarek 422 g'])
    expect(rangordnaVaror(kandidater, 'knäcke').map((k) => k.marke)).toEqual(['Leksands', 'Wasa'])
    expect(rangordnaVaror(kandidater, '')).toEqual([])
  })
})

describe('varumonster', () => {
  it('är det längsta ordet, och tomt för kort sökning', () => {
    expect(varumonster('wasa knäckebröd')).toBe('knäckebröd')
    expect(varumonster('a')).toBeNull()
  })
})

describe('visningsnamn', () => {
  it('visar märke, namn och storlek med komma emellan', () => {
    expect(visningsnamn({ marke: 'Estrella', namn: 'Ostbåge XL Cheddar 210 g', forpackning_g: 210 })).toBe('Estrella Ostbåge XL Cheddar, 210 g')
    expect(visningsnamn({ marke: 'Cloetta', namn: 'Kexchoklad 8 x 60 g', forpackning_g: 480 })).toBe('Cloetta Kexchoklad, 8 x 60 g')
    expect(visningsnamn({ marke: 'Sun-Maid', namn: 'Soltorkade russin 6 x 42,5 g', forpackning_g: 255 })).toBe('Sun-Maid Soltorkade russin, 6 x 42,5 g')
    expect(visningsnamn({ marke: 'Schär', namn: 'Maxi Break', forpackning_g: 38 })).toBe('Schär Maxi Break, 38 g')
  })
})
