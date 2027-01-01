import { describe, expect, it } from 'vitest'
import { packvikter } from './vikt'
import { statusKarta, statusnyckel, viktrader } from './packlista'
import { attSpara, BLANDADE_SORTER, efterSparning, forstaValen, harAndring, kopplingarFor, kvittotext, ledigaRader, medMal, medVal, sakforslag, vemBarText, type Sakforslag, type Turlista, type Valen } from './tillPacklistan'
import { KATEGORIER } from '@/moduler/utrustning'
import type { Forradssak, PackradRad, PackstatusRad } from '@/lib/typer'

const sak = (id: string, namn: string, kategori: string, underkategori: string | null, r: Partial<Forradssak> = {}): Forradssak => ({
  id, produkt_id: null, namn, kategori, underkategori, antal: 1, vikt_g: 100, typ: 'ryggsack', notering: null, ...r,
})
const rad = (id: string, namn: string, kategori: string, underkategori: string | null, r: Partial<PackradRad> = {}): PackradRad => ({
  id, tur_id: 't', namn, kategori, underkategori, produkt_id: null, antal: 1, vikt_g: null, typ: 'ryggsack', bars_av: null, alla: false, gemensam: true, dubblett_ok: false, med: true, notering: null, sortering: 1, storlek: null, ...r,
})
const allas = (id: string, namn: string, kategori: string, underkategori: string, r: Partial<PackradRad> = {}) => rad(id, namn, kategori, underkategori, { alla: true, gemensam: false, ...r })
const status = (packrad_id: string, r: Partial<PackstatusRad> = {}): PackstatusRad => ({ packrad_id, deltagare_id: 'jag', tur_id: 't', packad: false, namn: null, vikt_g: null, produkt_id: null, ...r })
const lista = (rader: PackradRad[], r: Partial<Turlista> = {}): Turlista => ({
  turId: 't',
  mittId: 'jag',
  deltagare: [
    { id: 'jag', namn: 'Jag', typ: 'person', roll: 'owner', user_id: 'u1' },
    { id: 'kompis', namn: 'Kompis', typ: 'person', roll: 'editor', user_id: null },
  ],
  rader,
  status: [],
  kopplingar: new Map(),
  ...r,
})

const vega = sak('vega', 'Optimus Vega', 'kok', 'brannare', { produkt_id: 'p-vega', vikt_g: 178 })
const kastruller = sak('kastrull', 'Trangia Pot Micro 0.5 L', 'kok', 'kastrull', { produkt_id: 'p-pot', vikt_g: 60, antal: 3 })

const mal = (v: Valen, id: string) => v.get(id)!.mal
const start = (saker: Forradssak[], l: Turlista): [Sakforslag[], Valen] => {
  const f = sakforslag(saker, l)
  return [f, forstaValen(f, l)]
}
const nyttId = (sakId: string) => `ny-${sakId}`
/** Listan så som den ser ut efteråt, med mina kopplingar, som när den hämtas igen. */
function spara(l: Turlista, f: Sakforslag[], v: Valen, id = nyttId): Turlista {
  const plan = attSpara(f, v, l, id)
  const kopplingar = new Map(l.kopplingar)
  for (const k of [...kopplingarFor(plan, l.turId), ...plan.nya.kopplingar]) kopplingar.set(k.packrad_id, k.sak_id)
  return { ...l, ...efterSparning(l, plan), kopplingar }
}
const bas = (l: Turlista, id: string) => packvikter(viktrader(l.rader, l.status), l.deltagare.map((d) => ({ id: d.id, typ: d.typ, matandel: null }))).get(id)!.bas

