import { describe, expect, it } from 'vitest'
import { butiksnamn } from './butiker'

describe('butiksnamn', () => {
  it('ger butikens namn för domänen och dess underdomäner', () => {
    expect(butiksnamn('https://handlaprivatkund.ica.se/produkt/1')).toBe('ICA')
    expect(butiksnamn('https://www.coop.se/handla/x')).toBe('Coop')
    expect(butiksnamn('https://www.hemkop.se/p')).toBe('Hemköp')
    expect(butiksnamn('willys.se')).toBe('Willys')
    expect(butiksnamn('https://www.mathem.se/se/products/1')).toBe('Mathem')
    expect(butiksnamn('https://axfood.se')).toBe('Axfood')
  })

  it('ger inget namn för okända butiker, liknande domäner och det som inte är en adress', () => {
    expect(butiksnamn('https://outnorth.se/p')).toBeNull()
    expect(butiksnamn('https://notica.se/')).toBeNull()
    expect(butiksnamn('inte en adress://')).toBeNull()
    expect(butiksnamn(null)).toBeNull()
  })
})
