// Kartpaketen i public/3d: höjder, sjöar och namn ska ligga rätt.
// Ligger utanför src, som tester/farger.test.ts, eftersom det läser filer från disken.
import fs from 'node:fs'
import path from 'node:path'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { arNamn3D, OMLAND_RUTOR, OMRADEN_3D, packaUppTerrang } from '../src/moduler/turer/logik/kart3d'

const [PADJELANTA, JAMTLAND] = OMRADEN_3D

describe('kartpaketen i public/3d', () => {
  const mapp = path.join(import.meta.dirname, '..', 'public', '3d')

  it.each([
    [PADJELANTA, [17.7216, 67.4314, 2089] as const, [16.5939, 67.3704] as const],
    [JAMTLAND, [12.4526, 62.9042, 1796] as const, [12.0248, 63.0793] as const],
  ])('$0.nyckel har rätt höjder och sjöar', (o, [lng, lat, topp], sjo) => {
    const { hojder, vatten } = packaUppTerrang(new Uint8Array(gunzipSync(fs.readFileSync(path.join(mapp, o.nyckel, 'hojder.bin')))), o.bredd, o.hojd)
    const [v, s, ost, n] = o.ram
    const plats = (x: number, y: number) => [Math.floor(((x - v) / (ost - v)) * o.bredd), Math.floor(((n - y) / (n - s)) * o.hojd)]
    const [tx, ty] = plats(lng, lat)
    let hogst = 0
    for (let y = ty - 8; y <= ty + 8; y++) for (let x = tx - 8; x <= tx + 8; x++) hogst = Math.max(hogst, hojder[y * o.bredd + x])
    expect(Math.abs(hogst - topp)).toBeLessThan(60)
    const [sx, sy] = plats(sjo[0], sjo[1])
    expect(vatten[sy * o.bredd + sx]).toBe(255)
    expect(arNamn3D(JSON.parse(fs.readFileSync(path.join(mapp, o.nyckel, 'namn.json'), 'utf8')))).toBe(true)
  })

  it.each([PADJELANTA, JAMTLAND])('$nyckel har ett omland som stämmer med området', (o) => {
    const las = (fil: string) => new Uint8Array(gunzipSync(fs.readFileSync(path.join(mapp, o.nyckel, fil))))
    const inne = packaUppTerrang(las('hojder.bin'), o.bredd, o.hojd).hojder
    const ute = packaUppTerrang(las('omland.bin'), OMLAND_RUTOR, OMLAND_RUTOR)
    // Området ligger mitt i omlandet, så medelhöjden där ska vara samma.
    const [v, s, ost, n] = o.ram
    const km = 111.32 * Math.cos(((s + n) / 2) * (Math.PI / 180))
    const [hx, hy] = [(((ost - v) * km) / 4 / o.omland) * OMLAND_RUTOR, (((n - s) * 111.32) / 4 / o.omland) * OMLAND_RUTOR]
    const mitt = OMLAND_RUTOR / 2
    let [summa, antal] = [0, 0]
    for (let y = Math.ceil(mitt - hy); y < mitt + hy; y++) for (let x = Math.ceil(mitt - hx); x < mitt + hx; x++, antal++) summa += ute.hojder[y * OMLAND_RUTOR + x]
    expect(Math.abs(summa / antal - inne.reduce((a, b) => a + b, 0) / inne.length)).toBeLessThan(15)
    // Atlanten i nordväst.
    expect(ute.vatten.includes(255)).toBe(true)
  })
})
