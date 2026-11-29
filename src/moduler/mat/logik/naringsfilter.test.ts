import { describe, expect, it } from 'vitest'
import { TOMT_FILTER } from './kost'
import type { Naringskort } from './matkatalog'
import {
  antalNaringsfilter,
  arBra,
  filtreraNaring,
  MYCKET_ENERGI_KCAL,
  MYCKET_PROTEIN_G,
  naringsfilterFranAdress,
  naringsfilterTillAdress,
  sorteraNaring,
  TOMT_NARINGSFILTER,
  TORRT_VATTEN_G,
  vaxla,
} from './naringsfilter'

const kost = { vegetarisk: true, vegansk: false, glutenfri: true, laktosfri: true, allergener: [] }
const kort = (id: string, andra: Partial<Naringskort> = {}): Naringskort => ({
  id,
  marke: null,
  namn: `Livsmedel ${id}`,
  grupp: null,
  nyckel: null,
  kcal: 100,
  protein: 5,
  vatten: 50,
  kost,
  ...andra,
})

describe('arBra', () => {
  it('räknar mycket energi, mycket protein och torrt från gränserna', () => {
    expect(arBra(kort('a', { kcal: MYCKET_ENERGI_KCAL }), 'energi')).toBe(true)
    expect(arBra(kort('a', { kcal: MYCKET_ENERGI_KCAL - 1 }), 'energi')).toBe(false)
    expect(arBra(kort('a', { protein: MYCKET_PROTEIN_G }), 'protein')).toBe(true)
    expect(arBra(kort('a', { vatten: TORRT_VATTEN_G }), 'torrt')).toBe(true)
    expect(arBra(kort('a', { vatten: TORRT_VATTEN_G + 1 }), 'torrt')).toBe(false)
  })

  it('räknar aldrig ett värde som saknas som bra', () => {
    expect(arBra(kort('a', { kcal: null }), 'energi')).toBe(false)
    expect(arBra(kort('a', { vatten: null }), 'torrt')).toBe(false)
  })
})

describe('filtreraNaring', () => {
  const lista = [kort('a', { kcal: 600, protein: 20, vatten: 5, marke: 'Pågen' }), kort('b', { kcal: 450, protein: 3, vatten: 30 }), kort('c', { kcal: 50 })]

  it('kräver allt som är bra för packningen samtidigt', () => {
    expect(filtreraNaring(lista, { ...TOMT_NARINGSFILTER, bra: ['energi'] }, TOMT_FILTER, () => false).map((k) => k.id)).toEqual(['a', 'b'])
    expect(filtreraNaring(lista, { ...TOMT_NARINGSFILTER, bra: ['energi', 'torrt'] }, TOMT_FILTER, () => false).map((k) => k.id)).toEqual(['a'])
  })

  it('filtrerar på märke utan hänsyn till stora bokstäver, och på favoriter', () => {
    expect(filtreraNaring(lista, { ...TOMT_NARINGSFILTER, marke: 'pågen' }, TOMT_FILTER, () => false).map((k) => k.id)).toEqual(['a'])
    expect(filtreraNaring(lista, { ...TOMT_NARINGSFILTER, favoriter: true }, TOMT_FILTER, (id) => id === 'c').map((k) => k.id)).toEqual(['c'])
  })

  it('följer kostvalen', () => {
    expect(filtreraNaring(lista, TOMT_NARINGSFILTER, { val: ['vegansk'], utan: [] }, () => false)).toEqual([])
  })
})

describe('sorteraNaring', () => {
  const lista = [kort('a', { namn: 'Bröd', kcal: 250, protein: null }), kort('b', { namn: 'Ägg', kcal: null, protein: 13 }), kort('c', { namn: 'Nötter', kcal: 600, protein: 20 })]

  it('sorterar på namn, mest energi eller mest protein, med det som saknar värde sist', () => {
    expect(sorteraNaring(lista, 'namn').map((k) => k.id)).toEqual(['a', 'c', 'b'])
    expect(sorteraNaring(lista, 'energi').map((k) => k.id)).toEqual(['c', 'a', 'b'])
    expect(sorteraNaring(lista, 'protein').map((k) => k.id)).toEqual(['c', 'b', 'a'])
  })
})

describe('adressen', () => {
  it('läser och skriver filtret, och hoppar över okända grupper och val', () => {
    const p = new URLSearchParams('del=livsmedel&grupp=frukt,okand,kott&bra=torrt,energi,x&favoriter=1&ordning=protein')
    const f = naringsfilterFranAdress(p, ['kott', 'frukt'])
    expect(f).toEqual({ grupper: ['kott', 'frukt'], bra: ['energi', 'torrt'], favoriter: true, marke: '', ordning: 'protein' })
    expect(naringsfilterTillAdress(f, new URLSearchParams('del=livsmedel')).toString()).toBe('del=livsmedel&grupp=kott%2Cfrukt&bra=energi%2Ctorrt&favoriter=1&ordning=protein')
    expect(naringsfilterTillAdress(TOMT_NARINGSFILTER, p).toString()).toBe('del=livsmedel')
  })

  it('räknar de valda filtren och växlar ett val', () => {
    expect(antalNaringsfilter({ ...TOMT_NARINGSFILTER, grupper: ['a', 'b'], bra: ['energi'], favoriter: true }, { val: ['vegansk'], utan: [] })).toBe(5)
    expect(vaxla(['a', 'b'], 'a')).toEqual(['b'])
    expect(vaxla(['a'], 'b')).toEqual(['a', 'b'])
  })
})
