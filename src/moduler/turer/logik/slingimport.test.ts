import { describe, expect, it } from 'vitest'
import type { Punkt } from './karta'
import { packaLinje, type Filplats, type Lagerfil } from './kartlager'
import { helaLeden, skapaLedplan, startstallen, strackKm } from './ledplan'
import { ledvag, LOKAL } from './ledvag'
import { andarFor, hittapost, platserIntill, valjSlingor } from './slingimport'

const fil = (linjer: Punkt[][], platser: Filplats[] = []): Lagerfil => ({ leder: [['Rundan', '']], linjer: [[[0], linjer.map(packaLinje)]], platser })
/** En fyrkant på ungefär 2 x 2 km, med ett glapp på 100 meter vid starten. */
const fyrkant: Punkt[] = [[13, 57.001], [13, 57.018], [13.033, 57.018], [13.033, 57], [13, 57]]
const plan = (ruta: string, linjer: Punkt[][]) => {
  const vag = ledvag([{ ruta, fil: fil(linjer) }], 'Rundan')!
  return { vag, plan: skapaLedplan('Rundan', vag, andarFor(vag, [['Byn', 13.001, 56.999]], 'Skogen').map(([namn, lng, lat]) => ({ namn, punkt: [lng, lat] }))) }
}

describe('de lokala lederna', () => {
  it('är en runda när ändarna nästan möts, och man börjar och slutar i orten', () => {
    const { vag, plan: p } = plan(`${LOKAL}rundan`, [fyrkant])
    expect(vag.varv).toBeCloseTo(8, 0)
    expect(startstallen(p).map((s) => s.ort)).toEqual(['Byn'])
    const { start, slut } = helaLeden(p)
    expect([start.ort, slut.ort]).toEqual(['Byn', 'Byn'])
    expect(strackKm({ start, slut })).toBeCloseTo(vag.varv!, 5)
  })

  it('ändrar inget för lederna i kartans rutor', () => {
    expect(ledvag([{ ruta: '13_114', fil: fil([fyrkant]) }], 'Rundan')!.varv).toBeUndefined()
  })

  it('är en runda fast den har en genväg', () => {
    expect(plan(`${LOKAL}rundan`, [[...fyrkant.slice(0, 4), fyrkant[4], fyrkant[0]], [fyrkant[1], [13.016, 57.009], fyrkant[3]]]).vag.varv).toBeCloseTo(8, 0)
  })

  it('tar helheten före delarna, och delarna när helheten inte går att planera', () => {
    expect([...valjSlingor([{ id: 1, far: [], km: 20 }, { id: 2, far: [1], km: 8 }, { id: 3, far: [9], km: 8 }, { id: 4, far: [], km: 2 }])]).toEqual([1, 3])
  })

  it('tar med platserna intill, men inga toaletter', () => {
    const platser: Filplats[] = [['vindskydd', 1300100, 5700200, 'Skyddet'], ['toalett', 1300100, 5700200, 'Toaletten'], ['stuga', 1400000, 5700900, 'Långt bort']]
    expect(platserIntill([fyrkant], platser).map((p) => p[3])).toEqual(['Skyddet'])
  })

  it('blir en rad i Hitta med ett varv, platsen och länet', () => {
    const { vag, plan: p } = plan(`${LOKAL}rundan`, [fyrkant])
    expect(hittapost({ led: 'Rundan', vag, stracka: helaLeden(p), hojder: [100, 130, 90], lan: ['Hallands län'], vid: 'Skogen', kust: false })).toEqual({
      led: 'Rundan', landskap: 'skog', vag: 'En runda vid Skogen', km: 8, hogst: 130, runda: true, varv: true, lan: ['Hallands län'],
    })
  })
})
