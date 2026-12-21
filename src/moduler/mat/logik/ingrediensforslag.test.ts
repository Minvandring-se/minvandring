import { describe, expect, it } from 'vitest'
import { blandaForslag } from './ingrediensforslag'

describe('blandaForslag', () => {
  it('sätter bättre nivå först, och den lägre källan först på samma nivå', () => {
    const lista = [
      { sak: 'Butik Vetemjöl', niva: 2, kalla: 3 },
      { sak: 'Mjölk', niva: 3, kalla: 2 },
      { sak: 'Vetemjöl', niva: 2, kalla: 2 },
      { sak: 'Rågmjöl', niva: 2, kalla: 2 },
      { sak: 'Mjöl i turen', niva: 0, kalla: 1 },
    ]
    expect(blandaForslag(lista)).toEqual(['Mjöl i turen', 'Vetemjöl', 'Rågmjöl', 'Butik Vetemjöl', 'Mjölk'])
  })

  it('räknar hela namnet och första ordet som samma nivå, och ger högst max', () => {
    const lista = [
      { sak: 'Butik Ägg', niva: 0, kalla: 3 },
      { sak: 'Ägg rått', niva: 1, kalla: 2 },
    ]
    expect(blandaForslag(lista)).toEqual(['Ägg rått', 'Butik Ägg'])
    expect(blandaForslag(lista, 1)).toEqual(['Ägg rått'])
  })
})
