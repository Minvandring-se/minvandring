import { expect, it } from 'vitest'
import type { Produkt } from '@/lib/typer'
import { grupperaModeller } from './produktsok'
import { INGA_VAL, valjBlandTraffar } from './traffval'

const p = (marke: string, modell: string, underkategori: string, volym_l?: number) => ({ id: `${marke}${modell}`, marke, modell, version: null, kategori: 'packning', underkategori, packvikt_g: 1000, egenskaper: { volym_l } }) as unknown as Produkt
const traffar = grupperaModeller([p('Osprey', 'Ariel 55', 'ryggsack', 55), p('Osprey', 'Ariel 65', 'ryggsack', 65), p('Osprey', 'Talon 22', 'dagsryggsack', 22), p('Bergans', 'Helium 55', 'ryggsack', 55)])
const tält = grupperaModeller([p('Hilleberg', 'Akto', 'talt'), p('Fjällräven', 'Abisko', 'talt')])
const namn = (v: Parameters<typeof valjBlandTraffar>[1]) => valjBlandTraffar(traffar, v).modeller.map((m) => m.modell)

it('väljer sort, märke och storlek tillsammans', () => {
  expect(namn(INGA_VAL)).toHaveLength(4)
  expect(namn({ sort: 'ryggsack', marke: 'Osprey', volym: 'stor' })).toEqual(['Ariel 55'])
  expect(namn({ ...INGA_VAL, volym: 'storst' })).toEqual(['Ariel 65'])
})

it('räknar sorterna med den vanligaste först', () => {
  expect(valjBlandTraffar(traffar, INGA_VAL).sorter.map((s) => s.namn)).toEqual(['Ryggsäck (3)', 'Dagsryggsäck (1)'])
})

it('glömmer val som inte finns bland träffarna', () => {
  const u = valjBlandTraffar(tält, { sort: 'ryggsack', marke: 'Osprey', volym: 'stor' })
  expect(u.val).toEqual(INGA_VAL)
  expect(u.modeller).toHaveLength(2)
  expect(u.volymer).toEqual([])
})
