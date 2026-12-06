import { describe, expect, it } from 'vitest'
import { bandEnergi, helaTurenPaDagen, helaTurensEnergi, snabbmangd, SNABBVAL, standardTurbarare, tolkaTurfalt, turmangd } from './helaTuren'
import { ALLA_DELAR, turportioner, type Matdata } from './mat'
import { tolkaVanligaIngredienser } from './vanligaIngredienser'
import csv from '../data/vanliga-ingredienser.csv?raw'
import type { Ingrediens, Ratt, Vara } from '@/lib/typer'

const choklad = { namn: 'Mjölkchoklad', kcal_per_100g: 550, protein_per_100g: 7, gPerSt: null, gPerDl: null }
const notter = { namn: 'Nötter', kcal_per_100g: 600, protein_per_100g: 20, gPerSt: null, gPerDl: 60 }

describe('SNABBVAL', () => {
  it('pekar bara på vanliga ingredienser som finns', () => {
    const vanliga = tolkaVanligaIngredienser(csv)
    for (const s of SNABBVAL) {
      if (s.vanlig) expect(vanliga.map((v) => v.namn), s.namn).toContain(s.vanlig)
    }
  })

  it('fyller i snacks per person och dag och räknar om basvarorna till hela gruppen', () => {
    const val = (namn: string) => SNABBVAL.find((s) => s.namn === namn)!
    expect([val('Choklad'), val('Nötter'), val('Godis'), val('Chips'), val('Torkad frukt')].map((s) => [s.perDag, s.enhet, s.delas])).toEqual([
      [50, 'g', false],
      [50, 'g', false],
      [50, 'g', false],
      [30, 'g', false],
      [50, 'g', false],
    ])
    expect(['Kaffe', 'Te', 'Kryddor'].every((n) => val(n).delas)).toBe(true)
    expect(snabbmangd(val('Choklad'), false, 4, 5)).toBe(50)
    // Kaffe 2 tsk per person och dag, för 4 personer i 5 dagar.
    expect(snabbmangd(val('Kaffe'), true, 4, 5)).toBe(40)
    // Bara jag i en tur utan dagar räknas som en person och en dag.
    expect(snabbmangd(val('Kaffe'), true, 1, 0)).toBe(2)
  })
})

describe('tolkaTurfalt', () => {
  it('kopplar till den vanliga ingrediensen med energin och räknar vikten från mängden', () => {
    expect(tolkaTurfalt({ namn: 'Choklad', mangd: '100', enhet: 'g' }, choklad)).toEqual({
      ok: true,
      namn: 'Choklad',
      rader: [{ vara: 'Mjölkchoklad', mangd: 100, enhet: 'g', gram: 100, kcalPer100g: 550, proteinPer100g: 7, varukatalogId: null }],
    })
    // 2 dl nötter à 60 g per dl.
    const svar = tolkaTurfalt({ namn: 'Nötter', mangd: '2', enhet: 'dl' }, notter)
    expect(svar.ok && svar.rader[0]).toMatchObject({ vara: 'Nötter', mangd: 2, enhet: 'dl', gram: 120 })
  })

  it('sparar fritext utan koppling, och utan mängd när den saknas', () => {
    const svar = tolkaTurfalt({ namn: ' Torkad mango ', mangd: '', enhet: 'g' }, null)
    expect(svar).toEqual({ ok: true, namn: 'Torkad mango', rader: [{ vara: 'Torkad mango', mangd: null, enhet: null, gram: null, kcalPer100g: null, proteinPer100g: null, varukatalogId: null }] })
    // En butiksvara ur sökningen följer med, så att allergenerna är kända.
    const butik = tolkaTurfalt({ namn: 'Marabou Mjölkchoklad', mangd: '50', enhet: 'g' }, { ...choklad, namn: 'Marabou Mjölkchoklad', varukatalogId: 'v1' })
    expect(butik.ok && butik.rader[0]).toMatchObject({ vara: 'Marabou Mjölkchoklad', gram: 50, varukatalogId: 'v1' })
    // Utan vikt per st blir vikten tom, aldrig noll.
    const te = tolkaTurfalt({ namn: 'Te', mangd: '10', enhet: 'st' }, null)
    expect(te.ok && te.rader[0].gram).toBeNull()
  })

  it('stoppar tomt namn, fel mängd och för stor vikt', () => {
    expect(tolkaTurfalt({ namn: ' ', mangd: '', enhet: 'g' }, null)).toMatchObject({ ok: false })
    expect(tolkaTurfalt({ namn: 'Godis', mangd: 'mycket', enhet: 'g' }, null)).toMatchObject({ ok: false })
    expect(tolkaTurfalt({ namn: 'Godis', mangd: '0', enhet: 'g' }, null)).toMatchObject({ ok: false })
    expect(tolkaTurfalt({ namn: 'Godis', mangd: '6', enhet: 'kg' }, null)).toMatchObject({ ok: false })
    // En volym som blir över 5 kg sparas utan vikt.
    const mycket = tolkaTurfalt({ namn: 'Nötter', mangd: '100', enhet: 'dl' }, notter)
    expect(mycket.ok && mycket.rader[0].gram).toBeNull()
  })
})

