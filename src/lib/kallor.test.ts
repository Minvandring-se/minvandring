import { describe, expect, it } from 'vitest'
import receptCsv from '../../supabase/katalog/recept/recept.csv?raw'
import { receptkallor, sajter, torkkallor } from './kallor'

describe('sajter', () => {
  it('visar varje webbplats en gång, sorterad på namn', () => {
    expect(
      sajter([
        { namn: 'Trail Recipes', url: 'https://trail.recipes/a' },
        { namn: 'Fresh Off The Grid', url: 'https://www.freshoffthegrid.com/x' },
        { namn: 'Trail Recipes igen', url: 'https://trail.recipes/b' },
      ]),
    ).toEqual([
      { namn: 'Fresh Off The Grid', url: 'https://www.freshoffthegrid.com/x', webbplats: 'freshoffthegrid.com' },
      { namn: 'Trail Recipes', url: 'https://trail.recipes/a', webbplats: 'trail.recipes' },
    ])
  })

  it('hoppar över tomma namn och adresser som inte är webbsidor', () => {
    expect(sajter([{ namn: '', url: 'https://a.se' }, { namn: 'X', url: 'mailto:a@b.se' }, { namn: 'Y', url: 'inte en adress' }])).toEqual([])
  })
})

describe('källorna i datan', () => {
  it('hittar källor till MinVandrings recept och Torka själv', () => {
    const recept = sajter(receptkallor(receptCsv))
    const torka = sajter(torkkallor())
    expect(recept.length).toBeGreaterThan(0)
    expect(torka.length).toBeGreaterThan(0)
    expect(recept.every((s) => s.url.startsWith('http'))).toBe(true)
  })
})