describe('Halvön: min brännare och två av mina tre kastruller, som kompisen bär', () => {
  const tur = lista([rad('r1', 'Tält', 'talt', 'talt'), rad('r2', 'Brännare', 'kok', 'brannare'), rad('r3', 'Gas', 'kok', 'bransle')])
  const [f, v0] = start([vega, kastruller], tur)
  const kast = f.find((x) => x.sak.id === 'kastrull')!
  const v = medVal(v0, kast, { antal: 2, vem: 'kompis' }, tur)
  const efter = spara(tur, f, v)

  it('fyller den öppna raden Brännare, och kastrullerna blir en ny rad', () => {
    expect(mal(v, 'vega')).toEqual({ typ: 'fyll', radId: 'r2' })
    expect(mal(v, 'kastrull')).toEqual({ typ: 'ny' })
    expect(efter.rader).toHaveLength(4)
    expect(efter.rader.find((r) => r.id === 'r2')).toMatchObject({ namn: 'Optimus Vega', vikt_g: 178, produkt_id: 'p-vega', antal: 1, bars_av: 'jag', gemensam: true })
    expect(efter.rader.find((r) => r.id === 'ny-kastrull')).toMatchObject({ namn: 'Trangia Pot Micro 0.5 L', antal: 2, bars_av: 'kompis', gemensam: true })
    expect(efter.rader.find((r) => r.id === 'r3')).toMatchObject({ namn: 'Gas', vikt_g: null })
  })

  it('räknar vikten på den som bär', () => {
    expect(bas(efter, 'jag')).toBe(178)
    expect(bas(efter, 'kompis')).toBe(120)
    expect(vemBarText(f, v, tur)).toBe('Av det här bär du 178\u00a0g och Kompis 120\u00a0g.'.replaceAll('\u00a0', ' '))
  })

  it('säger vad som hände', () => {
    expect(kvittotext(attSpara(f, v, tur, nyttId))).toBe('Optimus Vega fyllde Brännare. 2 × Trangia Pot Micro 0.5 L lades till.')
  })

  it('samma bekräftelse två gånger ger inga dubbletter', () => {
    expect(spara(efter, f, v).rader).toEqual(efter.rader)
  })

  it('väljer man samma saker igen finns de redan, och inget sparas', () => {
    const [f2, v2] = start([vega, kastruller], efter)
    expect(mal(v2, 'vega')).toEqual({ typ: 'finns', radId: 'r2' })
    expect(v2.get('kastrull')).toMatchObject({ mal: { typ: 'finns', radId: 'ny-kastrull' }, antal: 2, vem: 'kompis' })
    expect(f2.some((x) => harAndring(x, v2.get(x.sak.id)!))).toBe(false)
    expect(attSpara(f2, v2, efter, nyttId)).toEqual({ andringar: [], modeller: [], nya: { rader: [], modeller: [], kopplingar: [] } })
  })

  it('den tredje kastrullen går att lägga till, på samma rad eller som en egen hos mig', () => {
    const [f2, v2] = start([kastruller], efter)
    const fler = medVal(v2, f2[0], { antal: 3 }, efter)
    const plan = attSpara(f2, fler, efter, nyttId)
    expect(plan.andringar).toMatchObject([{ typ: 'andra', till: { antal: 3 } }])
    expect(Object.keys(plan.andringar[0].till)).toEqual(['antal'])
    expect(kvittotext(plan)).toBe('Trangia Pot Micro 0.5 L ändrades.')

    const egen = medMal(v2, f2[0], { typ: 'ny' }, efter)
    expect(egen.get('kastrull')).toMatchObject({ antal: 1, vem: 'jag' })
    const tredje = spara(efter, f2, egen, () => 'ny-2')
    expect(bas(tredje, 'jag')).toBe(178 + 60)
    expect(bas(tredje, 'kompis')).toBe(120)
  })
})

