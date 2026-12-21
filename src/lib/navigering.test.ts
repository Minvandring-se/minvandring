import { describe, expect, it } from 'vitest'
import { aktivSida } from './meny'
import { arAppsida, arOppenSida, OPPNA_SIDOR } from './navigering'

describe('navigering', () => {
  it('markerar rätt del av menyn, även med snedstreck sist', () => {
    expect(aktivSida('/turer')).toBe('turer')
    expect(aktivSida('/tur/abc')).toBe('turer')
    expect(aktivSida('/forrad')).toBe('forrad')
    expect(aktivSida('/installningar/')).toBe('installningar')
  })

  it('visar inte sidomenyn på startsidan, kontosidorna eller integritetssidan', () => {
    for (const s of ['/', '/logga-in', '/skapa-konto', '/integritet', '/ga-med/abc', '/turerna']) expect(arAppsida(s), s).toBe(false)
    for (const s of ['/turer', '/installningar', '/statistik', '/kom-ihag', '/hem', '/hitta-vandring/']) expect(arAppsida(s), s).toBe(true)
  })

  it('känner igen de öppna sidorna, också med ett id i sökvägen', () => {
    for (const s of ['/', '/integritet', '/logga-in/', '/ga-med/abc123', '/van/x']) expect(arOppenSida(s), s).toBe(true)
    for (const s of ['/turer', '/finns-inte', '/ga-med', '/ga-med/a/b']) expect(arOppenSida(s), s).toBe(false)
  })

  it('har samma öppna sidor som rutterna i modulerna (oppnaRutter)', () => {
    const rutter = import.meta.glob<string>('../moduler/*/rutter.tsx', { query: '?raw', import: 'default', eager: true })
    const sokvagar = Object.values(rutter).flatMap((text) => {
      const start = text.indexOf('export const oppnaRutter')
      if (start < 0) return []
      const slut = text.indexOf('export const', start + 1)
      return [...text.slice(start, slut < 0 ? undefined : slut).matchAll(/path="([^"]+)"/g)].map((m) => m[1])
    })
    expect([...sokvagar].sort()).toEqual([...OPPNA_SIDOR].sort())
  })
})