const ratt = (id: string): Ratt => ({ id, namn: id, matprodukt_id: null, ansvarig: null, klart: false })
const vara = (id: string, kcal: number | null): Vara => ({ id, namn: id, kcal_per_100g: kcal, protein_per_100g: 5, extra_g: 0, varifran: 'kopa', ansvarig: null, klart: false })
const ing = (ratt_id: string, vara_id: string, mangd: number, enhet: Ingrediens['enhet'], gram: number | null): Ingrediens => ({ id: `${ratt_id}-${vara_id}`, ratt_id, vara_id, mangd, enhet, gram_per_portion: gram })

describe('turmangd', () => {
  const data = { ingredienser: [ing('choklad', 'mjolkchoklad', 100, 'g', 100), ing('kaffe', 'snabbkaffe', 20, 'tsk', 40)] }
  it('säger om mängden gäller per person och dag eller för gruppen', () => {
    expect(turmangd('choklad', false, data)).toBe('100 g per person och dag')
    expect(turmangd('kaffe', true, data)).toBe('20 tsk för gruppen')
    expect(turmangd('tom', true, data)).toBeNull()
  })
})

describe('helaTurensEnergi', () => {
  const personer = ['anna', 'erik']
  const data = (extra: Partial<Matdata> = {}): Matdata => ({
    ratter: [ratt('choklad'), ratt('kaffe'), ratt('fritext')],
    ingredienser: [ing('choklad', 'mjolkchoklad', 100, 'g', 100), ing('kaffe', 'snabbkaffe', 20, 'tsk', 40)],
    varor: [vara('mjolkchoklad', 550), vara('snabbkaffe', 250)],
    pasar: new Map(),
    maltider: [],
    turmat: [
      { id: 't1', ratt_id: 'choklad', sortering: 0, delas: false },
      { id: 't2', ratt_id: 'kaffe', sortering: 1, delas: true },
    ],
    ...extra,
  })

  it('räknar per person och dag, och delar en sak för gruppen på personerna och dagarna', () => {
    // Choklad 550 kcal per person och dag, och kaffe 100 kcal för gruppen på 2 personer och 2 dagar: 550 + 25.
    expect(helaTurensEnergi(data(), personer, 2)).toEqual({ kcal: 575, minst: false })
  })

  it('räknar efter dem som äter', () => {
    expect(helaTurensEnergi(data({ atare: [{ maltid_id: 't1', deltagare_id: 'anna' }] }), personer, 1)).toEqual({ kcal: 325, minst: false })
  })

  it('säger minst när en sak saknar energi, och null när Hela turen är tom eller saknar dagar', () => {
    const utan = data({ turmat: [{ id: 't3', ratt_id: 'fritext', sortering: 0, delas: false }] })
    expect(helaTurensEnergi(utan, personer, 3)).toEqual({ kcal: 0, minst: true })
    expect(helaTurensEnergi(data({ turmat: [] }), personer, 3)).toBeNull()
    expect(helaTurensEnergi(data(), personer, 0)).toBeNull()
    expect(helaTurensEnergi(data(), [], 3)).toBeNull()
  })

  it('räknar för en person bara det hen äter, och hens del av det som delas', () => {
    // Anna äter bara kaffet, 100 kcal för gruppen på 2 personer och 2 dagar.
    const d = data({ atare: [{ maltid_id: 't1', deltagare_id: 'erik' }] })
    expect(helaTurensEnergi(d, personer, 2, 'anna')).toEqual({ kcal: 25, minst: false })
    expect(helaTurensEnergi(d, personer, 2, 'erik')).toEqual({ kcal: 575, minst: false })
  })
})

