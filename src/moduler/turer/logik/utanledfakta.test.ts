import { describe, expect, it } from 'vitest'
import { farUtanLed, UTAN_LED_FAKTA, utanLedFakta } from '@/moduler/turer/logik/utanledfakta'

describe('fakta om stugor utan led på kartan', () => {
  it('hittas åt båda hållen och med kartans namn', () => {
    expect(utanLedFakta('Nallo', 'Vistasstuga')).toBe(utanLedFakta('Vistas', 'Nallo'))
    expect(utanLedFakta('Kårsavagge', 'Låktatjåkkastugan')?.text).toContain('10 km')
    expect(utanLedFakta('Tarfala', 'Kebnekaise Fjällstation')?.led).toBe(true)
  })

  it('blandar inte ihop Abisko med Abiskojaure', () => {
    expect(utanLedFakta('Låktatjåkkastugan', 'Abisko Turiststation')).not.toBeNull()
    expect(utanLedFakta('Låktatjåkkastugan', 'Abiskojaure')).toBeNull()
  })

  it('föreslår aldrig en egen väg över glaciärerna vid Tarfala', () => {
    for (const ort of ['Sälka', 'Singi', 'Nallo', 'Kaitumjaure']) {
      expect(farUtanLed('Tarfala', ort)).toBe(false)
      expect(farUtanLed(ort, 'Tarfala')).toBe(false)
    }
    expect(farUtanLed('Tarfala', 'Vistasstuga')).toBe(true)
    expect(farUtanLed('Nallo', 'Sälka')).toBe(true)
  })

  it('har en källa för varje par och inga tankstreck', () => {
    for (const f of UTAN_LED_FAKTA) {
      expect(f.lasMer).toMatch(/^https:\/\/www\.naturkartan\.se\//)
      expect(f.text).not.toMatch(/[–—]/)
    }
  })
})
