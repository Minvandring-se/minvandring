import { describe, expect, it } from 'vitest'
import { helaTurensEnergi, SNABBVAL, tolkaTurfalt, turmangd } from './helaTuren'
import type { Matdata } from './mat'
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
})

describe('tolkaTurfalt', () => {
  it('kopplar till den vanliga ingrediensen med energin och räknar vikten från mängden', () => {
    expect(tolkaTurfalt({ namn: 'Choklad', mangd: '100', enhet: 'g' }, choklad)).toEqual({
      ok: true,
      namn: 'Choklad',
      rader: [{ vara: 'Mjölkchoklad', mangd: 100, enhet: 'g', gram: 100, kcalPer100g: 550, proteinPer100g: 7 }],
    })
    // 2 dl nötter à 60 g per dl.
    const svar = tolkaTurfalt({ namn: 'Nötter', mangd: '2', enhet: 'dl' }, notter)
    expect(svar.ok && svar.rader[0]).toMatchObject({ vara: 'Nötter', mangd: 2, enhet: 'dl', gram: 120 })
  })

  it('sparar fritext utan koppling, och utan mängd när den saknas', () => {
    const svar = tolkaTurfalt({ namn: ' Torkad mango ', mangd: '', enhet: 'g' }, null)
    expect(svar).toEqual({ ok: true, namn: 'Torkad mango', rader: [{ vara: 'Torkad mango', mangd: null, enhet: null, gram: null, kcalPer100g: null, proteinPer100g: null }] })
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
  it('säger om mängden gäller per person eller för gruppen', () => {
    expect(turmangd('choklad', false, data)).toBe('100 g per person')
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

  it('delar energin med personerna och vandringsdagarna, med en delad sak en gång', () => {
    // Choklad 550 kcal per person × 2 och kaffe 100 kcal för gruppen: 1 200 kcal på 2 personer och 3 dagar.
    expect(helaTurensEnergi(data(), personer, 3)).toEqual({ kcal: 200, minst: false })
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
})
