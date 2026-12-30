import { describe, expect, it } from 'vitest'
import { dagstext } from '@/moduler/turer/logik/dagstext'
import { profilAv } from '@/moduler/turer/logik/ledhojd'

/** Höjder var 100:e meter genom punkterna [km, meter]. */
const profil = (...punkter: [number, number][]) => {
  const slut = punkter[punkter.length - 1][0]
  const hojder = Array.from({ length: slut * 10 + 1 }, (_, i) => {
    const j = Math.max(1, punkter.findIndex(([km]) => km >= i / 10))
    const [[a, ha], [b, hb]] = [punkter[j - 1], punkter[j]]
    return Math.round(ha + ((hb - ha) * (i / 10 - a)) / (b - a))
  })
  return profilAv(hojder, slut)
}

describe('texten om en dag, uträknad ur höjderna', () => {
  it('säger att det är platt, och inget om backar som inte finns', () => expect(dagstext(profil([0, 50], [12, 60]))).toBe('Nästan platt hela vägen.'))
  it('säger var det är brantast och högst', () =>
    expect(dagstext(profil([0, 500], [5, 550], [6, 750], [12, 520]))).toBe('Kuperat, både upp och ner. Brantast är det efter ungefär 5 km, 200 meter upp på en kilometer. Högst är ni efter ungefär 6 km, på 750 meter.'))
  it('vänder på det när man går åt andra hållet', () => {
    expect(dagstext(profil([0, 400], [1, 600], [10, 800]))).toBe('Mest uppför. Brantast är det i början, 200 meter upp på en kilometer.')
    expect(dagstext(profil([0, 800], [9, 600], [10, 400]))).toBe('Mest nedför. Brantast är det i slutet, 200 meter ner på en kilometer.')
  })
  it('räknar upp platserna på vägen, högst tre', () => {
    expect(dagstext(null, ['Holmevatten'])).toBe('Ni passerar Holmevatten.')
    expect(dagstext(null, ['A', 'B', 'C'])).toBe('Ni passerar A, B och C.')
    expect(dagstext(null, ['A', 'B', 'C', 'D'])).toBe('Ni passerar bland annat A, B och C.')
  })
  it('säger inget när det inte finns något att säga', () => expect(dagstext(null)).toBeNull())
})
