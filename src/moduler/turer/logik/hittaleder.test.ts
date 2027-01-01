import { describe, expect, it } from 'vitest'
import { allaHittaleder, arHittalista, filtreraLeder, lanMedLeder } from './hittaleder'
import { hojdfil } from './ledhojd'
import { dagarFor, LANDSKAP, LEDFORSLAG } from './ledforslag'

const filer = import.meta.glob<string>(['/public/osm/hitta.json', '/public/osm/leder.json', '/public/osm/slingor.json'], { query: '?raw', import: 'default', eager: true })
const hojder = new Set(Object.keys(import.meta.glob('/public/osm/hojd/*.json')))
const egna = new Set(Object.keys(import.meta.glob('/public/osm/slingor/*.json')))
const las = (fil: string) => JSON.parse(filer[`/public/osm/${fil}`]) as unknown
const lista = las('hitta.json')
if (!arHittalista(lista)) throw new Error('hitta.json har fel form')
const alla = allaHittaleder(lista.leder)
const tomt = { landskap: '', langd: '', runda: false, lan: '' } as const

describe('lederna i Hitta', () => {
  it('finns alla att söka på, med en höjdkurva', () => {
    const poster = ['leder.json', 'slingor.json'].flatMap((f) => (las(f) as { leder: { namn: string; rutor: string[] }[] }).leder)
    const namn = new Set(poster.map((l) => l.namn))
    expect(namn.size).toBe(poster.length)
    expect(lista.leder.filter((l) => !namn.has(l.led) || !hojder.has(`/public/osm/hojd/${hojdfil(l.led)}`))).toEqual([])
    expect(poster.flatMap((l) => l.rutor).filter((r) => r.startsWith('slingor/') && !egna.has(`/public/osm/${r}.json`))).toEqual([])
  })

  it('har förslagen först, kortast först, och varje led en gång', () => {
    expect(alla.slice(0, LEDFORSLAG.length).map((l) => l.led).sort()).toEqual(LEDFORSLAG.map((l) => l.led).sort())
    const dagar = alla.slice(0, LEDFORSLAG.length).map(dagarFor)
    expect(dagar).toEqual(dagar.toSorted((a, b) => a - b))
    expect(new Set(alla.map((l) => l.led)).size).toBe(alla.length)
  })

  it('går att välja runda, längd, landskap och län, också tillsammans', () => {
    for (const { nyckel } of LANDSKAP) expect(filtreraLeder(alla, { ...tomt, landskap: nyckel }).length).toBeGreaterThan(50)
    const akulla = filtreraLeder(alla, { landskap: 'skog', langd: 'dag', runda: true, lan: 'Hallands län' })
    expect(akulla.map((l) => l.led)).toContain('Bexellstigen, Åkulla bokskogar')
    expect(akulla.every((l) => l.runda && dagarFor(l) === 1)).toBe(true)
    expect(filtreraLeder(alla, { ...tomt, runda: true }).map((l) => l.led)).not.toContain('Kungsleden')
    expect(filtreraLeder(alla, { ...tomt, runda: true }).map((l) => l.led)).toContain('Jämtlandstriangeln')
    expect(filtreraLeder(alla, tomt)).toHaveLength(alla.length)
  })

  it('har leder i alla 21 län', () => {
    expect(lanMedLeder(alla)).toHaveLength(21)
  })
})
