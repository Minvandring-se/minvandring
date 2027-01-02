import { describe, expect, it } from 'vitest'
import { KATEGORIER } from './forrad'
import { BILDPLATSER, bildnyckel, grupperaZon, markeradePlatser, sakensZoner, scenFor, ZONER } from './zoner'
import { KONTURER } from '@/moduler/utrustning/komponenter/forradskonturer'
import type { Forradssak } from '@/lib/typer'

const sak = (delar: Partial<Forradssak>): Forradssak => ({ id: 'x', produkt_id: null, namn: 'Sak', kategori: 'klader', underkategori: null, antal: 1, vikt_g: null, typ: 'ryggsack', notering: null, ...delar })

describe('sakensZoner', () => {
  it('har en zon för varje sort bland kläder, skor och packning, så att allt går att nå', () => {
    for (const k of KATEGORIER.filter((k) => ['klader', 'skor', 'packning'].includes(k.nyckel)))
      for (const u of k.under) {
        const s = sak({ kategori: k.nyckel, underkategori: u.nyckel })
        const zoner = sakensZoner(s)
        expect(zoner.length, u.nyckel).toBeGreaterThan(0)
        for (const z of zoner) expect(grupperaZon(z, [s]), u.nyckel).toHaveLength(1)
      }
  })

  it('delar regnkläder och underställ efter plagget, annars efter namnet', () => {
    expect(sakensZoner(sak({ namn: 'Keb', underkategori: 'regnklader', egenskaper: { plagg: 'byxor' } }))).toEqual(['ben'])
    expect(sakensZoner(sak({ namn: 'Keb', underkategori: 'regnklader', egenskaper: { plagg: 'jacka' } }))).toEqual(['overkropp'])
    expect(sakensZoner(sak({ namn: 'Långkalsonger', underkategori: 'understall' }))).toEqual(['ben'])
    expect(sakensZoner(sak({ namn: 'Ulltröja', underkategori: 'understall' }))).toEqual(['overkropp'])
    expect(sakensZoner(sak({ underkategori: 'understall', egenskaper: { plagg: 'overall' } }))).toEqual(['overkropp', 'ben'])
  })

  it('lägger saker utan sort efter namnet, och aldrig i ingen zon', () => {
    expect(sakensZoner(sak({ namn: 'Fleecejacka' }))).toEqual(['overkropp'])
    expect(sakensZoner(sak({ namn: 'Halsduk' }))).toEqual(['ovriga_klader'])
    expect(sakensZoner(sak({ kategori: 'skor', namn: 'Gympaskor' }))).toEqual(['fotter'])
    expect(sakensZoner(sak({ kategori: 'packning', namn: 'Min gamla ryggsäck' }))).toEqual(['ryggsackar'])
    expect(sakensZoner(sak({ kategori: 'packning', namn: 'Gummiband' }))).toEqual(['packpasar'])
  })
})

describe('bilden', () => {
  it('markerar det man tittar på, och visar rätt bild', () => {
    expect([...markeradePlatser({ kategori: 'klader', zon: 'overkropp' })]).toEqual(['overkropp'])
    expect([...markeradePlatser({ kategori: 'skor' })]).toEqual(['fotter'])
    expect(markeradePlatser({ kategori: '' }).size).toBe(0)
    expect(scenFor({ kategori: 'skor' })).toBe('klader')
    expect(scenFor({ kategori: 'hund' })).toBe('klader')
    expect(scenFor({ kategori: 'hygien' })).toBe('utrustning')
    expect(scenFor({ kategori: '' })).toBeNull()
  })

  it('har unika nycklar, skilda från kategoriernas', () => {
    const platser = [...BILDPLATSER.klader, ...BILDPLATSER.utrustning].map((p) => bildnyckel(p.val))
    expect(new Set(platser).size).toBe(platser.length)
    for (const z of ZONER) expect(KATEGORIER.some((k) => (k.nyckel as string) === z.nyckel)).toBe(false)
  })

  it('har en plats i bilden för varje kategori och zon, med en kontur', () => {
    const platser = [...BILDPLATSER.klader, ...BILDPLATSER.utrustning].map((p) => bildnyckel(p.val))
    for (const z of ZONER) if (z.nyckel !== 'ovriga_klader') expect(platser).toContain(z.nyckel)
    for (const k of KATEGORIER) if (!['klader', 'skor', 'packning'].includes(k.nyckel)) expect(platser).toContain(k.nyckel)
    for (const p of platser) expect(KONTURER[p], p).toMatch(/^M/)
  })
})
