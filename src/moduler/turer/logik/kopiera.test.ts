import { describe, expect, it } from 'vitest'
import { kopiansNamn, tolkaKopia } from './kopiera'
import { MAX_TURNAMN } from './nytur'

describe('kopiansNamn', () => {
  it('lägger till (kopia) en gång och får plats', () => {
    expect(kopiansNamn('Kungsleden')).toBe('Kungsleden (kopia)')
    expect(kopiansNamn('Kungsleden (kopia)')).toBe('Kungsleden (kopia)')
    expect(kopiansNamn('x'.repeat(MAX_TURNAMN)).length).toBe(MAX_TURNAMN)
  })
})

describe('tolkaKopia', () => {
  it('kräver ett namn med rimlig längd', () => {
    expect(tolkaKopia('  ', '')).toEqual({ ok: false, fel: 'Ge turen ett namn.' })
    expect(tolkaKopia('x'.repeat(MAX_TURNAMN + 1), '').ok).toBe(false)
  })

  it('ger tomt datum som null och nekar ett felaktigt datum', () => {
    expect(tolkaKopia(' Fjälltur ', '')).toEqual({ ok: true, namn: 'Fjälltur', avresa: null })
    expect(tolkaKopia('Fjälltur', '2027-08-02')).toEqual({ ok: true, namn: 'Fjälltur', avresa: '2027-08-02' })
    expect(tolkaKopia('Fjälltur', '2 aug').ok).toBe(false)
  })
})
