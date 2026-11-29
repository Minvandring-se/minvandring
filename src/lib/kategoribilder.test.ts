import { describe, expect, it } from 'vitest'
import { KATEGORIER } from '@/moduler/utrustning'
import { kategoribildKlass, PASBILD, RECEPTBILD, utrustningsbild } from './kategoribilder'
import { KORTBILDER } from './kortbilder'

describe('utrustningsbild', () => {
  it('ger bilden för en underkategori som har en', () => {
    expect(utrustningsbild('talt')).toBe('kort/utrustning-talt')
  })

  it('ger null utan underkategori eller när bilden saknas', () => {
    expect(utrustningsbild(null)).toBeNull()
    expect(utrustningsbild('finns_inte')).toBeNull()
  })

  it('har bara bilder för underkategorier som finns', () => {
    const under = new Set<string>(KATEGORIER.flatMap((k) => k.under.map((u) => u.nyckel)))
    const utrustning = [...KORTBILDER].filter((n) => n.startsWith('utrustning-')).map((n) => n.slice('utrustning-'.length))
    expect(utrustning.filter((n) => !under.has(n))).toEqual([])
  })
})

describe('kategoribildKlass', () => {
  it('vänder bara Astras kategoribilder i mörkt läge', () => {
    expect(kategoribildKlass('kort/utrustning-talt')).toContain('mork:invert')
    expect(kategoribildKlass('varor-brod')).toBe('')
  })
})

describe('platshållarna för mat', () => {
  it('har bilder för påsar och recept', () => {
    expect(PASBILD).toBe('kort/mat-frystorkat')
    expect(RECEPTBILD).toBe('kort/mat-recept')
  })
})
