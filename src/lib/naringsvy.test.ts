import { describe, expect, it } from 'vitest'
import { formateraNaring, forpackningstext, kortbild, livsmedelsbild, naringForLivsmedel, naringForVara, naringsnyckeltal } from './naringsvy'

describe('naringsnyckeltal', () => {
  it('visar alla värden som finns, i ordning', () => {
    const vara = naringForVara({ kcal_per_100g: 250, protein_per_100g: 8.5, fett_per_100g: null, kolhydrater_per_100g: 40, fiber_per_100g: null, socker_per_100g: 3, salt_per_100g: 1.25 })
    expect(naringsnyckeltal(vara).map((n) => n.etikett)).toEqual(['Energi', 'Protein', 'Kolhydrater', 'Socker', 'Salt'])
  })

  it('tar med vatten för livsmedel och läser tal som text', () => {
    const l = naringForLivsmedel({
      kcal_per_100g: 52,
      protein_per_100g: '0.3' as unknown as number,
      fett_per_100g: null,
      kolhydrater_per_100g: null,
      fiber_per_100g: null,
      sockerarter_per_100g: null,
      salt_per_100g: null,
      vatten_per_100g: 85.6,
    })
    expect(l.protein).toBe(0.3)
    expect(naringsnyckeltal(l).map((n) => n.etikett)).toEqual(['Energi', 'Protein', 'Vatten'])
  })
})

describe('formateraNaring', () => {
  it('skriver kcal i hela tal och gram med en decimal, salt med två', () => {
    expect(formateraNaring('kcal', 249.6)).toBe('250 kcal')
    expect(formateraNaring('protein', 8.55)).toBe(`${(8.6).toLocaleString('sv-SE')} g`)
    expect(formateraNaring('salt', 1.25)).toBe(`${(1.25).toLocaleString('sv-SE')} g`)
  })
})

describe('forpackningstext', () => {
  it('visar förpackningen och portionen när den finns', () => {
    expect(forpackningstext({ forpackning_g: 500, portion_g: null })).toBe('500 g')
    expect(forpackningstext({ forpackning_g: 500, portion_g: 40 })).toBe('500 g, portion 40 g')
  })
})

describe('kortbild', () => {
  it('använder rutans bild för kategorin eller huvudgruppen tills kortbilderna finns', () => {
    expect(kortbild('varor', 'ost_mejeri')).toBe('varor-ost-mejeri')
    expect(kortbild('livsmedel', null)).toBeNull()
    expect(livsmedelsbild('Frukt och bär')).toBe('livsmedel-frukt')
  })
})