describe('sakforslag', () => {
  it('samma kategori räcker inte: en kastrull fyller aldrig Brännare eller Gas', () => {
    const [f, v] = start([kastruller], lista([rad('r1', 'Brännare', 'kok', 'brannare'), rad('r2', 'Gas', 'kok', 'bransle')]))
    expect(f[0].passar).toEqual([])
    expect(mal(v, 'kastrull')).toEqual({ typ: 'ny' })
  })

  it('en rad som redan har en sak skrivs aldrig över, och inte heller en rad som någon annan bär', () => {
    const rader = [
      rad('vikt', 'Kök', 'kok', 'brannare', { vikt_g: 300 }),
      rad('produkt', 'Primus Micron', 'kok', 'brannare', { produkt_id: 'p2' }),
      rad('annans', 'Brännare', 'kok', 'brannare', { bars_av: 'kompis' }),
      rad('kopplad', 'Brännare', 'kok', 'brannare', { bars_av: 'jag' }),
      rad('packad', 'Kök', 'kok', 'brannare', { bars_av: 'jag' }),
      rad('inte-med', 'Kök', 'kok', 'brannare', { med: false }),
    ]
    const l = lista(rader, { kopplingar: new Map([['kopplad', 'en-annan-sak']]), status: [status('packad', { packad: true })] })
    const [f, v] = start([vega], l)
    expect(f[0].passar).toEqual([])
    expect(mal(v, 'vega')).toEqual({ typ: 'ny' })
  })

  it('en brännare passar på Kök, och min egen öppna rad går också att fylla', () => {
    expect(mal(start([vega], lista([rad('r', 'Kök', 'kok', 'komplett_kok')]))[1], 'vega')).toEqual({ typ: 'fyll', radId: 'r' })
    expect(mal(start([vega], lista([rad('r', 'Brännare', 'kok', 'brannare', { bars_av: 'jag', gemensam: false })]))[1], 'vega')).toEqual({ typ: 'fyll', radId: 'r' })
  })

  it('passar flera rader väljer man själv', () => {
    const l = lista([rad('a', 'Brännare', 'kok', 'brannare'), rad('b', 'Kök', 'kok', 'brannare')])
    const [f, v] = start([vega], l)
    expect(mal(v, 'vega')).toBeNull()
    expect(ledigaRader(f[0], v).map((t) => t.rad.id)).toEqual(['a', 'b'])
    expect(harAndring(f[0], v.get('vega')!)).toBe(false)
    expect(attSpara(f, medMal(v, f[0], { typ: 'fyll', radId: 'b' }, l), l, nyttId).andringar.map((a) => a.fore.id)).toEqual(['b'])
  })

  it('en rad med ett eget namn eller ett gasförslag med vikt byts inte utan svar', () => {
    const eget = lista([rad('a', 'Farfars stormkök', 'kok', 'brannare')])
    expect(mal(start([vega], eget)[1], 'vega')).toBeNull()
    const gas = sak('gas', 'Primus Power Gas', 'kok', 'bransle', { vikt_g: 390, typ: 'forbrukas' })
    expect(mal(start([gas], lista([rad('g', 'Gas, 2 × 230 g', 'kok', 'bransle', { vikt_g: 780 })]))[1], 'gas')).toBeNull()
    expect(mal(start([gas], lista([rad('g', 'Gas', 'kok', 'bransle')]))[1], 'gas')).toEqual({ typ: 'fyll', radId: 'g' })
    // Står Brännare öppen bredvid är det den som fylls.
    expect(mal(start([vega], lista([...eget.rader, rad('b', 'Brännare', 'kok', 'brannare')]))[1], 'vega')).toEqual({ typ: 'fyll', radId: 'b' })
  })

  it('två saker tar aldrig samma rad', () => {
    const micron = sak('micron', 'Primus Micron', 'kok', 'brannare')
    const l = lista([rad('a', 'Brännare', 'kok', 'brannare')])
    const [f, v] = start([vega, micron], l)
    expect(mal(v, 'vega')).toEqual({ typ: 'fyll', radId: 'a' })
    expect(mal(v, 'micron')).toEqual({ typ: 'ny' })
    expect(ledigaRader(f[1], v)).toEqual([])
    // Blir Vega en egen rad är Brännare ledig för den andra.
    expect(ledigaRader(f[1], medMal(v, f[0], { typ: 'ny' }, l)).map((t) => t.rad.id)).toEqual(['a'])
  })

  it('sorter med helt olika saker kräver mer än sorten', () => {
    const borste = sak('borste', 'Tandborste', 'hygien', 'toalett')
    expect(mal(start([borste], lista([allas('a', 'Toapapper', 'hygien', 'toalett')]))[1], 'borste')).toEqual({ typ: 'ny' })
    expect(mal(start([borste], lista([allas('a', 'Tandborste och tandkräm', 'hygien', 'toalett')]))[1], 'borste')).toBeNull()
    expect(mal(start([sak('x', 'Nyckel', 'ovrigt', null)], lista([rad('a', 'Nyckel', 'ovrigt', null)]))[1], 'x')).toEqual({ typ: 'fyll', radId: 'a' })
    const nycklar = KATEGORIER.flatMap((k) => k.under.map((u) => u.nyckel as string))
    expect(BLANDADE_SORTER.filter((s) => !nycklar.includes(s))).toEqual([])
  })

  it('håller isär jacka och byxor, och frågar när plagget inte går att se', () => {
    const l = lista([allas('j', 'Regnjacka', 'klader', 'regnklader'), allas('b', 'Regnbyxor', 'klader', 'regnklader', { sortering: 2 })])
    const byxor = sak('byxor', 'Keb Eco-Shell Trousers', 'klader', 'regnklader')
    const jacka = sak('jacka', 'Keb Eco-Shell Jacket', 'klader', 'regnklader')
    const [, v] = start([byxor, jacka], l)
    expect(mal(v, 'byxor')).toEqual({ typ: 'fyll', radId: 'b' })
    expect(mal(v, 'jacka')).toEqual({ typ: 'fyll', radId: 'j' })
    expect(mal(start([sak('x', 'Bergans Letto', 'klader', 'regnklader')], l)[1], 'x')).toBeNull()
    expect(mal(start([sak('m', 'Ulvang Rim', 'klader', 'huvudbonad')], lista([allas('m', 'Mössa', 'klader', 'huvudbonad')]))[1], 'm')).toEqual({ typ: 'fyll', radId: 'm' })
  })
})

