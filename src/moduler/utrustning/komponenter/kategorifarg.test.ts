import { describe, expect, it } from 'vitest'
import { kategorifarg } from './kategorifarg'
import { KATEGORIER } from '@/moduler/utrustning/logik/forrad'

describe('kategoriernas färger', () => {
  it('är aldrig samma för två kategorier intill varandra i listan', () => {
    const farger = KATEGORIER.map((k) => kategorifarg(k.nyckel).yta)
    farger.slice(1).forEach((f, i) => expect(f).not.toBe(farger[i]))
  })

  it('är stengrå för en okänd kategori', () => {
    expect(kategorifarg('nagot-nytt').yta).toBe('bg-kat-sten')
  })
})
