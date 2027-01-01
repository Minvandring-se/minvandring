import { describe, expect, it } from 'vitest'
import type { Dagslinje, Punkt } from '@/moduler/turer/logik/karta'
import { dagFran, lagetext, OMRADEN_3D, omradeForTuren, packaUppTerrang, passerar3D, passerarPaDagen, sokStugor, stallen3D, stalletext, type Stalle3D } from '@/moduler/turer/logik/kart3d'
import type { Kartplats } from '@/moduler/turer/logik/kartlager'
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

describe('passerar3D', () => {
  const linjer = [dag(1, [KVIKKJOKK, NJUNJES], { fran: 'Kvikkjokk', till: 'Njunjes' }), dag(2, [NJUNJES, TARREKAISE], { fran: 'Njunjes', till: 'Tarrekaise' })]
  const stallen = stallen3D(linjer, [], PADJELANTA.ram)
  const mitt: Punkt = [(KVIKKJOKK[0] + NJUNJES[0]) / 2, (KVIKKJOKK[1] + NJUNJES[1]) / 2]
  const plats = (sort: Kartplats['sort'], punkt: Punkt): Kartplats => ({ id: sort, sort, punkt, namn: null, fakta: {} })
  const ut = passerar3D(
    linjer,
    [plats('vad', mitt), plats('vindskydd', [mitt[0], mitt[1] + 0.002]), plats('vindskydd', [mitt[0], mitt[1] + 0.02]), plats('eld', NJUNJES), plats('toalett', mitt)],
    { broar: [mitt, [mitt[0] + 0.0005, mitt[1]], [mitt[0], mitt[1] + 0.005]], batar: [['Padjelantaleden - Kvikkjokk', [[17.9, 66.9], KVIKKJOKK]]] },
    stallen,
  )

  it('tar med det som ligger vid vägen, en gång, men inte det som ligger en bit bort eller vid stugan', () => {
    expect(ut.map((p) => [p.sort, p.dagar])).toEqual([
      ['bro', [1]],
      ['bat', [1]],
      ['vad', [1]],
      ['vindskydd', [1]],
    ])
  })

  it('skriver ut vad man passerar', () => {
    expect(passerarPaDagen(ut, 1).map((p) => p.text)).toEqual(['1 bro', '1 vadställe', '1 båt', '1 vindskydd'])
    expect(passerarPaDagen([...ut, { ...ut[0] }], 1)[0]).toEqual({ ikon: 'bro', text: '2 broar' })
    expect(passerarPaDagen(ut, 2)).toEqual([])
  })

  it('vet var turen går vidare från en stuga, och vad som händer där', () => {
    const [kvikkjokk, njunjes, tarrekaise] = stallen
    expect([kvikkjokk, njunjes, tarrekaise].map((s) => dagFran(linjer, s))).toEqual([1, 2, null])
    expect(stalletext(linjer, njunjes)).toBe('Dag 1 slutar här, och dag 2 börjar här.')
    expect(stalletext(linjer, tarrekaise)).toBe('Dag 2 slutar här.')
    expect(stalletext([...linjer, dag(3, [TARREKAISE, KVIKKJOKK])], kvikkjokk)).toBe('Turen börjar och slutar här.')
    expect(stalletext(linjer, { ...njunjes, dagar: [], fran: 12.4 })).toBe('Ligger 12 km från leden. Turen går inte hit.')
  })
})

describe('packaUppTerrang', () => {
  it('säger nej till en fil med fel storlek', () => {
    expect(() => packaUppTerrang(new Uint8Array(10), 2, 2)).toThrow()
  })
})

describe('sokStugor', () => {
  const stuga = (namn: string, fran: number, dagar: number[] = [], sort: Stalle3D['sort'] = 'stuga'): Stalle3D => ({ namn, punkt: [17, 67], sort, dagar, fran })
  const alla = [stuga('Stáloluokta', 0, [5]), stuga('Pieskehaure', 24.4), stuga('Vaisaluokta', 15), stuga('Tältplats', 0, [2], 'talt'), stuga('Kutjaure', 0.4)]

  it('hittar stugan utan de samiska tecknen, och de som börjar så först', () => {
    expect(sokStugor(alla, 'stalo').map((s) => s.namn)).toEqual(['Stáloluokta'])
    expect(sokStugor(alla, 'LUOKTA').map((s) => s.namn)).toEqual(['Stáloluokta', 'Vaisaluokta'])
    expect(sokStugor(alla, 'Abisko')).toEqual([])
  })

  it('visar de närmaste som turen inte går till innan man har skrivit något', () => {
    expect(sokStugor(alla, ' ').map((s) => [s.namn, lagetext(s)])).toEqual([
      ['Kutjaure', 'Vid leden'],
      ['Vaisaluokta', '15 km från leden'],
      ['Pieskehaure', '24 km från leden'],
    ])
    expect(lagetext(alla[0])).toBe('På turen')
  })
})