describe('det som redan är med', () => {
  it('kopplingen säger det, även när kompisen bär och raden har bytt namn', () => {
    const l = lista([rad('r', 'Köket', 'kok', 'brannare', { vikt_g: 178, bars_av: 'kompis' })], { kopplingar: new Map([['r', 'vega']]) })
    expect(mal(start([vega], l)[1], 'vega')).toEqual({ typ: 'finns', radId: 'r' })
  })

  it('ligger saken på flera rader räknas alla, så att en ny rad bara får det som är kvar hemma', () => {
    const flera = lista(
      [rad('r1', 'Trangia Pot Micro 0.5 L', 'kok', 'kastrull', { produkt_id: 'p-pot', vikt_g: 60, bars_av: 'kompis' }), rad('r2', 'Trangia Pot Micro 0.5 L', 'kok', 'kastrull', { produkt_id: 'p-pot', vikt_g: 60, bars_av: 'jag', sortering: 2 })],
      { kopplingar: new Map([['r1', 'kastrull'], ['r2', 'kastrull']]) },
    )
    const [[f], v] = start([kastruller], flera)
    expect(f).toMatchObject({ finns: { id: 'r1' }, antalMed: 2, hosAndra: null })
    expect(harAndring(f, v.get('kastrull')!)).toBe(false)
    expect(medMal(v, f, { typ: 'ny' }, flera).get('kastrull')!.antal).toBe(1)
  })

  it('någon annans likadana sak är inte min, men den nämns', () => {
    const l = lista([rad('r', 'Optimus Vega', 'kok', 'brannare', { produkt_id: 'p-vega', vikt_g: 178, bars_av: 'kompis' })])
    const [f, v] = start([vega], l)
    expect(f[0].finns).toBeNull()
    expect(f[0].hosAndra?.id).toBe('r')
    expect(mal(v, 'vega')).toEqual({ typ: 'ny' })
  })

  it('en äldre rad utan koppling känns igen hos mig, men inte om raden är en annan av mina saker', () => {
    const min = rad('r', 'Kåsa', 'kok', 'kasa', { vikt_g: 40, bars_av: 'jag', gemensam: false })
    const kasa = sak('kasa', 'Kåsa', 'kok', 'kasa')
    expect(mal(start([kasa], lista([min]))[1], 'kasa')).toEqual({ typ: 'finns', radId: 'r' })
    expect(mal(start([kasa], lista([min], { kopplingar: new Map([['r', 'min-andra-kasa']]) }))[1], 'kasa')).toEqual({ typ: 'ny' })
  })

  it('att byta bärare eller antal ändrar bara det, och någon som ingen bär är gemensam', () => {
    const l = lista([rad('r', 'Optimus Vega', 'kok', 'brannare', { vikt_g: 178, bars_av: 'jag', gemensam: false })], { kopplingar: new Map([['r', 'vega']]) })
    const [f, v] = start([vega], l)
    expect(attSpara(f, medVal(v, f[0], { vem: 'kompis' }, l), l, nyttId).andringar[0].till).toEqual({ bars_av: 'kompis', gemensam: true })
    expect(attSpara(f, medVal(v, f[0], { vem: 'ingen' }, l), l, nyttId).andringar[0].till).toEqual({ bars_av: null, gemensam: true })
    // Fram och tillbaka är ingen ändring.
    expect(harAndring(f[0], medVal(medVal(v, f[0], { vem: 'kompis' }, l), f[0], { vem: 'jag' }, l).get('vega')!)).toBe(false)
  })
})

