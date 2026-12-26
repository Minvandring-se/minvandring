import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { arLagerfil, arLagerindex, kartplatser, ledlinjer } from '@/moduler/turer/logik/kartlager'

const mapp = path.resolve(import.meta.dirname, '../public/osm')
const las = (fil: string): unknown => JSON.parse(fs.readFileSync(path.join(mapp, fil), 'utf8'))

describe('filerna i public/osm', () => {
  it('har en fil för varje ruta i index, med källan och licensen', () => {
    const index = las('index.json')
    if (!arLagerindex(index)) throw new Error('index.json har fel form')
    expect(fs.readdirSync(path.join(mapp, 'rutor')).sort()).toEqual(index.rutor.map((r) => `${r}.json`).sort())
    for (const fil of ['oversikt.json', ...index.rutor.map((r) => `rutor/${r}.json`)]) {
      const f = las(fil)
      expect(arLagerfil(f), fil).toBe(true)
      expect(f, fil).toMatchObject({ kalla: '© OpenStreetMap-bidragsgivarna', licens: expect.stringContaining('ODbL') })
    }
  })

  it('har Kungsleden och Alesjaure i rutan norr om Kebnekaise', () => {
    const f = las('rutor/18_136.json')
    if (!arLagerfil(f)) throw new Error('fel form')
    expect(ledlinjer(f).some((l) => l.namn.some((n) => n.startsWith('Kungsleden')))).toBe(true)
    expect(kartplatser('18_136', f).some((p) => p.sort === 'stuga' && p.namn?.startsWith('Alesjaure'))).toBe(true)
  })
})
