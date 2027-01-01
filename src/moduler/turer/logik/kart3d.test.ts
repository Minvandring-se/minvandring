import { describe, expect, it } from 'vitest'
import type { Dagslinje, Punkt } from '@/moduler/turer/logik/karta'
import { OMRADEN_3D, omradeForTuren, packaUppTerrang, stallen3D } from '@/moduler/turer/logik/kart3d'
import type { Platsnamn } from '@/moduler/turer/logik/platsnamn'
import type { Etapp } from '@/lib/typer'

const dag = (nr: number, linje: Punkt[], etapp: Partial<Etapp> = {}, vila = false): Dagslinje => ({
  dag: { dag: nr, efterTuren: false, etapp: etapp as Etapp } as Dagslinje['dag'],
  linje,
  ...(vila && { vila: true as const }),
})
const KVIKKJOKK: Punkt = [17.7196, 66.9537]
const NJUNJES: Punkt = [17.4114, 66.9603]
const TARREKAISE: Punkt = [17.2916, 66.9903]
const stuga = (ort: string, punkt: Punkt): Platsnamn => ({ ort, namn: ort, typ: 'stuga', punkt })
const [PADJELANTA] = OMRADEN_3D

describe('omradeForTuren', () => {
  it('hittar området som rymmer alla dagar, också när man har bytt till Vaimok', () => {
    expect(omradeForTuren([dag(1, [KVIKKJOKK, NJUNJES]), dag(2, [NJUNJES, [16.8845, 67.047]])])?.nyckel).toBe('padjelanta')
    expect(omradeForTuren([dag(1, [[12.3621, 63.1693], [12.2736, 63.0426]])])?.nyckel).toBe('jamtland')
  })

  it('är null när en dag går utanför, när leden ligger någon annanstans och utan vandring', () => {
    expect(omradeForTuren([dag(1, [KVIKKJOKK, NJUNJES]), dag(2, [KVIKKJOKK, [17.21, 66.48]])])).toBeNull()
    expect(omradeForTuren([dag(1, [[18.78, 68.35], [18.6, 68.2]])])).toBeNull()
    expect(omradeForTuren([dag(1, [NJUNJES, NJUNJES], {}, true)])).toBeNull()
    expect(omradeForTuren([])).toBeNull()
  })
})

describe('stallen3D', () => {
  const linjer = [dag(1, [KVIKKJOKK, NJUNJES], { fran: 'Kvikkjokk', till: 'Njunjes', boende: 'talt' }), dag(2, [NJUNJES, TARREKAISE], { fran: 'Njunjes', till: 'Tarrekaise', boende: 'ingen' })]
  const stugor = [stuga('Kvikkjokk', KVIKKJOKK), stuga('Njunjes', NJUNJES), stuga('Pårte', [17.9432, 67.0425]), stuga('Abisko', [18.78, 68.35])]
  const ut = stallen3D(linjer, stugor, PADJELANTA.ram)

  it('visar tält där man tältar, stuga där det finns en och annars bara namnet', () => {
    expect(ut.slice(0, 3).map((s) => [s.namn, s.sort, s.dagar])).toEqual([
      ['Kvikkjokk', 'stuga', [1]],
      ['Njunjes', 'talt', [1, 2]],
      ['Tarrekaise', 'plats', [2]],
    ])
  })

  it('tar med stugorna runt omkring med avståndet, men inte dem utanför området', () => {
    expect(ut.slice(3).map((s) => s.namn)).toEqual(['Pårte'])
    expect(ut[3].fran).toBeGreaterThan(10)
  })

  it('visar stället en gång när turen slutar där den börjar', () => {
    const runda = [dag(1, [KVIKKJOKK, NJUNJES], { fran: 'Kvikkjokk', till: 'Njunjes' }), dag(2, [NJUNJES, KVIKKJOKK], { fran: 'Njunjes', till: 'Kvikkjokk' })]
    expect(stallen3D(runda, [], PADJELANTA.ram).map((s) => [s.namn, s.dagar])).toEqual([
      ['Njunjes', [1, 2]],
      ['Kvikkjokk', [1, 2]],
    ])
  })
})

describe('packaUppTerrang', () => {
  it('säger nej till en fil med fel storlek', () => {
    expect(() => packaUppTerrang(new Uint8Array(10), 2, 2)).toThrow()
  })
})
