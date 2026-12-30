import { describe, expect, it } from 'vitest'
import { arKlar, dagtext, matIOversikten } from './matIOversikten'
import { dagssummor, matdagar, matsummering, ratterSomSaknar, type Matdata } from './mat'
import type { Maltid, Maltidsrad, Matatare, Matprodukt, Ratt } from '@/lib/typer'

const pase = { id: 'p', marke: 'Real', namn: 'Stew', svenskt_namn: 'Gryta', vikt_torr_g: 100, portioner: 1, kcal: 600, protein_g: 20 } as Matprodukt
const ratt = (id: string, namn: string, matprodukt_id: string | null = null): Ratt => ({ id, namn, matprodukt_id, ansvarig: null, klart: false })
const rad = (dag: number, maltid: Maltid, ratt_id: string): Maltidsrad => ({ id: `${dag}-${maltid}-${ratt_id}`, dag, maltid, ratt_id, sortering: 0, bars_av: null, alla_delar: false })
const plan = (maltider: Maltidsrad[], atare: Matatare[] = []): Matdata & { pasar: Map<string, Matprodukt>; atare: Matatare[] } => ({
  ratter: [ratt('g', 'Real Stew', 'p'), ratt('h', 'Äter hemma'), ratt('b', 'Bröd')],
  ingredienser: [],
  varor: [],
  pasar: new Map([['p', pase]]),
  maltider,
  atare,
})

describe('Maten på översikten', () => {
  it('visar varje vandringsdag och reservdagen bara med mat', () => {
    const dagar = matIOversikten(plan([rad(1, 'lunch', 'g'), rad(1, 'lunch', 'b')]), matdagar(8, 1), ['a', 'b'])
    expect(dagar).toHaveLength(8)
    expect(dagar[0].maltider.map((m) => m.text)).toEqual([null, 'Gryta + 1 till', null])
    expect(dagar[0].maltider.map(arKlar)).toEqual([false, true, false])
    expect(dagar[1].maltider.some(arKlar)).toBe(false)
    expect(matIOversikten(plan([rad(-1, 'middag', 'g')]), matdagar(1, 1), ['a']).map((d) => d.dag.dag)).toEqual([1, -1])
  })

  it('är inte klar när någon saknar mat', () => {
    const [d] = matIOversikten(plan([rad(1, 'lunch', 'g')], [{ maltid_id: '1-lunch-g', deltagare_id: 'a' }]), matdagar(1, 0), ['a', 'b'])
    expect(d.maltider[1].saknar).toBe(1)
    expect(arKlar(d.maltider[1])).toBe(false)
    expect(dagtext(d, (m) => m)).toBe('Dag 1. frukost: saknas. lunch: Gryta, 1 saknar mat. middag: saknas.')
  })
})

describe('Äter hemma', () => {
  const hel = (dag: number) => (['frukost', 'lunch', 'middag'] as const).map((m) => rad(dag, m, 'g'))

  it('gör måltiden klar utan att räknas som mat som saknar vikt', () => {
    const p = plan([rad(1, 'frukost', 'h'), rad(1, 'lunch', 'g'), rad(1, 'middag', 'g')])
    const [s] = dagssummor(p, matdagar(1, 0), ['a'])
    expect(s).toMatchObject({ saknas: [], annanstans: true })
    expect(ratterSomSaknar(p, matdagar(1, 0))).toEqual({ energi: [], protein: [], vikt: [] })
  })

  it('räknar snittet bara på hela dagar när det finns någon', () => {
    const dagar = matdagar(3, 0)
    const p = plan([rad(1, 'frukost', 'h'), rad(1, 'middag', 'g'), rad(1, 'lunch', 'g'), ...hel(2), rad(3, 'frukost', 'g')])
    expect(matsummering(dagssummor(p, dagar, ['a']))).toMatchObject({ snittKcal: 1800, helaDagar: 1, lagsta: { kcal: 1800, dag: { dag: 2 } } })
    expect(matsummering(dagssummor(plan([rad(3, 'frukost', 'g')]), dagar, ['a']))).toMatchObject({ snittKcal: 600, helaDagar: 0 })
  })
})
