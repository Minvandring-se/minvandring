import { describe, expect, it } from 'vitest'
import type { Punkt } from '@/moduler/turer/logik/karta'
import { arHundparker, hundstopp, hundtext } from '@/moduler/turer/logik/hundregler'

const fil = JSON.parse(Object.values(import.meta.glob<string>('/public/osm/hundparker.json', { query: '?raw', import: 'default', eager: true }))[0]) as unknown
if (!arHundparker(fil)) throw new Error('Filen har fel form')
const { parker } = fil
const gang = (dag: number, linje: Punkt[], led: string | null = null) => ({ dag, linje, led })
// Njunjes till Såmmarlappa i Tarradalen, Stáloluokta till Låddejåhkå mitt i Padjelanta, och Kungsleden genom Sareks östra hörn.
const TARRADALEN: Punkt[] = [[17.35, 66.95], [17.25, 66.99], [17.15, 67.03]]
const PADJELANTA: Punkt[] = [[16.7, 67.32], [16.78, 67.36], [16.85, 67.42]]
const SAREK: Punkt[] = [[17.7, 67.3], [17.75, 67.32], [17.8, 67.34]]

describe('hund i nationalparkerna', () => {
  it('har gränserna för alla sex parkerna', () => {
    expect(parker.map((p) => p.namn)).toEqual(['Muddus', 'Padjelanta', 'Pieljekaise', 'Sarek', 'Stora Sjöfallet', 'Vadvetjåkka'])
  })
  it('säger till om dagarna i parken men inte om dagarna utanför', () => {
    const stopp = hundstopp(parker, [gang(2, TARRADALEN), gang(5, PADJELANTA), gang(6, PADJELANTA)], '2027-07-10')
    expect(stopp).toEqual([{ park: 'Padjelanta', dagar: [5, 6] }])
    expect(hundtext(stopp)).toBe('Hund får inte följa med genom Padjelanta (dagarna 5 och 6).')
  })
  it('säger inget 1 januari till 30 april, men när datum saknas', () => {
    expect(hundstopp(parker, [gang(1, PADJELANTA)], '2027-04-30')).toEqual([])
    expect(hundstopp(parker, [gang(1, PADJELANTA), gang(2, PADJELANTA)], '2027-04-30')).toEqual([{ park: 'Padjelanta', dagar: [2] }])
    expect(hundstopp(parker, [gang(1, PADJELANTA)], null)).toHaveLength(1)
  })
  it('släpper igenom Kungsleden i Sarek men inte i Padjelanta', () => {
    expect(hundstopp(parker, [gang(1, SAREK)], '2027-07-10')).toEqual([{ park: 'Sarek', dagar: [1] }])
    expect(hundstopp(parker, [gang(1, SAREK, 'Kungsleden')], '2027-07-10')).toEqual([])
    expect(hundstopp(parker, [gang(1, PADJELANTA, 'Kungsleden')], '2027-07-10')).toHaveLength(1)
  })
})
