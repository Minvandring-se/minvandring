import { describe, expect, it } from 'vitest'
import { omDigSammanfattning, tolkaOmDig } from './omdig'

describe('Om dig', () => {
  it('tolkar en rad ur profiler och gör okända värden tomma', () => {
    expect(tolkaOmDig({ hemkommun: '2480', vandringsniva: 'van', modellval: 'dam' })).toEqual({ hemkommun: '2480', vandringsniva: 'van', modellval: 'dam' })
    expect(tolkaOmDig({ hemkommun: 'Umeå', vandringsniva: 'expert', modellval: 'barn' })).toEqual({ hemkommun: null, vandringsniva: null, modellval: null })
    expect(tolkaOmDig(null)).toEqual({ hemkommun: null, vandringsniva: null, modellval: null })
  })
})

describe('omDigSammanfattning', () => {
  it('visar bara det som är ifyllt, med länet efter kommunen', () => {
    expect(omDigSammanfattning({ hemkommun: '0182', vandringsniva: 'van', modellval: 'herr' })).toEqual([
      { etikett: 'Hemkommun', varde: 'Nacka, Stockholms län' },
      { etikett: 'Vandringsnivå', varde: 'Van' },
      { etikett: 'Visa i första hand', varde: 'Herrmodeller' },
    ])
    expect(omDigSammanfattning({ hemkommun: null, vandringsniva: null, modellval: 'dam' })).toEqual([{ etikett: 'Visa i första hand', varde: 'Dammodeller' }])
    expect(omDigSammanfattning({ hemkommun: null, vandringsniva: null, modellval: null })).toEqual([])
  })
})
