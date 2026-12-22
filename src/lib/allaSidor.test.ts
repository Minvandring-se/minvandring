import { describe, expect, it } from 'vitest'
import { allaSidor } from './allaSidor'

const tabell = (antal: number) => Array.from({ length: antal }, (_, i) => i)
const hamta = (rader: number[]) => async (fran: number, till: number) => ({ data: rader.slice(fran, till + 1), error: null })

describe('allaSidor', () => {
  it('hämtar allt när raderna är fler än en sida', async () => {
    expect(await allaSidor<number>(hamta(tabell(1971)))).toEqual(tabell(1971))
  })

  it('stannar efter första sidan när den inte är full', async () => {
    let anrop = 0
    await allaSidor<number>(async (fran, till) => {
      anrop++
      return hamta(tabell(38))(fran, till)
    })
    expect(anrop).toBe(1)
  })

  it('ger fel när en sida inte går att hämta', async () => {
    expect(await allaSidor<number>(async (fran) => (fran === 0 ? { data: tabell(1000), error: null } : { data: null, error: new Error('nät') }))).toBe('fel')
  })
})
