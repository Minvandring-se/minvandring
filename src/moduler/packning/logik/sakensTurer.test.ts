import { describe, expect, it } from 'vitest'
import { andringstext, uppdateratRubrik, andradForTurer, borttagenText, liggerI, tolkaKopplingar, turerAttUppdatera, type HamtadKoppling, type SakITur } from './sakensTurer'

const idag = '2026-12-22'
const tur = (id: string, t: Partial<SakITur['tur']> = {}) => ({ id, namn: id, avresa: '2027-07-01', hemkomst: '2027-07-05', dagar: 5, ...t })
const i = (t: SakITur['tur'], s: Partial<SakITur> = {}): SakITur => ({ sakId: 's', tur: t, namn: 'Nallo', vikt_g: 1400, storlek: null, alla: false, farAndra: true, ...s })
const sak = (s: object = {}) => ({ id: 's', namn: 'Nallo', vikt_g: 1200, storlek: null, ...s })

describe('raderna som sakerna ligger på', () => {
  const rad = (r: object = {}, roll = 'editor'): HamtadKoppling => ({
    sak_id: 's',
    deltagare: { id: 'jag', roll },
    packrader: { namn: 'Tält', vikt_g: null, storlek: null, alla: false, turer: tur('a'), packstatus: [{ deltagare_id: 'elis', namn: 'Hans', vikt_g: 1 }, { deltagare_id: 'jag', namn: 'Min', vikt_g: 900 }], ...r },
  })

  it('är radens uppgifter, och på det alla har var sin av min egen modell', () => {
    expect(tolkaKopplingar([rad({ vikt_g: 1400, storlek: 'L' })])[0]).toMatchObject({ namn: 'Tält', vikt_g: 1400, storlek: 'L', farAndra: true })
    expect(tolkaKopplingar([rad({ alla: true })])[0]).toMatchObject({ namn: 'Min', vikt_g: 900, storlek: null, farAndra: true })
  })

  it('en läsare får bara ändra sin egen modell', () => {
    expect(tolkaKopplingar([rad({}, 'viewer'), rad({ alla: true }, 'viewer')]).map((x) => x.farAndra)).toEqual([false, true])
  })

  it('hoppar över det som saknar tur eller modell', () => {
    expect(tolkaKopplingar([rad({ turer: null }), rad({ alla: true, packstatus: [] }), { sak_id: 's', deltagare: null, packrader: null }])).toEqual([])
  })
})

describe('Uppdatera dina turer?', () => {
  it('gäller namnet, vikten och storleken, inte antal eller anteckning', () => {
    expect(andradForTurer(sak(), sak({ antal: 3, notering: 'x', storlek: ' ' }))).toBe(false)
    for (const andring of [{ namn: 'Ny' }, { vikt_g: 1 }, { vikt_g: null }, { storlek: 'M' }]) expect(andradForTurer(sak(), sak(andring))).toBe(true)
  })

  it('frågar bara om turer som inte är slut, där något skiljer och jag får ändra', () => {
    const rader = [
      i(tur('sedan', { avresa: '2027-08-01', hemkomst: null })),
      i(tur('utan datum', { avresa: null, hemkomst: null })),
      i(tur('slut', { avresa: '2026-07-01', hemkomst: '2026-07-05' })),
      i(tur('pågår', { avresa: '2026-12-20', hemkomst: '2026-12-22' })),
      i(tur('redan rätt'), { vikt_g: 1200 }),
      i(tur('läsare'), { farAndra: false }),
      i(tur('annan sak'), { sakId: 'x' }),
    ]
    expect(turerAttUppdatera(sak(), rader, idag).map((t) => t.tur.id)).toEqual(['pågår', 'sedan', 'utan datum'])
  })

  it('säger vad som ändras, en gång per tur', () => {
    const t = tur('a')
    const [svar] = turerAttUppdatera(sak({ namn: 'Nallo GT', storlek: 'L' }), [i(t, { storlek: 'M' }), i(t, { alla: true }), i(t, { vikt_g: null })], idag)
    expect(svar.andringar.map((x) => x.replaceAll('\u00a0', ' '))).toEqual(['Nallo blir Nallo GT', '1,4 kg blir 1,2 kg', 'storlek M blir L', 'får vikten 1,2 kg', 'får storlek L'])
  })

  it('en sak utan vikt eller storlek lämnar turens', () => {
    expect(turerAttUppdatera(sak({ vikt_g: null }), [i(tur('a'), { storlek: 'M' })], idag)).toEqual([])
  })
})

describe('Ligger i', () => {
  const rader = [i(tur('gammal', { avresa: '2025-07-01', hemkomst: '2025-07-03' })), i(tur('nyss', { avresa: '2026-08-01', hemkomst: '2026-08-03' })), i(tur('b', { avresa: null })), i(tur('a')), i(tur('a'))]

  it('visar varje tur en gång, de kommande först och de tidigare med den senaste först', () => {
    expect(liggerI('s', rader, idag).map((t) => t.id)).toEqual(['a', 'b', 'nyss', 'gammal'])
    expect(liggerI('x', rader, idag)).toEqual([])
  })

  it('säger var det borttagna ligger kvar', () => {
    expect(borttagenText(['x'], rader)).toBe('1 sak borttagen')
    expect(borttagenText(['s'], rader)).toBe('1 sak borttagen. Ligger kvar i 4 turer.')
    expect(borttagenText(['x', 's'], rader.slice(3))).toBe('2 saker borttagna. Ligger kvar i 1 tur.')
  })
})

describe('raden om det som uppdaterades från förrådet', () => {
  const sak = (namn: string, vikt_g: number | null, storlek: string | null = null) => ({ namn, vikt_g, storlek })
  it('säger vad som ändrades', () => {
    expect(andringstext({ fore: sak('Tält', 2000), efter: sak('Tält', 1500) })).toBe('Tält: 2 kg blev 1,5 kg')
    expect(andringstext({ fore: sak('Kåsa', null), efter: sak('Kåsa', 0) })).toBe('Kåsa: fick vikten 0 g')
    expect(andringstext({ fore: sak('Jacka', 300, 'M'), efter: sak('Ny jacka', 300, 'L') })).toBe('Ny jacka: hette Jacka, storlek M blev L')
    expect(andringstext({ fore: sak('Byxa', 300), efter: sak('Byxa', 310, 'S') })).toBe('Byxa: 300 g blev 310 g, fick storlek S')
  })
  it('räknar sakerna', () => {
    expect([uppdateratRubrik(1), uppdateratRubrik(3)]).toEqual(['1 sak uppdaterades från ditt förråd', '3 saker uppdaterades från ditt förråd'])
  })
})
