// Kartpaketen i public/3d: höjder, sjöar och namn ska ligga rätt.
// Ligger utanför src, som tester/farger.test.ts, eftersom det läser filer från disken.
import fs from 'node:fs'
import path from 'node:path'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { arNamn3D, OMRADEN_3D, packaUppTerrang } from '../src/moduler/turer/logik/kart3d'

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
})
