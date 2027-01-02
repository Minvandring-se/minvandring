import { describe, expect, it } from 'vitest'
import type { Etappdag } from '@/moduler/turer/logik/etapper'
import { harStugtid, stangdaNatter, stangdStuga, STUGTIDER } from '@/moduler/turer/logik/stugtider'
import type { Etapp } from '@/lib/typer'

const natt = (n: string, v: Partial<Etapp> = {}): Etappdag => ({
  dag: 2,
  efterTuren: false,
  etapp: { id: '1', tur_id: 't', dag: 2, fran: 'A', till: n, km: 10, natt: n, boende: 'stuga', bokad: false, notering: null, linje: null, led: null, ...v },
})

describe('stängda stugor', () => {
  it('säger till när Sylarna inte har öppnat, och när den gör det', () => {
    expect(stangdStuga('2027-07-05', natt('Sylarnas Fjällstation'))).toMatchObject({ stuga: 'Sylarna', oppnar: '2027-07-15' })
    expect(stangdStuga('2027-07-14', natt('Sylarnas Fjällstation'))).toBeNull()
    expect([harStugtid('2027-07-14', natt('Sylarna')), harStugtid('2031-07-14', natt('Sylarna')), harStugtid('2027-07-14', natt('Okänd'))]).toEqual([true, false, false])
    expect(stangdStuga('2027-10-05', natt('STF Sylarna'))).toMatchObject({ oppnar: null })
    expect(stangdaNatter('2027-07-05', [natt('Sylarna')])).toEqual([2])
  })

  it('säger ingenting när vi inte vet: ett annat år, en annan stuga, tält eller inget datum', () => {
    expect(stangdStuga('2026-07-05', natt('Sylarna'))).toBeNull()
    expect(stangdStuga('2027-07-05', natt('Vår stuga'))).toBeNull()
    expect(stangdStuga('2027-07-05', natt('Sylarna', { boende: 'talt' }))).toBeNull()
    expect(stangdStuga(null, natt('Sylarna'))).toBeNull()
  })

  it('säger till att Vaimok är stängd i mitten av februari', () => {
    expect(stangdStuga('2027-02-11', natt('Vaimok Fjällstuga'))).toMatchObject({ oppnar: '2027-02-26' })
  })

  it('har perioder i ordning', () => {
    for (const { oppet } of STUGTIDER) expect(oppet.flat()).toEqual([...oppet.flat()].sort())
  })
})