describe('alla har var sin', () => {
  const dun = sak('dun', 'Sovsäck dun', 'sova', 'sovsack', { vikt_g: 980 })

  it('min sak blir min egen på gruppens rad, och raden och de andras val ändras inte', () => {
    const l = lista([allas('s', 'Sovsäck', 'sova', 'sovsack')], { status: [status('s', { packad: true }), status('s', { deltagare_id: 'kompis', namn: 'Fjällräven Polar', vikt_g: 1500 })] })
    const [f, v] = start([dun], l)
    const plan = attSpara(f, v, l, nyttId)
    expect(plan.andringar).toEqual([])
    expect(plan.modeller).toEqual([{ sakId: 'dun', radnamn: 'Sovsäck', modell: { packrad_id: 's', deltagare_id: 'jag', tur_id: 't', packad: true, namn: 'Sovsäck dun', vikt_g: 980, produkt_id: null } }])
    const efter = spara(l, f, v)
    expect(efter.rader).toEqual(l.rader)
    expect(bas(efter, 'jag')).toBe(980)
    expect(bas(efter, 'kompis')).toBe(1500)
    expect(statusKarta(efter.status).get(statusnyckel('s', 'kompis'))?.namn).toBe('Fjällräven Polar')
    expect(mal(start([dun], efter)[1], 'dun')).toEqual({ typ: 'finns', radId: 's' })
    expect(kvittotext(plan)).toBe('Sovsäck dun fyllde Sovsäck.')
  })

  it('en rad jag har svarat på, eller inte behöver, är inte öppen', () => {
    const l = (s: PackstatusRad) => lista([allas('s', 'Sovsäck', 'sova', 'sovsack')], { status: [s] })
    expect(sakforslag([dun], l(status('s', { namn: 'Min andra', vikt_g: 700 })))[0].passar).toEqual([])
    expect(sakforslag([dun], l(status('s', { behovs_inte: true })))[0].passar).toEqual([])
  })

  it('en ny rad alla har var sin av heter som sorten', () => {
    const l = lista([])
    const [f, v] = start([dun], l)
    const plan = attSpara(f, medVal(v, f[0], { vem: 'alla' }, l), l, nyttId)
    expect(plan.nya.rader).toMatchObject([{ id: 'ny-dun', namn: 'Sovsäck', vikt_g: null, alla: true, gemensam: false, bars_av: null }])
    expect(plan.nya.modeller).toMatchObject([{ packrad_id: 'ny-dun', deltagare_id: 'jag', namn: 'Sovsäck dun', vikt_g: 980 }])
    expect(kvittotext(plan)).toBe('Sovsäck dun lades till.')
  })
})

