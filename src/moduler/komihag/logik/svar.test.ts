import { describe, expect, it } from 'vitest'
import type { Amne, Lardom } from './lardomar'
import { arBetyg, arSvar, sammanstall, utanSak } from './svar'

let nr = 0
const l = (text: string, tur: string | null = 'halvon', amne: Amne = 'packning', mer: Partial<Lardom> = {}): Lardom => ({
  id: `l${nr++}`,
  tur_id: tur,
  tur_namn: tur,
  amne,
  text,
  skapad: '2026-12-01',
  turer: tur ? { avresa: tur === 'plasse' ? '2026-07-03' : '2026-09-18', hemkomst: null } : null,
  ...mer,
})

describe('sammanstall', () => {
  it('räknar samma sak från flera turer en gång, med flest gånger först', () => {
    const s = sammanstall([l('Använde aldrig: Stekpanna, Campingstol'), l('Använde aldrig: campingstol', 'plasse'), l('Saknade: myggnät')])
    expect(s.lamnaHemma.map((x) => [x.namn, x.antal, x.turer])).toEqual([
      ['Campingstol', 2, ['halvon', 'plasse']],
      ['Stekpanna', 1, ['halvon']],
    ])
    expect(s.taMed.map((x) => x.namn)).toEqual(['Myggnät'])
    expect(s.antal).toBe(3)
  })

  it('skriver maten och gasen i klartext, även de äldre svaren där de var en fråga', () => {
    const s = sammanstall([l('Maten: lagom', 'halvon', 'mat'), l('Gasen: för lite. en extra patron', 'halvon', 'mat'), l('Maten och gasen: för mycket', 'plasse', 'mat'), l('Maten: Mer choklad', 'plasse', 'mat')])
    expect(s.mat.map((x) => x.text)).toEqual(['Maten räckte lagom', 'För lite gas. En extra patron', 'För mycket mat och gas', 'Maten: Mer choklad'])
  })

  it('lägger det man har skrivit själv i rätt del', () => {
    const s = sammanstall([l('Varmare mössa', null, 'klader'), l('Mer fika', null, 'mat'), l('Gå tidigt', null, 'leden'), l('Till nästa tur: boka stugan', 'halvon', 'ovrigt')])
    expect([s.packning, s.mat, s.veta].map((d) => d.map((x) => x.text))).toEqual([['Varmare mössa'], ['Mer fika'], ['Gå tidigt', 'Boka stugan']])
  })

  it('gör ett minne per tur med betyget, senaste turen först, och ingen länk till en borttagen tur', () => {
    const s = sammanstall([l('Betyg: 3 av 5', 'plasse', 'ovrigt'), l('Betyg: 5 av 5', 'halvon', 'ovrigt'), l('Saknade: Mygga'), l('Egen', null), l('Betyg: 2 av 5', null, 'ovrigt', { tur_namn: 'Borta' })])
    expect(s.turer.map((t) => [t.namn, t.turId, t.betyg, t.rader])).toEqual([
      ['halvon', 'halvon', 5, ['Saknade: Mygga']],
      ['plasse', 'plasse', 3, []],
      ['Borta', null, 2, []],
    ])
    expect(s.antal).toBe(2)
  })
})

it('tar bort en sak ur ett svar, och hela svaret när inget är kvar', () => {
  expect(utanSak('Använde aldrig: Stol, Kniv', 'stol')).toBe('Använde aldrig: Kniv')
  expect(utanSak('Saknade: Stol', 'Stol')).toBeNull()
})

it('skiljer svaren och betyget från det man skriver själv', () => {
  expect(['Gasen: lagom', 'Maten och gasen: lagom', 'Ta med tofflor'].map(arSvar)).toEqual([true, true, false])
  expect(['Betyg: 4 av 5', 'Saknade: x'].map(arBetyg)).toEqual([true, false])
})
