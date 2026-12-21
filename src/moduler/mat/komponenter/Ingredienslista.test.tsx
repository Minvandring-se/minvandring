import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Ingredienslista } from '@/moduler/mat/komponenter/Ingredienslista'
import { mangdrubrik, type Ingrediensfalt } from '@/moduler/mat/logik/mat'

const lista = (falt: Ingrediensfalt[], portioner: number | null) =>
  renderToStaticMarkup(<Ingredienslista id="t" falt={falt} onAndra={() => {}} varor={[]} varuetikett="I turen" portioner={portioner} />)
const rad = (extra: Partial<Ingrediensfalt>): Ingrediensfalt => ({ vara: 'Ris', mangd: '400', enhet: 'g', gram: '', kcal: '', protein: '', ...extra })

describe('Ingredienslista', () => {
  it('säger för hur många portioner mängderna gäller', () => {
    expect(mangdrubrik(4)).toBe('Mängder för 4 portioner')
    expect(mangdrubrik(1)).toBe('Mängder för 1 portion')
    expect(mangdrubrik(null)).toBe('Mängder per portion')
    expect(lista([rad({})], 4)).toContain('Mängder för 4 portioner')
  })

  it('visar näringen från valet, och Ange näring själv bara när den saknas', () => {
    const med = lista([rad({ kcal: '350', protein: '7' })], 4)
    expect(med).toContain('350 kcal och 7 g protein per 100 g')
    expect(med).toContain('Ändra näringen')
    expect(med).not.toContain('Ange näring själv')
    expect(lista([rad({})], 4)).toContain('Ange näring själv')
  })

  it('räknar summan per portion av mängderna för alla', () => {
    // 400 g ris för 4 är 100 g per portion, 350 kcal.
    expect(lista([rad({ kcal: '350', protein: '7' })], 4)).toMatch(/Per portion: (<!-- -->)?350 kcal/)
  })

  it('visar vikten från en vanlig ingrediens i stället för fältet, med Ändra vikt', () => {
    const agg = lista([rad({ vara: 'Ägg', mangd: '2', enhet: 'st', gram: '100', vikter: { gPerSt: 50, gPerDl: null } })], 4)
    expect(agg).toContain('Väger ca 100 g')
    expect(agg).toContain('Ändra vikt')
    expect(agg).not.toContain('Väger, i gram')
    // Utan mängd står vikten för en enhet.
    expect(lista([rad({ vara: 'Vetemjöl', mangd: '', enhet: 'msk', vikter: { gPerSt: null, gPerDl: 56 } })], 4)).toMatch(/1 msk väger ca (<!-- -->)?8,4 g/)
    // En enhet som listan saknar vikt för ger fältet som vanligt.
    expect(lista([rad({ vara: 'Ägg', mangd: '1', enhet: 'dl', vikter: { gPerSt: 50, gPerDl: null } })], 4)).toContain('Väger, i gram')
  })
})
