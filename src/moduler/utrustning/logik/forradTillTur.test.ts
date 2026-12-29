import { describe, expect, it } from 'vitest'
import { turdatum, packraderTillTur, turerAttPackaI, type MinTur } from './forradTillTur'
import type { Forradssak } from '@/lib/typer'

const tur = (namn: string, avresa: string | null, roll = 'owner'): MinTur => ({ turId: namn, namn, avresa, hemkomst: null, dagar: 3, deltagareId: `d-${namn}`, roll })

describe('turerAttPackaI', () => {
  it('visar bara turer där man får ändra packlistan', () => {
    expect(turerAttPackaI([tur('A', null, 'viewer'), tur('B', null, 'editor'), tur('C', null)], '2026-11-29').map((t) => t.namn)).toEqual(['B', 'C'])
  })

  it('kommande turer först, närmast först, sedan utan datum och sist de som har varit', () => {
    const turer = [tur('Förra året', '2025-08-01'), tur('Utan datum', null), tur('Fjällen', '2027-07-10'), tur('Sörmland', '2026-12-04'), tur('I somras', '2026-07-01')]
    expect(turerAttPackaI(turer, '2026-11-29').map((t) => t.namn)).toEqual(['Sörmland', 'Fjällen', 'Utan datum', 'I somras', 'Förra året'])
  })

  it('räknar en tur som börjar i dag som kommande', () => {
    expect(turerAttPackaI([tur('Gammal', '2026-01-01'), tur('I dag', '2026-11-29')], '2026-11-29')[0].namn).toBe('I dag')
  })
})

describe('packraderTillTur', () => {
  const sak = { id: 's', produkt_id: 'p', namn: 'Kajka 85', kategori: 'packning', underkategori: 'ryggsack', antal: 1, vikt_g: 3390, typ: 'ryggsack', notering: 'min' } as Forradssak
  const mal = { turId: 't1', deltagareId: 'd1' }

  it('Jag: man bär saken själv', () => {
    expect(packraderTillTur([sak], mal, 'jag').rader[0]).toMatchObject({ tur_id: 't1', namn: 'Kajka 85', vikt_g: 3390, bars_av: 'd1', alla: false, gemensam: false, notering: null })
  })

  it('Gemensam: man bär den åt gruppen', () => {
    expect(packraderTillTur([sak], mal, 'gemensam').rader[0]).toMatchObject({ bars_av: 'd1', gemensam: true, alla: false })
  })

  it('Alla har var sin: raden är behovet och saken är min egen modell', () => {
    const { rader, modeller } = packraderTillTur([sak], mal, 'alla')
    expect(rader[0]).toMatchObject({ namn: 'Ryggsäck', vikt_g: null, bars_av: null, alla: true, gemensam: false })
    expect(modeller[0]).toMatchObject({ packrad_id: rader[0].id, deltagare_id: 'd1', namn: 'Kajka 85', vikt_g: 3390 })
  })
})

describe('turdatum', () => {
  it('visar datumet, och att en tur har varit', () => {
    const t = { avresa: '2026-08-12', hemkomst: '2026-08-16', dagar: 5 }
    expect(turdatum(t, '2026-08-01')).toBe('12–16 augusti 2026')
    expect(turdatum(t, '2026-08-14')).toBe('12–16 augusti 2026')
    expect(turdatum(t, '2026-12-29')).toBe('Tidigare, 12–16 augusti 2026')
    expect(turdatum({ avresa: null, hemkomst: null, dagar: null }, '2026-12-29')).toBe('Inget datum')
  })
})
