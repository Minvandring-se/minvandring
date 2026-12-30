import { describe, expect, it } from 'vitest'
import { arBekraftad, turerVidRadering } from './raderaKonto'

const tur = (id: string, ...deltagare: [string | null, string][]) => ({ id, namn: id, deltagare: deltagare.map(([user_id, roll]) => ({ user_id, roll })) })

describe('turerna när kontot raderas', () => {
  it('raderar turen där ingen annan har konto, också när en person utan konto är ägare', () => {
    const { raderas, nyAgare } = turerVidRadering([tur('ensam', ['jag', 'owner']), tur('utan konto', ['jag', 'owner'], [null, 'owner'])], 'jag')
    expect(raderas.map((t) => t.id)).toEqual(['ensam', 'utan konto'])
    expect(nyAgare).toEqual([])
  })

  it('ger turen en ny ägare bara när ingen annan ägare har konto', () => {
    const turer = [
      tur('redigerare', ['jag', 'owner'], ['jon', 'editor']),
      tur('läsare', ['jag', 'owner'], ['jon', 'viewer'], [null, 'owner']),
      tur('två ägare', ['jag', 'owner'], ['jon', 'owner']),
    ]
    const { raderas, nyAgare } = turerVidRadering(turer, 'jag')
    expect(raderas).toEqual([])
    expect(nyAgare.map((t) => t.id)).toEqual(['redigerare', 'läsare'])
  })

  it('rör inte turer där man inte är ägare', () => {
    expect(turerVidRadering([tur('jons', ['jon', 'owner'], ['jag', 'editor'])], 'jag')).toEqual({ raderas: [], nyAgare: [] })
  })
})

it('bekräftas bara med rätt ord, oavsett stora bokstäver och mellanslag', () => {
  expect(arBekraftad(' Radera ')).toBe(true)
  for (const text of ['', 'rader', 'radera kontot']) expect(arBekraftad(text)).toBe(false)
})
