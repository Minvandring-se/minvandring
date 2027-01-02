import { expect, it } from 'vitest'
import type { Produkt } from '@/lib/typer'
import { arUnderkategori, KATEGORIER } from './forrad'
import { godkanda, importera } from './katalogimport'
import { grupperaModeller } from './produktsok'
import { EGENVAL, INGA_VAL, valjBlandTraffar } from './traffval'

const p = (marke: string, modell: string, underkategori: string, volym_l?: number) => ({ id: `${marke}${modell}`, marke, modell, version: null, kategori: 'packning', underkategori, packvikt_g: 1000, egenskaper: { volym_l } }) as unknown as Produkt
const traffar = grupperaModeller([p('Osprey', 'Ariel 55', 'ryggsack', 55), p('Osprey', 'Ariel 65', 'ryggsack', 65), p('Osprey', 'Talon 22', 'dagsryggsack', 22), p('Bergans', 'Helium 55', 'ryggsack', 55)])
const tält = grupperaModeller([p('Hilleberg', 'Akto', 'talt'), p('Fjällräven', 'Abisko', 'talt')])
const namn = (v: Parameters<typeof valjBlandTraffar>[1]) => valjBlandTraffar(traffar, v).modeller.map((m) => m.modell)

it('väljer sort, märke och storlek tillsammans', () => {
  expect(namn(INGA_VAL)).toHaveLength(4)
  expect(namn({ sort: 'ryggsack', marke: 'Osprey', egna: { volym_l: 'stor' } })).toEqual(['Ariel 55'])
  expect(namn({ ...INGA_VAL, egna: { volym_l: 'storst' } })).toEqual(['Ariel 65'])
})

it('räknar sorterna med den vanligaste först', () => {
  expect(valjBlandTraffar(traffar, INGA_VAL).sorter.map((s) => s.namn)).toEqual(['Ryggsäck (3)', 'Dagsryggsäck (1)'])
})

it('glömmer val som inte finns bland träffarna', () => {
  const u = valjBlandTraffar(tält, { sort: 'ryggsack', marke: 'Osprey', egna: { volym_l: 'stor' } })
  expect(u.val).toEqual(INGA_VAL)
  expect(u.modeller).toHaveLength(2)
  expect(u.egna).toEqual([])
})

const filer = import.meta.glob<string>('../../../../supabase/katalog/*.csv', { query: '?raw', import: 'default', eager: true })
const katalog = Object.values(filer).flatMap((f) => godkanda(importera(f))) as unknown as Produkt[]
const sorten = (sort: string) => grupperaModeller(katalog.filter((p) => p.underkategori === sort))

it('har högst två egna val per sort, och bara sorter som finns', () => {
  for (const sort of KATEGORIER.flatMap((k) => k.under.map((u) => u.nyckel))) expect(EGENVAL.filter((e) => e.sorter.includes(sort)).length, sort).toBeLessThanOrEqual(2)
  for (const e of EGENVAL) for (const s of e.sorter) expect(KATEGORIER.some((k) => arUnderkategori(k.nyckel, s)), s).toBe(true)
})

it('varje val ger något för varje sort i katalogen, och aldrig en tom lista', () => {
  for (const e of EGENVAL)
    for (const sort of e.sorter) {
      const modeller = sorten(sort)
      const val = valjBlandTraffar(modeller, INGA_VAL).egna.find((x) => x.egenskap === e.egenskap)
      if (!val) continue
      for (const v of val.val) {
        const efter = valjBlandTraffar(modeller, { ...INGA_VAL, egna: { [e.egenskap]: v.nyckel } }).modeller.length
        expect(efter, `${sort} ${v.namn}`).toBeGreaterThan(0)
      }
    }
  for (const sort of ['ryggsack', 'talt', 'sovsack', 'liggunderlag', 'kangor', 'byxor', 'komplett_kok', 'bransle'])
    expect(valjBlandTraffar(sorten(sort), INGA_VAL).egna.length, sort).toBeGreaterThan(0)
})

it('visar det som är för alla både för dam och herr', () => {
  const skor = sorten('kangor')
  const unisex = skor.find((m) => m.varianter.every((v) => v.egenskaper?.kon === 'unisex'))!
  for (const kon of ['dam', 'herr']) expect(valjBlandTraffar(skor, { ...INGA_VAL, egna: { kon } }).modeller).toContain(unisex)
})
