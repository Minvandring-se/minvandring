import { describe, expect, it } from 'vitest'
import { hojdfil, packaUppHojder, type Hojdfil } from './ledhojd'
import { dagarFor, LANDSKAP, LEDFORSLAG, lederFor, langdFor } from './ledforslag'

const filer = import.meta.glob<string>(['/public/osm/leder.json', '/public/osm/hojd/*.json'], { query: '?raw', import: 'default', eager: true })
const leder = (JSON.parse(filer['/public/osm/leder.json']) as { leder: { namn: string }[] }).leder.map((l) => l.namn)

describe('ledförslagen', () => {
  it.each(LEDFORSLAG.map((l) => [l.led, l] as const))('%s finns på kartan med rätt längd och höjd', (_, l) => {
    expect(leder).toContain(l.led)
    if (!l.km) return expect(l.dagar).toBeGreaterThan(0)
    const fil = JSON.parse(filer[`/public/osm/hojd/${hojdfil(l.led)}`]) as Hojdfil
    expect(l.km).toBe(Math.round(fil.langd))
    expect(l.hogst).toBe(Math.max(...packaUppHojder(fil.hojder)))
  })

  it('räknar dagarna och delar in dem i helg, vecka och längre', () => {
    expect(dagarFor({ km: 102 })).toBe(7)
    expect(langdFor({ km: 39 })).toBe('helg')
    expect(langdFor({ km: 136 })).toBe('vecka')
    expect(langdFor({ km: 471 })).toBe('langre')
  })

  it('har leder i alla landskap, kortast först', () => {
    for (const { nyckel } of LANDSKAP) expect(lederFor(nyckel, '').length).toBeGreaterThan(3)
    expect(lederFor('fjall', 'helg').map((l) => l.led)).toEqual(['Jämtlandstriangeln'])
    const dagar = lederFor('', '').map(dagarFor)
    expect(dagar).toEqual(dagar.toSorted((a, b) => a - b))
  })
})
