import { describe, expect, it } from 'vitest'
import { bytesval, byteTill, harSak, kanByta, kanFylla, skillnadstext, type Byte } from './byt'
import { viktrader } from './packlista'
import { startvikter } from './vikt'
import type { Forradssak, PackradRad, PackstatusRad } from '@/lib/typer'

const rad = (r: Partial<PackradRad> = {}): PackradRad => ({
  id: 'r', tur_id: 't', namn: 'Anjan 2', kategori: 'talt', underkategori: 'talt', produkt_id: 'anjan', antal: 1, vikt_g: 1800, typ: 'ryggsack',
  bars_av: 'jag', alla: false, gemensam: false, dubblett_ok: false, med: true, notering: null, sortering: 0, ...r,
})
const sak = (s: Partial<Forradssak>): Forradssak => ({
  id: 's', produkt_id: null, namn: 'Sak', kategori: 'talt', underkategori: 'talt', antal: 1, vikt_g: 1000, typ: 'ryggsack', notering: null, ...s,
})
const status = (s: Partial<PackstatusRad> = {}): PackstatusRad => ({ packrad_id: 'r', deltagare_id: 'jag', tur_id: 't', packad: false, namn: null, vikt_g: null, produkt_id: null, ...s })
const enan = sak({ id: 'enan', namn: 'Enan', vikt_g: 1200 })
const nallo = sak({ id: 'nallo', namn: 'Nallo', vikt_g: 2400 })
const utan = sak({ id: 'utan', namn: 'Gamla tältet', vikt_g: null })
const anjan = sak({ id: 'anjan', namn: 'Anjan 2', produkt_id: 'anjan', vikt_g: 1800 })
const tarp = sak({ id: 'tarp', namn: 'Tarpen', underkategori: 'tarp', vikt_g: 300 })

const annat = rad({ id: 'annat', namn: 'Annat', produkt_id: null, vikt_g: 5000 })
const starta = (r: PackradRad, min?: PackstatusRad) => startvikter(viktrader([annat, r], min ? [min] : []), [{ id: 'jag', typ: 'person', matandel: null }], new Map([['jag', { gram: 700, andel: 0, saknas: 0 }]])).get('jag')!

describe('alternativen att byta till', () => {
  it('är både kalsonger och trosor på raden Underkläder ur en startmall', () => {
    const behov = rad({ namn: 'Underkläder', kategori: 'klader', underkategori: 'underklader', produkt_id: null, vikt_g: null })
    const klader = (id: string, underkategori: string) => sak({ id, namn: id, kategori: 'klader', underkategori })
    const v = bytesval([klader('boxer', 'underklader'), klader('trosor', 'trosor'), klader('bh', 'bh')], behov, undefined, null)
    expect(v.sammaSort.map((x) => x.sak.id)).toEqual(['boxer', 'trosor'])
  })

  it('är samma sort, lättast först och utan vikt sist, utan saken jag har nu', () => {
    const v = bytesval([utan, nallo, anjan, tarp, enan, sak({ id: 'x', kategori: 'sova' })], rad(), undefined, starta(rad()))
    expect(v.sammaSort.map((x) => [x.sak.id, x.skillnad])).toEqual([['enan', -600], ['nallo', 600], ['utan', null]])
    expect(v.ovriga.map((x) => x.sak.id)).toEqual(['tarp'])
  })

  it('räknar brännare och kompletta kök som samma sort', () => {
    const kok = rad({ kategori: 'kok', underkategori: 'brannare', produkt_id: 'b' })
    const v = bytesval([sak({ id: 'k', kategori: 'kok', underkategori: 'komplett_kok' }), sak({ id: 'm', kategori: 'kok', underkategori: 'kasa' })], kok, undefined, null)
    expect(v.sammaSort.map((x) => x.sak.id)).toEqual(['k'])
  })

  it('räknar skillnaden med radens antal', () => {
    expect(bytesval([enan], rad({ antal: 3 }), undefined, null).sammaSort[0].skillnad).toBe(-1800)
  })

  it('visar ingen skillnad mot ett behov utan sak', () => {
    const behov = rad({ namn: 'Tält', produkt_id: null, vikt_g: null })
    expect(harSak(behov, undefined)).toBe(false)
    const v = bytesval([enan, sak({ id: 't', namn: 'Tält' })], behov, undefined, starta(behov)).sammaSort
    // En sak som heter som behovet är ändå ett alternativ.
    expect(v.map((x) => x.sak.id)).toEqual(['t', 'enan'])
    expect(v[1]).toMatchObject({ skillnad: null, startvikt: { gram: 6900, saknas: 0 } })
  })
})

