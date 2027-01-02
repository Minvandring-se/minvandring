import { describe, expect, it } from 'vitest'
import type { Dagslinje, Punkt } from '@/moduler/turer/logik/karta'
import { dagarFran, lagetext, passerar3D, passerarPaDagen, slaIhopNamn, sokStugor, sokToppar, stallen3D, stalletext, type Stalle3D, natter3D } from '@/moduler/turer/logik/kart3d'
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
const RAM: [number, number, number, number] = [16.25, 66.84, 17.995, 67.76]

describe('stallen3D', () => {
  const linjer = [dag(1, [KVIKKJOKK, NJUNJES], { fran: 'Kvikkjokk', till: 'Njunjes', boende: 'talt' }), dag(2, [NJUNJES, TARREKAISE], { fran: 'Njunjes', till: 'Tarrekaise', boende: 'ingen' })]
  const stugor = [stuga('Kvikkjokk', KVIKKJOKK), stuga('Njunjes', NJUNJES), stuga('Pårte', [17.9432, 67.0425]), stuga('Abisko', [18.78, 68.35])]
  const ut = stallen3D(linjer, stugor, RAM)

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
    expect(stallen3D(runda, [], RAM).map((s) => [s.namn, s.dagar])).toEqual([
      ['Njunjes', [1, 2]],
      ['Kvikkjokk', [1, 2]],
    ])
  })
})

describe('passerar3D', () => {
  const linjer = [dag(1, [KVIKKJOKK, NJUNJES], { fran: 'Kvikkjokk', till: 'Njunjes' }), dag(2, [NJUNJES, TARREKAISE], { fran: 'Njunjes', till: 'Tarrekaise' })]
  const stallen = stallen3D(linjer, [], RAM)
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
    expect(passerarPaDagen(ut, linjer[0]).map((p) => p.text)).toEqual(['1 bro', '1 vadställe', '1 båt', '1 vindskydd'])
    expect(passerarPaDagen([...ut, { ...ut[0] }], linjer[0])[0]).toMatchObject({ ikon: 'bro', text: '2 broar' })
    expect(passerarPaDagen(ut, linjer[1])).toEqual([])
  })

  it('säger var längs dagen det ligger, också när man går förbi två gånger', () => {
    const fram = [KVIKKJOKK, mitt, NJUNJES]
    const [bro] = passerarPaDagen(ut, dag(1, fram))
    expect(bro.passager).toHaveLength(1)
    expect(bro.passager[0].andel).toBeCloseTo(0.5, 2)
    const [igen] = passerarPaDagen(ut, dag(1, [...fram, mitt, KVIKKJOKK]))
    expect(igen.text).toBe('1 bro')
    expect(igen.passager.map((p) => Math.round(p.andel * 100))).toEqual([25, 75])
  })

  it('följer dagen man har valt när man kommer till samma stuga flera gånger', () => {
    // Ut till Njunjes, vidare till Tarrekaise och samma väg hem.
    const fram = [dag(1, [KVIKKJOKK, NJUNJES]), dag(2, [NJUNJES, TARREKAISE]), dag(3, [TARREKAISE, TARREKAISE], {}, true), dag(4, [TARREKAISE, NJUNJES]), dag(5, [NJUNJES, KVIKKJOKK])]
    const fran = (punkt: Punkt, vald: number | null) => dagarFran(fram, { punkt }, vald)
    expect([1, 2, 4, 5, null].map((d) => fran(NJUNJES, d))).toEqual([[2], [2], [5], [5], [2, 5]])
    expect([1, 2, 3, 4].map((d) => fran(TARREKAISE, d))).toEqual([[4], [4], [4], [4]])
    expect([1, 5, null].map((d) => fran(KVIKKJOKK, d))).toEqual([[1], [], [1]])
  })

  it('vet var turen går vidare från en stuga, och vad som händer där', () => {
    const [kvikkjokk, njunjes, tarrekaise] = stallen
    expect([kvikkjokk, njunjes, tarrekaise].map((s) => dagarFran(linjer, s, null))).toEqual([[1], [2], []])
    expect(stalletext(linjer, njunjes)).toBe('Dag 1 slutar här, och dag 2 börjar här.')
    expect(stalletext(linjer, tarrekaise)).toBe('Dag 2 slutar här.')
    expect(stalletext([...linjer, dag(3, [TARREKAISE, KVIKKJOKK])], kvikkjokk)).toBe('Turen börjar och slutar här.')
    expect(stalletext(linjer, { ...njunjes, dagar: [], fran: 12.4 })).toBe('Ligger 12 km från leden. Turen går inte hit.')
  })
})

describe('slaIhopNamn', () => {
  it('tar det som ligger i området ur alla filer, och samma båt en gång', () => {
    const bat: [string, Punkt[]] = ['Ritsem', [[17.4, 67.7], [17.5, 67.6]]]
    const fil = (lng: number) => ({ toppar: [['Topp', lng, 67.1, 1500]] as [string, number, number, number][], sjoar: [], broar: [[lng, 67.2]] as Punkt[], batar: [bat] })
    const ut = slaIhopNamn([fil(17), fil(17.9), fil(19)], RAM)
    expect([ut.toppar.length, ut.broar.length, ut.batar]).toEqual([2, 2, [bat]])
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

describe('sokToppar', () => {
  const toppar = [
    { namn: 'Lilla Áhkká', punkt: [17, 67] as Punkt, hojd: 1900 },
    { namn: 'Áhkká', punkt: [17, 67] as Punkt, hojd: 2015 },
    { namn: 'Kierkevare', punkt: [17, 67] as Punkt, hojd: 0 },
  ]

  it('hittar toppen utan de samiska tecknen, och visar inga innan man har skrivit något', () => {
    expect(sokToppar(toppar, 'ahkka').map((t) => t.namn)).toEqual(['Áhkká', 'Lilla Áhkká'])
    expect(sokToppar(toppar, ' ')).toEqual([])
  })
})

describe('natter3D', () => {
  const dag = (nr: number, boende: string | null, vila = false) => ({ dag: { dag: nr, efterTuren: false, etapp: { boende } }, linje: [[17, 67], [17.1, 67]], ...(vila && { vila: true }) }) as unknown as Dagslinje

  it('säger vilken natt det är och hur man sover', () => {
    expect([...natter3D([dag(1, 'stuga'), dag(2, 'talt'), dag(3, null), dag(4, null)])]).toEqual([[1, 'Natt 1 i stuga'], [2, 'Natt 2 i tält'], [3, 'Natt 3']])
  })
  it('slår ihop nätterna när man vilar dagen efter', () => {
    expect(natter3D([dag(1, 'stuga'), dag(2, 'stuga', true), dag(3, null)]).get(1)).toBe('Natt 1 och 2 i stuga')
    expect(natter3D([dag(1, 'talt'), dag(2, 'talt', true), dag(3, 'talt', true), dag(4, 'ingen')]).get(1)).toBe('Natt 1 till 3 i tält')
  })
  it('har ingen natt när man åker hem, men väl om man sover kvar sista dagen', () => {
    expect(natter3D([dag(1, 'ingen'), dag(2, 'ingen')]).size).toBe(0)
    expect(natter3D([dag(1, 'stuga')]).get(1)).toBe('Natt 1 i stuga')
  })
})