describe('antal, gemensamt och vikter', () => {
  it('antalet är det jag har, men aldrig fler än raden ber om', () => {
    const strumpor = sak('strumpor', 'Ullstrumpor', 'klader', 'strumpor', { antal: 5 })
    expect(start([strumpor], lista([]))[1].get('strumpor')!.antal).toBe(5)
    const l = lista([rad('r', 'Strumpor', 'klader', 'strumpor', { antal: 2, gemensam: false, bars_av: 'jag' })])
    expect(start([strumpor], l)[1].get('strumpor')).toMatchObject({ mal: { typ: 'fyll' }, antal: 2 })
  })

  it('det en grupp brukar dela på är gemensamt från början, men inte mina egna saker eller när jag går ensam', () => {
    const tält = sak('talt', 'Nallo 2', 'talt', 'talt')
    const lampa = sak('lampa', 'Petzl', 'prylar', 'pannlampa')
    const [f, v] = start([tält, lampa], lista([]))
    expect(v.get('talt')!.gemensam).toBe(true)
    expect(v.get('lampa')!.gemensam).toBe(false)
    expect(medVal(v, f[1], { vem: 'kompis' }, lista([])).get('lampa')!.gemensam).toBe(true)
    const ensam = lista([], { deltagare: [{ id: 'jag', namn: 'Jag', typ: 'person', roll: 'owner', user_id: 'u1' }] })
    expect(start([tält], ensam)[1].get('talt')!.gemensam).toBe(false)
  })

  it('en vikt som saknas räknas aldrig som noll', () => {
    const kasa = sak('kasa', 'Kåsa i trä', 'kok', 'kasa', { vikt_g: null })
    const l = lista([])
    expect(vemBarText(...start([kasa], l), l)).toBe('Av det här bär du något utan vikt.')
    expect(vemBarText(...start([kasa, vega], l), l)).toBe('Av det här bär du minst 178 g.')
    const utan = start([vega], l)
    expect(vemBarText(utan[0], medVal(utan[1], utan[0][0], { vem: 'ingen' }, l), l)).toBe('')
  })
})

describe('ett eget kök till turen', () => {
  const gas = sak('gas', 'Primus Power Gas', 'kok', 'bransle', { produkt_id: 'p-gas', vikt_g: 390, antal: 2, typ: 'forbrukas' })
  const koket = [vega, kastruller, gas]
  const behoven = [rad('r2', 'Brännare', 'kok', 'brannare'), rad('r3', 'Gas', 'kok', 'bransle', { typ: 'forbrukas' })]
  const totalt = (l: Turlista) => {
    const v = packvikter(viktrader(l.rader, l.status), l.deltagare.map((d) => ({ id: d.id, typ: d.typ, matandel: null })))
    return [...v.values()].reduce((n, x) => n + x.bas + x.forbrukas, 0)
  }

  it('en del som redan är med räknas inte en gång till, oavsett vem som bär den', () => {
    const medVega = lista([rad('r2', 'Optimus Vega', 'kok', 'brannare', { produkt_id: 'p-vega', vikt_g: 178, bars_av: 'kompis' }), behoven[1]], { kopplingar: new Map([['r2', 'vega']]) })
    const [f, v] = start(koket, medVega)
    expect(mal(v, 'vega')).toEqual({ typ: 'finns', radId: 'r2' })
    const efter = spara(medVega, f, v)
    expect(efter.rader.filter((r) => r.namn === 'Optimus Vega')).toHaveLength(1)
    expect(efter.rader.find((r) => r.id === 'r2')!.bars_av).toBe('kompis')
    // Brännaren, tre kastruller och två patroner, en gång var.
    expect(totalt(efter)).toBe(178 + 3 * 60 + 2 * 390)
  })

  it('samma kök en gång till, eller ett annat kök med samma brännare, ger ingen ny vikt', () => {
    const tur = lista(behoven)
    const efter = spara(tur, ...start(koket, tur))
    const [f, v] = start(koket, efter)
    expect(f.some((x) => harAndring(x, v.get(x.sak.id)!))).toBe(false)
    const panna = sak('panna', 'Stekpanna', 'kok', 'stekpanna', { vikt_g: 250 })
    expect(totalt(spara(efter, ...start([vega, panna], efter), (id) => `annat-${id}`))).toBe(totalt(efter) + 250)
  })

  it('blir detsamma från packlistan som från Mitt förråd', () => {
    const tur = lista(behoven)
    const f = sakforslag(koket, tur, { antal: new Map(koket.map((s) => [s.id, s.antal])) })
    expect(spara(tur, f, forstaValen(f, tur)).rader).toEqual(spara(tur, ...start(koket, tur)).rader)
  })
})