describe('helaTurenPaDagen', () => {
  const personer = ['anna', 'erik']
  const data = (extra: Partial<Matdata> = {}): Matdata => ({
    ratter: [ratt('choklad'), ratt('kaffe')],
    ingredienser: [ing('choklad', 'mjolkchoklad', 50, 'g', 50), ing('kaffe', 'snabbkaffe', 8, 'tsk', 16)],
    varor: [vara('mjolkchoklad', 550), vara('snabbkaffe', 250)],
    pasar: new Map(),
    maltider: [],
    turmat: [
      { id: 't2', ratt_id: 'kaffe', sortering: 1, delas: true },
      { id: 't1', ratt_id: 'choklad', sortering: 0, delas: false },
    ],
    ...extra,
  })

  it('visar dagens del per person, och delar det som är för gruppen på ätarna och dagarna', () => {
    // Kaffe 8 tsk för 2 personer i 2 dagar: 2 tsk per person och dag.
    const svar = helaTurenPaDagen(data(), personer, 2, null)
    expect(svar.saker.map((s) => [s.rattId, s.mangd, s.ensam])).toEqual([
      ['choklad', '50 g', null],
      ['kaffe', '2 tsk', null],
    ])
    expect(svar.energi).toEqual(helaTurensEnergi(data(), personer, 2))
  })

  it('säger vem som äter när bara en gör det, och visar bara det den valda personen äter', () => {
    const d = data({ atare: [{ maltid_id: 't1', deltagare_id: 'erik' }] })
    expect(helaTurenPaDagen(d, personer, 2, null).saker.map((s) => s.ensam)).toEqual(['erik', null])
    expect(helaTurenPaDagen(d, personer, 2, 'anna').saker.map((s) => s.rattId)).toEqual(['kaffe'])
    expect(helaTurenPaDagen(d, personer, 2, 'anna').energi).toEqual(helaTurensEnergi(d, personer, 2, 'anna'))
  })

  it('skriver energin avrundad till tiotal, och minst när något saknar energi', () => {
    expect(bandEnergi({ kcal: 306, minst: false }, true)).toBe('+ ca 310 kcal per person')
    expect(bandEnergi({ kcal: 306, minst: true }, false)).toBe('+ minst 300 kcal')
    expect(bandEnergi({ kcal: 0, minst: true }, true)).toBeNull()
    expect(bandEnergi(null, true)).toBeNull()
  })

  it('är tomt utan saker', () => {
    expect(helaTurenPaDagen(data({ turmat: [] }), personer, 2, null)).toEqual({ saker: [], energi: null })
  })
})

describe('turportioner', () => {
  it('räknar per ätare och vandringsdag, en för gruppen, och ingenting utan ätare', () => {
    expect(turportioner(false, 3, 5)).toBe(15)
    expect(turportioner(true, 3, 5)).toBe(1)
    expect(turportioner(false, 2, 0)).toBe(2)
    expect(turportioner(true, 0, 5)).toBe(0)
  })
})

describe('standardTurbarare', () => {
  it('låter var och en bära sin del per person och dag, men aldrig det som är för hela gruppen', () => {
    expect(standardTurbarare(false, 3, 'jag')).toBe(ALLA_DELAR)
    expect(standardTurbarare(false, 1, 'jag')).toBe('jag')
    expect(standardTurbarare(true, 3, 'jag')).toBe('jag')
  })
})
