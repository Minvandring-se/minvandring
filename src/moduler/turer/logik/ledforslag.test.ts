import { describe, expect, it } from 'vitest'
import { hojdfil, packaUppHojder, type Hojdfil } from './ledhojd'
import { dagarFor, LEDFORSLAG, langdFor } from './ledforslag'

const filer = import.meta.glob<string>(['/public/osm/leder.json', '/public/osm/hojd/*.json'], { query: '?raw', import: 'default', eager: true })
const leder = (JSON.parse(filer['/public/osm/leder.json']) as { leder: { namn: string }[] }).leder.map((l) => l.namn)

describe('ledförslagen', () => {
  it.each(LEDFORSLAG.map((l) => [l.led, l] as const))('%s finns på kartan med rätt längd och höjd', (_, l) => {
    expect(leder).toContain(l.led)
    if (!l.km) return expect(l.dagar).toBeGreaterThan(0)
    const fil = JSON.parse(filer[`/public/osm/hojd/${hojdfil(l.led)}`]) as Hojdfil
    expect(l.km).toBe(Math.round(l.varv ? fil.langd / 2 : fil.langd))
    expect(l.hogst).toBe(Math.max(...packaUppHojder(fil.hojder)))
  })

  it('räknar dagarna och delar in dem i helg, vecka och längre', () => {
    expect(dagarFor({ km: 102 })).toBe(7)
    expect(langdFor({ km: 9 })).toBe('dag')
    expect(langdFor({ km: 39 })).toBe('helg')
    expect(langdFor({ km: 136 })).toBe('vecka')
    expect(langdFor({ km: 471 })).toBe('langre')
  })
})