describe('att välja sin sak till det gruppen behöver', () => {
  const behov = rad({ namn: 'Brännare', kategori: 'kok', underkategori: 'brannare', produkt_id: null, vikt_g: null, bars_av: null, gemensam: true })
  it('går på en rad utan sak som ingen tar med, för ägare och redigerare', () => {
    expect(kanFylla(behov, 'jag', true)).toBe(true)
    expect(kanFylla(behov, 'jag', false)).toBe(false)
    expect(kanFylla(behov, null, true)).toBe(false)
  })
  it('går inte när raden har en sak, någon tar med den eller alla har var sin', () => {
    expect(kanFylla({ ...behov, vikt_g: 300 }, 'jag', true)).toBe(false)
    expect(kanFylla({ ...behov, produkt_id: 'p' }, 'jag', true)).toBe(false)
    expect(kanFylla({ ...behov, bars_av: 'elis' }, 'jag', true)).toBe(false)
    expect(kanFylla({ ...behov, bars_av: 'jag' }, 'jag', true)).toBe(false)
    expect(kanFylla({ ...behov, alla: true, gemensam: false }, 'jag', true)).toBe(false)
  })
  it('appens gasförslag är ett behov fast det har en vikt, men en egen gasrad med vikt är en sak', () => {
    const gas = { ...behov, namn: 'Gas, 2 × 230 g', underkategori: 'bransle', vikt_g: 780 }
    expect(kanFylla(gas, 'jag', true)).toBe(true)
    expect(kanFylla({ ...gas, namn: 'Min gas' }, 'jag', true)).toBe(false)
  })
})

describe('skillnaden i ord', () => {
  it('säger lättare, tyngre eller lika tung', () => {
    expect([-600, 1200, 0].map(skillnadstext)).toEqual(['600 g lättare', '1,2 kg tyngre', 'Lika tung'])
  })
})

describe('startvikten efter bytet är den man får', () => {
  // Byter på riktigt och räknar om med samma beräkning som sidan använder.
  function efter(byte: Byte, r: PackradRad) {
    return byte.typ === 'rad' ? starta({ ...r, ...byte.andring, storlek: null }) : starta(r, status(byte.modell))
  }
  const fall: [string, PackradRad, PackstatusRad | undefined][] = [
    ['en egen sak', rad(), undefined],
    ['flera av samma', rad({ antal: 3 }), undefined],
    ['en gemensam sak', rad({ gemensam: true }), undefined],
    ['en sak utan vikt', rad({ vikt_g: null }), undefined],
    ['förbrukning', rad({ typ: 'forbrukas' }), undefined],
    ['alla har var sin, ingen modell vald', rad({ alla: true, bars_av: null }), undefined],
    ['alla har var sin, min modell', rad({ alla: true, bars_av: null, antal: 2 }), status({ namn: 'Min', vikt_g: 900 })],
    ['alla har var sin, rad utan vikt', rad({ alla: true, bars_av: null, vikt_g: null }), undefined],
  ]
  for (const [namn, r, min] of fall)
    it(namn, () => {
      for (const v of bytesval([enan, nallo, utan], r, min, starta(r, min)).sammaSort) {
        const ny = efter(byteTill(v.sak, r, min, 'jag', null).byte, r)
        expect(v.startvikt, v.sak.namn).toEqual({ gram: ny.start, saknas: ny.saknas })
      }
    })

  it('sägs inte för det man har på sig eller det som inte ska med', () => {
    for (const r of [rad({ typ: 'kropp' }), rad({ med: false })]) expect(bytesval([enan], r, undefined, starta(r)).sammaSort[0].startvikt).toBeNull()
  })
})

describe('bytet och ångra', () => {
  it('byter saken på raden, tar bort bocken och ger tillbaka allt', () => {
    const r = rad({ storlek: 'L', antal: 2 })
    const { byte, angra } = byteTill({ ...enan, underkategori: 'tarp', storlek: 'M' }, r, status({ packad: true }), 'jag', 'anjan')
    expect(byte).toEqual({ sakId: 'enan', typ: 'rad', rad: r, andring: { namn: 'Enan', vikt_g: 1200, produkt_id: null, underkategori: 'tarp', storlek: 'M' }, packad: { fore: true, efter: false } })
    expect(angra).toEqual({ sakId: 'anjan', typ: 'rad', rad: r, andring: { namn: 'Anjan 2', vikt_g: 1800, produkt_id: 'anjan', underkategori: 'talt', storlek: 'L' }, packad: { fore: false, efter: true } })
  })

  it('behåller radens sort när saken hör till en annan kategori, så att sorten alltid hör till radens kategori', () => {
    const { byte } = byteTill({ ...enan, kategori: 'ovrigt', underkategori: 'annat' }, rad(), undefined, 'jag', null)
    expect(byte).toMatchObject({ andring: { namn: 'Enan', underkategori: 'talt' } })
  })

  it('ändrar bara min modell på det alla har var sin av', () => {
    const r = rad({ alla: true, bars_av: null })
    const { byte, angra } = byteTill(enan, r, status({ packad: true, namn: 'Min', vikt_g: 900, produkt_id: 'p' }), 'jag', null)
    expect(byte).toEqual({ sakId: 'enan', typ: 'modell', modell: status({ namn: 'Enan', vikt_g: 1200 }) })
    expect(angra).toEqual({ sakId: null, typ: 'modell', modell: status({ packad: true, namn: 'Min', vikt_g: 900, produkt_id: 'p' }) })
    expect(byteTill(enan, r, undefined, 'jag', 'min').angra).toEqual({ sakId: 'min', typ: 'modell', modell: status() })
  })

  it('får göras av ägare och redigerare för det de bär, och av alla för sin egen modell', () => {
    expect(kanByta(rad(), 'jag', true)).toBe(true)
    expect(kanByta(rad(), 'jag', false)).toBe(false)
    expect(kanByta(rad({ bars_av: 'elis' }), 'jag', true)).toBe(false)
    expect(kanByta(rad({ alla: true, bars_av: null }), 'jag', false)).toBe(true)
    expect(kanByta(rad({ alla: true, bars_av: null }), null, false)).toBe(false)
  })
})