describe('det man redan har valt i packlistan', () => {
  it('antalet man valde gäller, på en öppen rad och på en ny', () => {
    const tur = lista([rad('r1', 'Kastrull', 'kok', 'kastrull', { antal: 2 })])
    const f = sakforslag([kastruller], tur, { antal: new Map([['kastrull', 1]]) })
    const v = forstaValen(f, tur)
    expect(v.get('kastrull')).toMatchObject({ mal: { typ: 'fyll', radId: 'r1' }, antal: 1 })
    expect(medMal(v, f[0], { typ: 'ny' }, tur).get('kastrull')!.antal).toBe(1)
  })

  it('är saken redan med står radens antal kvar tills man ändrar det', () => {
    const tur = lista([rad('r1', 'Trangia Pot Micro 0.5 L', 'kok', 'kastrull', { produkt_id: 'p-pot', vikt_g: 60, antal: 2, bars_av: 'jag' })])
    const f = sakforslag([kastruller], tur, { antal: new Map([['kastrull', 1]]) })
    const v = forstaValen(f, tur)
    expect(v.get('kastrull')).toMatchObject({ mal: { typ: 'finns', radId: 'r1' }, antal: 2 })
    expect(harAndring(f[0], v.get('kastrull')!)).toBe(false)
  })

  it('raden man valde går före alla andra, också för en annan sort', () => {
    const tur = lista([rad('r1', 'Brännare', 'kok', 'brannare'), rad('r2', 'Kök', 'kok', 'komplett_kok'), rad('r3', 'Kåsa', 'kok', 'kasa')])
    const f = sakforslag([vega], tur, { radId: 'r2' })
    expect(mal(forstaValen(f, tur), 'vega')).toEqual({ typ: 'fyll', radId: 'r2' })
    const g = sakforslag([vega], tur, { radId: 'r3' })
    expect(mal(forstaValen(g, tur), 'vega')).toEqual({ typ: 'fyll', radId: 'r3' })
  })

  it('har någon annan fyllt raden under tiden skrivs den inte över', () => {
    const tur = lista([rad('r1', 'Kompis kök', 'kok', 'brannare', { vikt_g: 300, bars_av: 'kompis' })])
    const f = sakforslag([vega], tur, { radId: 'r1' })
    expect(f[0].passar).toEqual([])
    expect(attSpara(f, forstaValen(f, tur), tur, nyttId).andringar).toEqual([])
  })

  it('är saken redan med på en annan rad blir den inte dubbel utan att man säger det', () => {
    const tur = lista([rad('r1', 'Brännare', 'kok', 'brannare'), rad('r2', 'Optimus Vega', 'kok', 'brannare', { produkt_id: 'p-vega', vikt_g: 178, bars_av: 'jag' })])
    const f = sakforslag([vega], tur, { radId: 'r1' })
    expect(mal(forstaValen(f, tur), 'vega')).toEqual({ typ: 'finns', radId: 'r2' })
  })
})
