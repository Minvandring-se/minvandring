import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { arLagerfil, arLagerindex, arLedlista, kartplatser, ledlinjer } from '@/moduler/turer/logik/kartlager'

const mapp = path.resolve(import.meta.dirname, '../public/osm')
const las = (fil: string): unknown => JSON.parse(fs.readFileSync(path.join(mapp, fil), 'utf8'))

describe('filerna i public/osm', () => {
  it('har en fil för varje ruta i index, med källan och licensen', () => {
    const index = las('index.json')
    if (!arLagerindex(index)) throw new Error('index.json har fel form')
    expect(fs.readdirSync(path.join(mapp, 'rutor')).sort()).toEqual(index.rutor.map((r) => `${r}.json`).sort())
    for (const fil of index.rutor.map((r) => `rutor/${r}.json`)) {
      const f = las(fil)
      expect(arLagerfil(f), fil).toBe(true)
      expect(f, fil).toMatchObject({ kalla: '© OpenStreetMap-bidragsgivarna', licens: expect.stringContaining('ODbL') })
    }
  })

  it('har Kungsleden och Alesjaure i rutan norr om Kebnekaise', () => {
    const f = las('rutor/18_136.json')
    if (!arLagerfil(f)) throw new Error('fel form')
    expect(ledlinjer(f).some((l) => l.leder.some((x) => x.led === 'Kungsleden'))).toBe(true)
    expect(kartplatser('18_136', f).some((p) => p.sort === 'stuga' && p.namn?.startsWith('Alesjaure'))).toBe(true)
  })

  it('har de stora lederna i sökningen, och inga europaleder', () => {
    const lista = las('leder.json')
    if (!arLedlista(lista)) throw new Error('leder.json har fel form')
    const namn = lista.leder.map((l) => l.namn)
    for (const n of ['Kungsleden', 'Södra Kungsleden', 'Padjelantaleden', 'Nordkalottleden', 'Jämtlandstriangeln', 'Höga Kusten-leden', 'Sörmlandsleden', 'Upplandsleden', 'Bohusleden', 'Bergslagsleden', 'Kuststigen', 'St. Olavsleden', 'Skåneleden 1: Kust till kust', 'Skåneleden 5: Öresund', 'Västra Vätterleden', 'Sjuhäradsleden', 'Kyststier langs Oslofjorden']) expect(namn).toContain(n)
    expect(namn.filter((n) => /europ/i.test(n))).toEqual([])
    const index = las('index.json') as { rutor: string[] }
    for (const l of lista.leder) for (const r of l.rutor) expect(index.rutor).toContain(r)
  })
})
