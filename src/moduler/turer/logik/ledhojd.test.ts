import { describe, expect, it } from 'vitest'
import { arHojdfil, helaProfilen, hojdfil, hojdText, packaHojder, packaUppHojder, profilMellan, punkterVarje, uppOchNer } from '@/moduler/turer/logik/ledhojd'

const filer = import.meta.glob<string>(['/public/osm/hojd/padjelantaleden.json', '/public/terrang/index.json'], { query: '?raw', import: 'default', eager: true })
const terrangrutor = import.meta.glob('/public/terrang/*/*/*.webp', { query: '?url' })

describe('höjderna längs lederna', () => {
  it('gör filnamn utan å, ä, ö och samiska tecken', () => {
    expect(hojdfil('Höga Kusten-leden')).toBe('hoga-kusten-leden.json')
    expect(hojdfil('Áhkká Đæø')).toBe('ahkka-daeo.json')
  })

  it('packar höjder och får tillbaka dem i hela meter', () => {
    expect(packaHojder([300.4, 305.6, 299])).toEqual([300, 6, -7])
    expect(packaUppHojder([300, 6, -7])).toEqual([300, 306, 299])
  })

  it('lägger punkter med samma avstånd', () => {
    expect(punkterVarje([[0, 0], [1, 0]], [0, 10], 5)).toEqual([[0, 0], [0.5, 0], [1, 0]])
  })

  it('räknar inte små ojämnheter som upp eller ner', () => {
    expect(uppOchNer([100, 103, 100, 104, 100])).toEqual({ upp: 0, ner: 0 })
    expect(uppOchNer([100, 150, 120, 121])).toEqual({ upp: 50, ner: 30 })
  })

  it('vänder kurvan när man går åt andra hållet', () => {
    const h = [100, 110, 130, 120]
    expect(profilMellan(h, 0, 0.3)).toMatchObject({ hojder: h, upp: 30, ner: 10, hogst: 130, lagst: 100 })
    expect(profilMellan(h, 0.3, 0)).toMatchObject({ hojder: [120, 130, 110, 100], upp: 10, ner: 30 })
    expect(profilMellan(h, 0.1, 0.1)).toBeNull()
  })

  it('summerar dagarna och avrundar i text', () => {
    const a = profilMellan([100, 150], 0, 0.1)!
    const b = profilMellan([150, 100], 0, 0.1)!
    expect(helaProfilen([a, b])).toMatchObject({ langd: 0.2, upp: 50, ner: 50 })
    expect(helaProfilen([])).toBeNull()
    expect(hojdText(284)).toBe('280 m')
  })

  it('har rimliga höjder för Padjelantaleden, med högsta punkten nära STF:s 960 meter', () => {
    const fil: unknown = JSON.parse(filer['/public/osm/hojd/padjelantaleden.json'])
    expect(arHojdfil(fil)).toBe(true)
    if (!arHojdfil(fil)) return
    const hogst = Math.max(...packaUppHojder(fil.hojder))
    expect(hogst).toBeGreaterThan(935)
    expect(hogst).toBeLessThan(985)
    expect(fil.hojder.length).toBe(Math.floor(fil.langd * 10 + 1e-6) + 1)
  })

  it('har bara kartrutor som finns i terrängkartans index', () => {
    const { rutor } = JSON.parse(filer['/public/terrang/index.json']) as { rutor: Record<string, string[]> }
    expect(Object.keys(rutor)).toEqual(['4', '5', '6', '7', '8', '9', '10'])
    expect(Object.entries(rutor).flatMap(([z, l]) => l.map((r) => `/public/terrang/${z}/${r}.webp`)).sort()).toEqual(Object.keys(terrangrutor).sort())
  })
})
