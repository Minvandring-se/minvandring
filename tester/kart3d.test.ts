// Kartrutorna i public/3d: höjder, sjöar och namn ska ligga rätt, och listan i appen ska stämma med filerna.
// Ligger utanför src, som tester/farger.test.ts, eftersom det läser filer från disken.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { arNamn3D } from '../src/moduler/turer/logik/kart3d'
import { tolkaVattendrag } from '../src/moduler/turer/logik/vattendrag3d'
import { NIVAER, rutorI, type Rutlista } from '../src/moduler/turer/logik/rutor3d'
import { packaUppTerrang } from '../src/moduler/turer/logik/terrang3d'

/** Rutan på en nivå som en punkt ligger i, och var i rutan. */
function rutaVid(niva: number, lng: number, lat: number) {
  const n = NIVAER[niva]
  const [k, r] = [Math.floor(lng / n.lng), Math.floor(lat / n.lat)]
  const t = packaUppTerrang(new Uint8Array(gunzipSync(readFileSync(`public/3d/${niva}/${k}_${r}.bin`))), n.bredd, n.hojd)
  return { ...t, bredd: n.bredd, x: Math.floor((lng / n.lng - k) * n.bredd), y: Math.floor((r + 1 - lat / n.lat) * n.hojd) }
}

describe('kartrutorna i public/3d', () => {
  it.each([
    ['Áhkká och Virihávrre', [17.7216, 67.4314, 2089], [16.5939, 67.3704]],
    ['Helags och Essandsjøen', [12.4526, 62.9042, 1796], [12.0248, 63.0793]],
    ['Kebnekaise och Torneträsk', [18.5166, 67.9011, 2097], [18.9, 68.4]],
  ] as const)('har rätt höjder och sjöar vid %s', (_, [lng, lat, topp], sjo) => {
    for (const niva of [0, 1, 2]) {
      const { hojder, bredd, x, y } = rutaVid(niva, lng, lat)
      let hogst = 0
      for (let b = y - 8; b <= y + 8; b++) for (let a = x - 8; a <= x + 8; a++) hogst = Math.max(hogst, hojder[b * bredd + a] ?? 0)
      // En grövre ruta är ett medelvärde och når inte ända upp.
      expect(Math.abs(hogst - topp), `nivå ${niva}`).toBeLessThan(70 * 2 ** niva)
      const s = rutaVid(niva, ...(sjo as [number, number]))
      expect(s.vatten[s.y * s.bredd + s.x], `nivå ${niva}`).toBe(255)
    }
  })

  it('har ett omland som är lika högt som de skarpa rutorna', () => {
    const medel = (h: Float32Array) => h.reduce((a, b) => a + b, 0) / h.length
    expect(Math.abs(medel(rutaVid(3, 16.5, 67.5).hojder) - medel(rutaVid(2, 16.5, 67.5).hojder))).toBeLessThan(15)
  })

  it('har älvar och bäckar som går att läsa, och Rapaälven är stor', () => {
    const drag = readdirSync('public/3d/vatten').flatMap((fil) => tolkaVattendrag(JSON.parse(readFileSync(`public/3d/vatten/${fil}`, 'utf8'))))
    expect(drag.length).toBeGreaterThan(10_000)
    expect(drag.find((d) => /^Ráhpaädno|^Rapaälven/.test(d.namn))?.storlek).toBe(3)
  })

  it('har namn som går att läsa', () => {
    for (const fil of readdirSync('public/3d/namn')) expect(arNamn3D(JSON.parse(readFileSync(`public/3d/namn/${fil}`, 'utf8'))), fil).toBe(true)
    const toppar = (ruta: string) => (JSON.parse(readFileSync(`public/3d/namn/${ruta}.json`, 'utf8')) as { toppar: [string, number, number, number][] }).toppar.map((t) => t[0])
    expect(toppar('8_67')).toEqual(expect.arrayContaining(['Áhkká', 'Sarektjåhkkå']))
    expect(toppar('8_67').length).toBeGreaterThan(100)
  })
})

it('har en fil för varje ruta i listan och de grövre rutorna runt varje skarp', () => {
  const alla = JSON.parse(readFileSync('src/moduler/turer/logik/rutor3d.json', 'utf8')) as Rutlista
  for (const ruta of Object.keys(alla.skarp)) {
    const [k, r] = ruta.split('_').map(Number)
    for (const i of [0, 1]) for (const j of [0, 1]) expect(existsSync(`public/3d/skarp/${k * 2 + i}_${r * 2 + j}.webp`), `skarp/${ruta}`).toBe(true)
    expect(alla[0][ruta], `skarp/${ruta}`).toBeTruthy()
  }
  expect(readdirSync('public/3d/skarp').length).toBe(Object.keys(alla.skarp).length * 4)
  for (const [mapp, rutor] of Object.entries(alla)) {
    if (mapp === 'skarp') continue
    for (const ruta of Object.keys(rutor)) for (const typ of mapp === 'namn' || mapp === 'vatten' ? ['json'] : ['bin', 'webp']) expect(existsSync(`public/3d/${mapp}/${ruta}.${typ}`), `${mapp}/${ruta}`).toBe(true)
    expect(readdirSync(`public/3d/${mapp}`).length).toBe(Object.keys(rutor).length * (mapp === 'namn' || mapp === 'vatten' ? 1 : 2))
  }
  for (const ruta of Object.keys(alla[0])) {
    const [k, r] = ruta.split('_').map(Number)
    const { lng, lat } = NIVAER[0]
    for (const niva of [1, 2, 3]) for (const [a, b] of rutorI(niva, [k * lng, r * lat, (k + 1) * lng, (r + 1) * lat])) expect(alla[niva][`${a}_${b}`], `${niva}/${a}_${b}`).toBeTruthy()
  }
})

it('har samma nivåer i skriptet som i appen', () => {
  const skript = readFileSync('scripts/terrang/kart3d.py', 'utf8').match(/NIVAER = \((.+)\)\n/)![1]
  expect(JSON.parse(`[${skript.replaceAll('(', '[').replaceAll(')', ']')}]`)).toEqual(NIVAER.map((n) => [n.lng, n.lat, n.bredd, n.hojd]))
})
