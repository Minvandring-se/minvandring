import { describe, expect, it } from 'vitest'
import { andringstext, skiljerText, uppdateratRubrik, andradForTurer, borttagenText, liggerI, samlaTurer, uppdateradText, tolkaKopplingar, turerAttUppdatera, type HamtadKoppling, type SakITur, type Turuppgift } from './sakensTurer'

const idag = '2026-12-22'
const tur = (id: string, t: Partial<SakITur['tur']> = {}) => ({ id, namn: id, avresa: '2027-07-01', hemkomst: '2027-07-05', dagar: 5, ...t })
const sort = { antal: 1, typ: 'ryggsack', kategori: 'talt', underkategori: 'talt' } as const
const kopierad = { vikt_g: 1400, storlek: null, ...sort }
const i = (t: SakITur['tur'], s: Partial<SakITur> = {}): SakITur => ({ sakId: 's', kopierad, ...sort, tur: t, namn: 'Nallo', vikt_g: 1400, storlek: null, alla: false, farAndra: true, ...s })
const sak = (s: object = {}): Turuppgift => ({ id: 's', namn: 'Nallo', vikt_g: 1200, storlek: null, ...sort, ...s })

describe('raderna som sakerna ligger på', () => {
  const rad = (r: object = {}, roll = 'editor'): HamtadKoppling => ({
    sak_id: 's',
    kopierad,
    deltagare: { id: 'jag', roll },
    packrader: { ...sort, namn: 'Tält', vikt_g: null, storlek: null, alla: false, turer: tur('a'), packstatus: [{ deltagare_id: 'elis', namn: 'Hans', vikt_g: 1 }, { deltagare_id: 'jag', namn: 'Min', vikt_g: 900 }], ...r },
  })

  it('är radens uppgifter, och på det alla har var sin av min egen modell', () => {
    expect(tolkaKopplingar([rad({ vikt_g: 1400, storlek: 'L' })])[0]).toMatchObject({ namn: 'Tält', vikt_g: 1400, storlek: 'L', farAndra: true })
    expect(tolkaKopplingar([rad({ alla: true })])[0]).toMatchObject({ namn: 'Min', vikt_g: 900, storlek: null, farAndra: true })
  })

  it('en läsare får bara ändra sin egen modell', () => {
    expect(tolkaKopplingar([rad({}, 'viewer'), rad({ alla: true }, 'viewer')]).map((x) => x.farAndra)).toEqual([false, true])
  })

  it('hoppar över det som saknar tur eller modell', () => {
    expect(tolkaKopplingar([rad({ turer: null }), rad({ alla: true, packstatus: [] }), { sak_id: 's', kopierad: null, deltagare: null, packrader: null }])).toEqual([])
  })
})

describe('en fråga om flera saker', () => {
  const a = { tur: tur('a'), andringar: ['får vikten 90 g'] }
  const b = { tur: tur('b', { avresa: '2027-06-01' }), andringar: ['får vikten 90 g'] }
  const fraga = [{ sak: { id: '1', namn: 'Kåsa' }, turer: [a, b] }, { sak: { id: '2', namn: 'Kniv' }, turer: [a] }]

  it('tar varje tur en gång, närmast först, med sakens namn före ändringen', () => {
    expect(samlaTurer(fraga).map((t) => [t.tur.id, t.andringar])).toEqual([['b', ['Kåsa: får vikten 90 g']], ['a', ['Kåsa: får vikten 90 g', 'Kniv: får vikten 90 g']]])
    expect(samlaTurer([fraga[1]])[0].andringar).toEqual(['Får vikten 90 g'])
  })

  it('kvittot räknar bara sakerna i de valda turerna', () => {
    expect(uppdateradText(fraga, new Set(['a', 'b']))).toBe('2 saker är uppdaterade i 2 turer.')
    expect(uppdateradText(fraga, new Set(['b']))).toBe('Kåsa är uppdaterad i 1 tur.')
  })
})

describe('Uppdatera dina turer?', () => {
  it('gäller det som turerna kopierar, inte anteckningen', () => {
    expect(andradForTurer(sak(), sak({ notering: 'x', storlek: ' ' }))).toBe(false)
    for (const andring of [{ namn: 'Ny' }, { vikt_g: 1 }, { vikt_g: null }, { storlek: 'M' }, { antal: 2 }, { typ: 'kropp' }, { kategori: 'sova', underkategori: null }, { underkategori: 'tarp' }]) expect(andradForTurer(sak(), sak(andring))).toBe(true)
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

  it('antalet, sorten och var saken bärs följer med när raden har kvar det den fick', () => {
    const ny = sak({ vikt_g: 1400, antal: 2, typ: 'kropp', underkategori: 'tarp' })
    expect(turerAttUppdatera(ny, [i(tur('a'))], idag)[0].andringar).toEqual(['1 st blir 2 st', 'i ryggsäcken blir på kroppen', 'flyttas till Tarp'])
  })

  it('det man har valt själv i turen lämnas, liksom gruppens rad när alla har var sin', () => {
    const ny = sak({ vikt_g: 1400, antal: 4, typ: 'kropp', underkategori: 'tarp' })
    const egna = i(tur('a'), { antal: 2, typ: 'forbrukas', underkategori: null })
    expect(turerAttUppdatera(ny, [egna, i(tur('b'), { alla: true }), i(tur('c'), { kopierad: null }), i(tur('d'), { kopierad: { vikt_g: 1400, storlek: null } })], idag)).toEqual([])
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
  it('säger också när antalet, sorten och var saken bärs ändrades', () => {
    const fore = { ...sak('Kåsa', 50), antal: 1, typ: 'ryggsack', kategori: 'kok', underkategori: 'kasa' } as const
    expect(andringstext({ fore, efter: { ...fore, antal: 2, typ: 'kropp', underkategori: 'bestick' } })).toMatch(/^Kåsa: 1 st blev 2 st, i ryggsäcken blev på kroppen, flyttades till /)
  })
  it('räknar turerna som skiljer sig', () => {
    expect([skiljerText(1), skiljerText(2)]).toEqual(['Skiljer sig från 1 kommande tur.', 'Skiljer sig från 2 kommande turer.'])
  })
  it('räknar sakerna', () => {
    expect([uppdateratRubrik(1), uppdateratRubrik(3)]).toEqual(['1 sak uppdaterades från ditt förråd', '3 saker uppdaterades från ditt förråd'])
  })
})
