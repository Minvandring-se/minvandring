import { describe, expect, it } from 'vitest'
import { arBetyg, arSvar, MAX_LARDOM } from '@/moduler/komihag'
import { statusKarta } from '@/moduler/packning'
import { INGA_SVAR, MATSVAR, perKategori, sakerJagHade, SVAR_MAX, svarSomLardomar, turAttFraga, type Medsak } from './efterTuren'
import type { PackradRad, PackstatusRad } from '@/lib/typer'

const tur = (id: string, avresa: string | null, hemkomst: string | null = avresa) => ({ id, namn: id, avresa, hemkomst, dagar: null, skapad: '2026-01-01' })
const aldrig = () => false

describe('svarSomLardomar', () => {
  it('gör en lärdom per besvarad fråga, i rätt ämne', () => {
    expect(svarSomLardomar({ anvandeInte: ['Campingstol', 'Extra tröja'], anvandeInteAnnat: ' Kortlek ', saknade: [' Myggnät ', '', 'Tofflor'], mat: 'lagom', matkommentar: '', gas: 'lite', gaskommentar: 'Slut dag 4', minns: [' Boka stugan tidigt ', 'Gå före åtta', ' '], betyg: '4' })).toEqual([
      { amne: 'packning', text: 'Använde aldrig: Campingstol, Extra tröja, Kortlek' },
      { amne: 'packning', text: 'Saknade: Myggnät, Tofflor' },
      { amne: 'mat', text: 'Maten: lagom' },
      { amne: 'mat', text: 'Gasen: för lite. Slut dag 4' },
      { amne: 'ovrigt', text: 'Till nästa tur: Boka stugan tidigt' },
      { amne: 'ovrigt', text: 'Till nästa tur: Gå före åtta' },
      { amne: 'ovrigt', text: 'Betyg: 4 av 5' },
    ])
  })

  it('hoppar över tomma svar, och en kommentar om maten räcker', () => {
    expect(svarSomLardomar(INGA_SVAR)).toEqual([])
    expect(svarSomLardomar({ ...INGA_SVAR, saknade: ['   '], mat: 'lagom' })).toEqual([{ amne: 'mat', text: 'Maten: lagom' }])
    expect(svarSomLardomar({ ...INGA_SVAR, gaskommentar: 'Mer choklad' })).toEqual([{ amne: 'mat', text: 'Gasen: Mer choklad' }])
  })

  it('skiljer betyget från det man ska komma ihåg', () => {
    expect(svarSomLardomar({ ...INGA_SVAR, minns: ['Gå tidigare'], betyg: '5' }).map((l) => arBetyg(l.text))).toEqual([false, true])
  })

  it('delar en lång lista och får aldrig en för lång lärdom', () => {
    const namn = Array.from({ length: 30 }, (_, i) => `Sak nummer ${i} med ett långt namn`)
    const rader = svarSomLardomar({ anvandeInte: ['x'.repeat(120), ...namn], anvandeInteAnnat: 'å'.repeat(SVAR_MAX), saknade: ['y'.repeat(SVAR_MAX), 'q'.repeat(SVAR_MAX)], mat: 'mycket', matkommentar: 'z'.repeat(SVAR_MAX), gas: 'mycket', gaskommentar: 'v'.repeat(SVAR_MAX), minns: ['w'.repeat(SVAR_MAX)], betyg: '1' })
    for (const r of rader) {
      expect(r.text.length).toBeLessThanOrEqual(MAX_LARDOM)
      expect(arSvar(r.text)).toBe(true)
    }
    for (const n of namn) expect(rader.some((r) => r.text.includes(n))).toBe(true)
    expect(MATSVAR.map((m) => m.namn)).toEqual(['Lagom', 'För lite', 'För mycket'])
  })
})

describe('sakerJagHade', () => {
  const rad = (id: string, r: Partial<PackradRad>) => ({ id, namn: id, antal: 1, vikt_g: 100, typ: 'ryggsack', med: true, alla: false, gemensam: false, bars_av: null, ...r }) as PackradRad
  const status = statusKarta([
    { packrad_id: 'sovsäck', deltagare_id: 'jag', namn: 'Min sovsäck', vikt_g: 900, behovs_inte: false },
    { packrad_id: 'stavar', deltagare_id: 'jag', namn: null, vikt_g: null, behovs_inte: true },
  ] as PackstatusRad[])

  it('tar det jag bar och min egen modell, tyngst först, men inte det andra bar eller jag inte behövde', () => {
    const rader = [rad('mugg', { bars_av: 'jag' }), rad('sovsäck', { alla: true }), rad('stavar', { alla: true }), rad('tält', { bars_av: 'anna' }), rad('hemma', { bars_av: 'jag', med: false }), rad('mugg2', { namn: 'mugg', bars_av: 'jag' })]
    expect(sakerJagHade(rader, status, 'jag').map((s) => s.namn)).toEqual(['Min sovsäck', 'mugg'])
  })
})

describe('perKategori', () => {
  const sak = (namn: string, kategori: string, underkategori: string | null = null) => ({ namn, kategori, underkategori }) as Medsak

  it('delar sakerna i underkategorier i förrådets ordning, med resten sist under Övrigt', () => {
    const k = perKategori([sak('Tarp', 'talt', 'tarp'), sak('Snöre', 'talt'), sak('Halti', 'talt', 'talt'), sak('Påse', 'packning')])
    expect(k.map((x) => [x.nyckel, x.namn.length, x.under.map((u) => [u.etikett, u.namn])])).toEqual([
      ['packning', 1, [[null, ['Påse']]]],
      ['talt', 3, [['Tält', ['Halti']], ['Tarp', ['Tarp']], ['Övrigt', ['Snöre']]]],
    ])
  })
})

describe('turAttFraga', () => {
  const turer = [tur('gammal', '2027-05-01', '2027-05-05'), tur('ny', '2027-06-01', '2027-06-05'), tur('kommande', '2027-08-01'), tur('utan', null)]

  it('frågar om den senaste turen från dagen efter hemkomsten och i 30 dagar', () => {
    expect(turAttFraga(turer, [], '2027-06-05', aldrig)?.id).toBeUndefined()
    expect(turAttFraga(turer, [], '2027-06-06', aldrig)?.id).toBe('ny')
    expect(turAttFraga(turer, [], '2027-07-05', aldrig)?.id).toBe('ny')
    expect(turAttFraga(turer, [], '2027-07-06', aldrig)).toBeNull()
  })

  it('frågar inte när man har svarat eller valt att slippa, men en egen lärdom från turen räknas inte som svar', () => {
    expect(turAttFraga(turer, [{ tur_id: 'ny', text: 'Maten och gasen: lagom' }], '2027-06-10', aldrig)).toBeNull()
    expect(turAttFraga(turer, [{ tur_id: 'ny', text: 'Ta med tofflor' }], '2027-06-10', aldrig)?.id).toBe('ny')
    expect(turAttFraga(turer, [], '2027-06-10', (id) => id === 'ny')).toBeNull()
  })
})
