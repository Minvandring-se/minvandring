import { describe, expect, it } from 'vitest'
import { bildIndex, finnsHos, kortVid, skaStangas, utgangsram, visasDarManStar } from './detaljvy'

describe('utgangsram', () => {
  it('låter arket glida ner, panelen ut åt höger och rutan i mitten tonas bort', () => {
    expect(utgangsram('ner').at(-1)).toEqual({ transform: 'translateY(100%)' })
    expect(utgangsram('hoger').at(-1)).toEqual({ transform: 'translateX(calc(100% + 0.75rem))' })
    expect(utgangsram('tona').at(-1)).toMatchObject({ opacity: 0 })
  })
})

describe('skaStangas', () => {
  it('stänger efter ett långt drag nedåt', () => {
    expect(skaStangas(130, 800, 0.1)).toBe(true)
    expect(skaStangas(100, 800, 0.1)).toBe(false)
  })

  it('räknar en fjärdedel av ett lågt ark', () => {
    expect(skaStangas(80, 300, 0)).toBe(true)
    expect(skaStangas(70, 300, 0)).toBe(false)
  })

  it('stänger efter ett kort men snabbt drag', () => {
    expect(skaStangas(50, 800, 0.8)).toBe(true)
    expect(skaStangas(30, 800, 0.8)).toBe(false)
  })

  it('stänger aldrig efter ett drag uppåt eller inget drag', () => {
    expect(skaStangas(0, 800, 2)).toBe(false)
    expect(skaStangas(-200, 800, 2)).toBe(false)
  })
})

describe('bildIndex', () => {
  it('räknar bilden från scrollen', () => {
    expect(bildIndex(0, 390, 3)).toBe(0)
    expect(bildIndex(390, 390, 3)).toBe(1)
    expect(bildIndex(600, 390, 3)).toBe(2)
  })

  it('stannar inom bilderna', () => {
    expect(bildIndex(5000, 390, 3)).toBe(2)
    expect(bildIndex(-40, 390, 3)).toBe(0)
  })

  it('är noll med en bild eller ingen bredd', () => {
    expect(bildIndex(390, 390, 1)).toBe(0)
    expect(bildIndex(390, 0, 3)).toBe(0)
  })
})

describe('kortVid', () => {
  const rutor = [
    { id: 'a', vanster: 0, topp: 0, hoger: 100, botten: 100 },
    { id: 'b', vanster: 120, topp: 0, hoger: 220, botten: 100 },
  ]

  it('hittar kortet under punkten', () => {
    expect(kortVid(rutor, 50, 50)).toBe('a')
    expect(kortVid(rutor, 150, 10)).toBe('b')
  })

  it('är null mellan korten', () => {
    expect(kortVid(rutor, 110, 50)).toBeNull()
    expect(kortVid(rutor, 50, 150)).toBeNull()
  })
})

describe('finnsHos', () => {
  it('ger tillverkaren och butiken med webbplatsens namn', () => {
    expect(
      finnsHos([
        { url: 'https://www.hilleberg.com/akto', typ: 'tillverkare' },
        { url: 'https://outnorth.se/p/1', typ: 'butik' },
      ]),
    ).toEqual([
      { url: 'https://www.hilleberg.com/akto', namn: 'hilleberg.com', typ: 'tillverkare' },
      { url: 'https://outnorth.se/p/1', namn: 'outnorth.se', typ: 'butik' },
    ])
  })

  it('hoppar över tomma, felaktiga och andra adresser än webbsidor', () => {
    expect(
      finnsHos([
        { url: null, typ: 'butik' },
        { url: 'inte en adress', typ: 'tillverkare' },
        { url: 'javascript:alert(1)', typ: 'butik' },
      ]),
    ).toEqual([])
  })

  it('visar en känd butik med sitt namn', () => {
    expect(finnsHos([{ url: 'https://handlaprivatkund.ica.se/p/1', typ: 'butik' }])[0].namn).toBe('ICA')
  })

  it('visar samma adress en gång', () => {
    expect(finnsHos([{ url: 'https://a.se/x', typ: 'tillverkare' }, { url: 'https://a.se/x', typ: 'butik' }])).toHaveLength(1)
  })
})

describe('visasDarManStar', () => {
  it('öppnar vyn på alla sidor utom sakens egen katalog', () => {
    expect(visasDarManStar('pase', '/matplanering/skafferi')).toBe(true)
    expect(visasDarManStar('recept', '/')).toBe(true)
    expect(visasDarManStar('pase', '/matplanering/katalog')).toBe(false)
    expect(visasDarManStar('vara', '/matplanering/katalog/')).toBe(false)
    expect(visasDarManStar('recept', '/matplanering/recept')).toBe(false)
    expect(visasDarManStar('recept', '/matplanering/katalog')).toBe(true)
  })
})
