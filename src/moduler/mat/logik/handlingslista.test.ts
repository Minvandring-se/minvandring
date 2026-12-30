import { describe, expect, it } from 'vitest'
import { arAvklarad, avdelningsgrupper, delaKlara, efterKop, handlagrupper, hemifranText, kopradtext, type Handlarad, handlingslista, onodigaKop, tolkaMangd, matviktPerBarare, matviktPerDeltagare, summeraMangder, inkopsraknare } from './handlingslista'
import { matdagar, type Matdata, type Pase } from './mat'
import type { Ingrediens, InkopKlart, Inkopsvara, Maltidsrad, Ratt, Vara } from '@/lib/typer'

describe('summeraMangder', () => {
  it('räknar om vikt mellan g och kg och volym mellan ml, dl och l', () => {
    expect(summeraMangder([{ mangd: 600, enhet: 'g' }, { mangd: 0.6, enhet: 'kg' }])).toBe('1,2 kg')
    expect(summeraMangder([{ mangd: 450, enhet: 'g' }])).toBe('450 g')
    expect(summeraMangder([{ mangd: 3, enhet: 'dl' }, { mangd: 300, enhet: 'ml' }])).toBe('6 dl')
    expect(summeraMangder([{ mangd: 8, enhet: 'dl' }, { mangd: 4, enhet: 'dl' }])).toBe('1,2 l')
    expect(summeraMangder([{ mangd: 50, enhet: 'ml' }])).toBe('50 ml')
    // Avrundas före jämförelsen, så att 999,6 g blir 1 kg och inte 1000 g.
    expect(summeraMangder([{ mangd: 999.6, enhet: 'g' }])).toBe('1 kg')
    expect(summeraMangder([{ mangd: 99.996, enhet: 'ml' }])).toBe('1 dl')
    expect(summeraMangder([{ mangd: 999.996, enhet: 'ml' }])).toBe('1 l')
    // Mindre än det som går att visa blir aldrig 0.
    expect(summeraMangder([{ mangd: 0.4, enhet: 'g' }])).toBe('1 g')
    expect(summeraMangder([{ mangd: 0.004, enhet: 'ml' }])).toBe('0,01 ml')
  })

  it('lämnar msk, tsk, krm och st som de är, och räknar ihop dem var för sig', () => {
    expect(summeraMangder([{ mangd: 2, enhet: 'dl' }, { mangd: 1, enhet: 'msk' }, { mangd: 1, enhet: 'msk' }, { mangd: 3, enhet: 'st' }, { mangd: 1.5, enhet: 'krm' }])).toBe(
      '2 dl, 3 st, 2 msk och 1,5 krm',
    )
    expect(summeraMangder([])).toBe('')
  })
})

describe('handlingslista', () => {
  const dagar = matdagar(2, 0)
  const personer = ['anna', 'erik', 'lisa']
  const ratt = (id: string, extra: Partial<Ratt> = {}): Ratt => ({ id, namn: id, matprodukt_id: null, ansvarig: null, klart: false, ...extra })
  const vara = (id: string, extra: Partial<Vara> = {}): Vara => ({
    id,
    namn: id,
    kcal_per_100g: null,
    protein_per_100g: null,
    extra_g: 0,
    varifran: 'kopa',
    ansvarig: null,
    klart: false,
    ...extra,
  })
  const ing = (ratt_id: string, vara_id: string, mangd: number | null, enhet: Ingrediens['enhet'], gram: number | null = null): Ingrediens => ({
    id: `${ratt_id}-${vara_id}`,
    ratt_id,
    vara_id,
    mangd,
    enhet,
    gram_per_portion: gram,
  })
  const rad = (id: string, dag: number, ratt_id: string, bars_av: string | null): Maltidsrad => ({ id, dag, maltid: 'middag', ratt_id, sortering: 0, bars_av })
  const pase: Pase = { id: 'mp', vikt_torr_g: 150, portioner: 2, kcal: 600, protein_g: 20 }

  const data = (maltider: Maltidsrad[], extra: Partial<Matdata & { klart: InkopKlart[] }> = {}): Matdata & { klart: InkopKlart[] } => ({
    ratter: [ratt('Pannkakor'), ratt('Gröt'), ratt('Påse', { matprodukt_id: 'mp' })],
    varor: [vara('Mjölk'), vara('Ägg'), vara('Salt'), vara('Havregryn'), vara('Kaffe', { extra_g: 200, ansvarig: 'erik' })],
    ingredienser: [
      ing('Pannkakor', 'Mjölk', 3, 'dl', 300),
      ing('Pannkakor', 'Ägg', 1, 'st'),
      ing('Pannkakor', 'Salt', null, null),
      ing('Gröt', 'Havregryn', 90, 'g', 90),
      ing('Gröt', 'Mjölk', 1, 'dl', 100),
    ],
    pasar: new Map([['mp', pase]]),
    maltider,
    klart: [],
    ...extra,
  })
  const hitta = (rader: ReturnType<typeof handlingslista>, namn: string, kopare: string | null) => rader.find((r) => r.namn === namn && r.kopare === kopare)

  it('med Alla delar köper var och en som äter sin egen del', () => {
    const delar: Maltidsrad = { ...rad('m1', 1, 'Påse', null), alla_delar: true }
    const gröt: Maltidsrad = { ...rad('m2', 2, 'Gröt', null), alla_delar: true }
    const rader = handlingslista(data([delar, gröt], { atare: [{ maltid_id: 'm1', deltagare_id: 'anna' }, { maltid_id: 'm1', deltagare_id: 'erik' }] }), dagar, personer)
    // Påsen räcker till två, men var och en bär sin egen påse.
    expect(hitta(rader, 'Påse', 'anna')).toMatchObject({ pasar: 1, mangd: '1 påse' })
    expect(hitta(rader, 'Påse', 'erik')).toMatchObject({ pasar: 1 })
    expect(hitta(rader, 'Påse', 'lisa')).toBeUndefined()
    // Gröten äts av alla tre, och var och en köper en portion.
    for (const p of personer) expect(hitta(rader, 'Havregryn', p)).toMatchObject({ mangd: '90 g', gram: 90 })
    expect(rader.some((r) => r.kopare === null)).toBe(false)
  })

  it('med Alla delar i Snacks och fika köper var och en sin mängd per vandringsdag', () => {
    const rader = handlingslista(data([], { turmat: [{ id: 't1', ratt_id: 'Gröt', sortering: 0, delas: false, bars_av: null, alla_delar: true }] }), dagar, personer)
    // 90 g per person och dag, två vandringsdagar.
    for (const p of personer) expect(hitta(rader, 'Havregryn', p)).toMatchObject({ mangd: '180 g', gram: 180 })
  })

  it('per person för hela turen köper var och en sin mängd en gång, inte per vandringsdag', () => {
    const turmat = [{ id: 't1', ratt_id: 'Gröt', sortering: 0, delas: false, per_tur: true, bars_av: null, alla_delar: true }]
    const rader = handlingslista(data([], { turmat }), dagar, personer)
    for (const p of personer) expect(hitta(rader, 'Havregryn', p)).toMatchObject({ mangd: '90 g', gram: 90 })
    // Med en bärare köper hen åt alla tre.
    const en = handlingslista(data([], { turmat: [{ ...turmat[0], alla_delar: false, bars_av: 'anna' }] }), dagar, personer)
    expect(hitta(en, 'Havregryn', 'anna')).toMatchObject({ mangd: '270 g', gram: 270 })
  })

  it('köps av den som bär raden, i så många portioner som det är personer som äter', () => {
    const rader = handlingslista(data([rad('m1', 1, 'Pannkakor', 'anna'), rad('m2', 2, 'Gröt', 'anna')]), dagar, personer)
    // Mjölk i båda rätterna för tre personer: 9 dl och 3 dl blir 1,2 l.
    expect(hitta(rader, 'Mjölk', 'anna')).toMatchObject({ mangd: '1,2 l', gram: 1200, avdelning: 'mejeri' })
    expect(hitta(rader, 'Ägg', 'anna')).toMatchObject({ mangd: '3 st', gram: 0 })
    expect(hitta(rader, 'Havregryn', 'anna')).toMatchObject({ mangd: '270 g', avdelning: 'torrvaror' })
    // Salt utan mängd står med, men utan mängd.
    expect(hitta(rader, 'Salt', 'anna')).toMatchObject({ mangd: '' })
  })

  it('ger samma vara två rader när två personer bär rätter med den, och bockarna gäller var för sig', () => {
    const rader = handlingslista(
      data([rad('m1', 1, 'Pannkakor', 'anna'), rad('m2', 2, 'Gröt', 'erik')], { klart: [{ deltagare_id: 'erik', vara_id: 'Mjölk', ratt_id: null }] }),
      dagar,
      personer,
    )
    expect(hitta(rader, 'Mjölk', 'anna')).toMatchObject({ mangd: '9 dl', klart: false })
    expect(hitta(rader, 'Mjölk', 'erik')).toMatchObject({ mangd: '3 dl', klart: true })
  })

  it('räknar efter dem som äter, och lägger det som ingen bär hos ingen, som inte kan bockas av', () => {
    const rader = handlingslista(
      data([rad('m1', 1, 'Pannkakor', null)], { atare: [{ maltid_id: 'm1', deltagare_id: 'lisa' }], klart: [{ deltagare_id: 'anna', vara_id: 'Mjölk', ratt_id: null }] }),
      dagar,
      personer,
    )
    expect(hitta(rader, 'Mjölk', null)).toMatchObject({ mangd: '3 dl', klart: false })
  })

  it('räknar påsar i hela påsar under Friluftsmat, och tar med extra mängd hos varans ansvariga', () => {
    const rader = handlingslista(data([rad('m1', 1, 'Påse', 'lisa')], { klart: [{ deltagare_id: 'lisa', vara_id: null, ratt_id: 'Påse' }] }), dagar, personer)
    expect(hitta(rader, 'Påse', 'lisa')).toMatchObject({ typ: 'pase', pasar: 2, mangd: '2 påsar', gram: 300, avdelning: 'friluft', klart: true, matproduktId: 'mp' })
    expect(hitta(rader, 'Kaffe', 'erik')).toMatchObject({ mangd: '200 g', avdelning: 'dryck' })
  })

  it('visar en rad som oavbockad med det som ska köpas till när mängden har ökat sedan den bockades av', () => {
    // Anna bockade av havregryn vid 90 g. Sedan lades gröten i en måltid till, så nu ska hon köpa 270 g.
    const klart = [{ deltagare_id: 'anna', vara_id: 'Havregryn', ratt_id: null, mangd: '90 g' }]
    const en = handlingslista(data([rad('m1', 1, 'Gröt', 'anna')], { klart }), dagar, ['anna'])
    expect(hitta(en, 'Havregryn', 'anna')).toMatchObject({ mangd: '90 g', klart: true, andradFran: null })
    const tre = handlingslista(data([rad('m1', 1, 'Gröt', 'anna'), rad('m2', 2, 'Gröt', 'anna'), { ...rad('m3', 2, 'Gröt', 'anna'), maltid: 'frukost' }], { klart }), dagar, ['anna'])
    expect(hitta(tre, 'Havregryn', 'anna')).toMatchObject({ mangd: '270 g', klart: false, andradFran: null, kopTill: '180 g', kopt: '90 g' })
  })

  it('ger rätt mängd för samma gröt sju frukostar för fyra personer, som när den läggs på flera dagar i ett steg', () => {
    const sju = matdagar(7, 0)
    const fyra = ['anna', 'erik', 'lisa', 'olle']
    const frukostar = sju.map((d) => ({ ...rad(`f${d.dag}`, d.dag, 'Gröt', 'anna'), maltid: 'frukost' as const }))
    const rader = handlingslista(data(frukostar), sju, fyra)
    // 90 g havregryn per portion × fyra personer × sju frukostar.
    expect(hitta(rader, 'Havregryn', 'anna')).toMatchObject({ mangd: '2,52 kg', gram: 2520 })
  })

  it('tar med Hela turen: en mängd för gruppen när raden delas, annars per ätare och vandringsdag, och vikten hos den som bär', () => {
    const turmat = [
      { id: 't1', ratt_id: 'Gröt', sortering: 0, bars_av: 'erik', delas: true },
      { id: 't2', ratt_id: 'Pannkakor', sortering: 1, bars_av: 'anna', delas: false },
    ]
    const d = data([], { turmat, atare: [{ maltid_id: 't2', deltagare_id: 'lisa' }] })
    const rader = handlingslista(d, dagar, personer)
    // Gröten delas: 90 g havregryn för hela gruppen, inte gånger tre.
    expect(hitta(rader, 'Havregryn', 'erik')).toMatchObject({ mangd: '90 g', gram: 90 })
    // Pannkakorna äts bara av Lisa: en portion per dag i två vandringsdagar.
    expect(hitta(rader, 'Mjölk', 'anna')).toMatchObject({ mangd: '6 dl' })
    const vikt = matviktPerBarare(d, dagar, personer)
    // Gröten är 90 g havregryn och 100 g mjölk, och Erik har också 200 g kaffe som varans ansvariga.
    expect(vikt.perBarare.get('erik')).toBe(390)
    // Hela turen hör inte till någon dag, så den kommer med även när turen inte har några dagar kvar.
    expect(hitta(handlingslista(d, [], personer), 'Havregryn', 'erik')).toMatchObject({ mangd: '90 g' })
  })

  it('räknar en gammal bock utan sparad mängd som avbockad', () => {
    const rader = handlingslista(data([rad('m1', 1, 'Gröt', 'anna')], { klart: [{ deltagare_id: 'anna', vara_id: 'Havregryn', ratt_id: null, mangd: null }] }), dagar, ['anna'])
    expect(hitta(rader, 'Havregryn', 'anna')).toMatchObject({ klart: true, andradFran: null })
  })

  it('visar en påse som oavbockad med påsarna som ska köpas till', () => {
    const klart = [{ deltagare_id: 'lisa', vara_id: null, ratt_id: 'Påse', mangd: '1 påse' }]
    const rader = handlingslista(data([rad('m1', 1, 'Påse', 'lisa')], { klart }), dagar, personer)
    expect(hitta(rader, 'Påse', 'lisa')).toMatchObject({ mangd: '2 påsar', klart: false, andradFran: null, kopTill: '1 påse' })
  })

  it('säger om avdelningen är vald eller gissad', () => {
    const vald = data([rad('m1', 1, 'Gröt', 'anna')], { varor: [{ id: 'Havregryn', namn: 'Havregryn', kcal_per_100g: null, protein_per_100g: null, extra_g: 0, varifran: 'kopa', ansvarig: null, klart: false, avdelning: 'fryst' }] })
    expect(hitta(handlingslista(vald, dagar, personer), 'Havregryn', 'anna')).toMatchObject({ avdelning: 'fryst', avdelningVald: true })
    expect(hitta(handlingslista(data([rad('m1', 1, 'Gröt', 'anna')]), dagar, personer), 'Havregryn', 'anna')).toMatchObject({ avdelning: 'torrvaror', avdelningVald: false })
  })

  it('tar med varan hemifrån med namn: raden är klar och säger vem, och ökar mängden behöver resten köpas', () => {
    const klart = [{ deltagare_id: 'anna', vara_id: 'Havregryn', ratt_id: null, mangd: '270 g', hemifran: 'lisa' }]
    const rader = handlingslista(data([rad('m1', 1, 'Gröt', 'anna')], { klart }), dagar, personer)
    expect(hitta(rader, 'Havregryn', 'anna')).toMatchObject({ klart: true, hemifran: true, hemifranAv: 'lisa' })
    expect(arAvklarad(hitta(rader, 'Havregryn', 'anna')!)).toBe(true)
    // Två gröter: 540 g behövs, Lisa tar med 270 g och resten köps. Raden är inte klar och inte hemifrån.
    const mer = handlingslista(data([rad('m1', 1, 'Gröt', 'anna'), rad('m2', 2, 'Gröt', 'anna')], { klart }), dagar, personer)
    expect(hitta(mer, 'Havregryn', 'anna')).toMatchObject({ klart: false, hemifran: false, kopTill: '270 g', kopt: '270 g', hemifranAv: 'lisa' })
    expect(arAvklarad(hitta(mer, 'Havregryn', 'anna')!)).toBe(false)
    // Den som inte längre är med i turen tar inte med något, men bocken står kvar.
    const tva = data([rad('m1', 1, 'Gröt', 'anna')], { klart, atare: [{ maltid_id: 'm1', deltagare_id: 'anna' }, { maltid_id: 'm1', deltagare_id: 'erik' }] })
    expect(hitta(handlingslista(tva, dagar, ['anna', 'erik']), 'Havregryn', 'anna')).toMatchObject({ hemifranAv: null, hemifran: false })
  })

  it('med Alla delar tar var och en med sin egen del hemifrån, och påsen hemifrån räknas som klar', () => {
    const delar: Maltidsrad = { ...rad('m1', 1, 'Påse', null), alla_delar: true }
    const klart = [{ deltagare_id: 'erik', vara_id: null, ratt_id: 'Påse', mangd: '1 påse', hemifran: 'erik' }]
    const rader = handlingslista(data([delar], { klart, atare: [{ maltid_id: 'm1', deltagare_id: 'anna' }, { maltid_id: 'm1', deltagare_id: 'erik' }] }), dagar, personer)
    expect(hitta(rader, 'Påse', 'erik')).toMatchObject({ klart: true, hemifranAv: 'erik' })
    expect(hitta(rader, 'Påse', 'anna')).toMatchObject({ klart: false, hemifranAv: null })
  })

  it('tar med varor för hand under sin avdelning, utan vikt, och den som tas med hemifrån är klar även utan köpare', () => {
    const hand = (id: string, extra: Partial<Inkopsvara> = {}): Inkopsvara => ({ id, namn: id, mangd: null, avdelning: 'ovrigt', kopare: null, klar: false, hemifran: null, ...extra })
    const handvaror = [
      hand('Batterier', { mangd: '4 st', kopare: 'anna', klar: true }),
      hand('Tändstickor', { hemifran: 'erik' }),
      hand('Sylt', { avdelning: 'kryddor_konserver', kopare: 'lisa' }),
      hand('Glömd', { kopare: 'borta', hemifran: 'borta', avdelning: 'apotek' }),
    ]
    const rader = handlingslista({ ...data([]), handvaror }, dagar, personer).filter((r) => r.typ === 'hand')
    expect(hitta(rader, 'Batterier', 'anna')).toMatchObject({ typ: 'hand', mangd: '4 st', gram: 0, klart: true, hemifran: false, nyckel: 'anna:hand:Batterier' })
    expect(hitta(rader, 'Tändstickor', null)).toMatchObject({ klart: true, hemifran: true, hemifranAv: 'erik' })
    expect(hitta(rader, 'Sylt', 'lisa')).toMatchObject({ avdelning: 'kryddor_konserver', klart: false })
    // En köpare som inte längre är med och en okänd avdelning.
    expect(hitta(rader, 'Glömd', null)).toMatchObject({ avdelning: 'ovrigt', hemifranAv: null, klart: false })
    expect(kopradtext(hitta(rader, 'Batterier', 'anna')!, null)).toEqual({ rubrik: 'Batterier, 4 st', under: null })
    // Väger inget hos någon.
    expect(matviktPerBarare({ ...data([]), handvaror } as Matdata, dagar, personer).perBarare.get('anna')).toBeUndefined()
    // Klar men ingen köpare: inte avbockad.
    expect(hitta(handlingslista({ ...data([]), handvaror: [hand('X', { klar: true })] }, dagar, personer), 'X', null)).toMatchObject({ klart: false })
  })

  it('räknar bara rader inom turens dagar', () => {
    expect(handlingslista(data([rad('m1', 9, 'Gröt', 'anna')]), dagar, personer).filter((r) => r.namn !== 'Kaffe')).toEqual([])
  })
})

describe('handlagrupper', () => {
  const r = (namn: string, kopare: string | null, avdelning: 'mejeri' | 'torrvaror') => ({
    nyckel: `${kopare}:${namn}`,
    typ: 'vara' as const,
    id: namn,
    namn,
    kopare,
    avdelning,
    avdelningVald: false,
    mangd: '',
    gram: 0,
    hemifran: false,
    hemifranAv: null,
    klart: false,
    andradFran: null,
  })

  it('grupperar per köpare i deltagarnas ordning med ingen sist, och per avdelning i butikens ordning', () => {
    const grupper = handlagrupper([r('Pasta', null, 'torrvaror'), r('Ris', 'erik', 'torrvaror'), r('Mjölk', 'erik', 'mejeri'), r('Grädde', 'erik', 'mejeri'), r('Ost', 'anna', 'mejeri')], [
      'anna',
      'erik',
      'lisa',
    ])
    expect(grupper.map((g) => g.kopare)).toEqual(['anna', 'erik', null])
    expect(grupper[1].avdelningar.map((a) => [a.avdelning, a.rader.map((x) => x.namn)])).toEqual([
      ['mejeri', ['Grädde', 'Mjölk']],
      ['torrvaror', ['Ris']],
    ])
  })
})

describe('matvikten per bärare', () => {
  const dagar = matdagar(2, 0)
  const ratt = (id: string, extra: Partial<Ratt> = {}): Ratt => ({ id, namn: id, matprodukt_id: null, ansvarig: null, klart: false, ...extra })
  const vara: Vara = { id: 'Havregryn', namn: 'Havregryn', kcal_per_100g: 370, protein_per_100g: 13, extra_g: 0, varifran: 'kopa', ansvarig: null, klart: false }
  const rad = (id: string, dag: number, ratt_id: string, bars_av: string | null): Maltidsrad => ({ id, dag, maltid: 'middag', ratt_id, sortering: 0, bars_av })
  // En påse med två portioner på 300 g, och gröt med 100 g havregryn per portion.
  const pase: Pase = { id: 'mp', vikt_torr_g: 300, portioner: 2, kcal: 1200, protein_g: 40 }
  const data = (maltider: Maltidsrad[], atare: Matdata['atare'] = []): Matdata => ({
    ratter: [ratt('Gröt'), ratt('Gryta', { matprodukt_id: 'mp' })],
    varor: [vara],
    ingredienser: [{ id: 'i1', ratt_id: 'Gröt', vara_id: 'Havregryn', mangd: 100, enhet: 'g', gram_per_portion: 100 }],
    pasar: new Map([['mp', pase]]),
    maltider,
    atare,
  })

  it('räknar hela påsar, samma som inköpslistan', () => {
    // Tre personer äter en påse med två portioner: två hela påsar, 600 g, inte tre portioner på 450 g.
    const vikt = matviktPerBarare(data([rad('m1', 1, 'Gryta', 'anna')]), dagar, ['anna', 'erik', 'lisa'])
    expect(vikt).toEqual({ perBarare: new Map([['anna', 600]]), inteFordelat: 0, totalt: 600 })
  })

  it('visar det som ingen bär för sig', () => {
    const vikt = matviktPerBarare(data([rad('m1', 1, 'Gröt', 'anna'), rad('m2', 2, 'Gryta', null)]), dagar, ['anna', 'erik'])
    expect(vikt).toEqual({ perBarare: new Map([['anna', 200]]), inteFordelat: 300, totalt: 500 })
  })

  it('räknar bara dem som äter, så att en rätt som bara Anna äter inte väger hos någon annan', () => {
    const vikt = matviktPerBarare(data([rad('m1', 1, 'Gröt', 'anna')], [{ maltid_id: 'm1', deltagare_id: 'anna' }]), dagar, ['anna', 'erik'])
    expect(vikt.perBarare).toEqual(new Map([['anna', 100]]))
    expect(vikt.totalt).toBe(100)
  })

  it('räknar påsar för sig per bärare, eftersom var och en köper sina', () => {
    // Anna och Erik bär en portion var av en påse med två portioner: en påse var.
    const vikt = matviktPerBarare(data([rad('m1', 1, 'Gryta', 'anna'), rad('m2', 2, 'Gryta', 'erik')], [{ maltid_id: 'm1', deltagare_id: 'anna' }, { maltid_id: 'm2', deltagare_id: 'erik' }]), dagar, ['anna', 'erik'])
    expect(vikt.perBarare).toEqual(new Map([['anna', 300], ['erik', 300]]))
  })

  it('räknar extra mängd hos den som köper den, som i inköpslistan, och en hund som bärare för sig', () => {
    const med = { ...data([rad('m1', 1, 'Gröt', 'hund')]), varor: [{ ...vara, extra_g: 50, ansvarig: 'erik' }] }
    const vikt = matviktPerBarare(med, dagar, ['anna', 'erik'])
    expect(vikt.perBarare).toEqual(new Map([['hund', 200], ['erik', 50]]))
    expect(vikt.totalt).toBe(250)
  })

  describe('matviktPerDeltagare, för startvikten i packlistan', () => {
    const anna = { id: 'anna', typ: 'person' as const, matandel: null }
    const erik = { id: 'erik', typ: 'person' as const, matandel: null }
    const hund = { id: 'hund', typ: 'hund' as const, matandel: null, hundmatPerDagG: 300 }

    it('räknar det var och en bär och delar det som ingen bär ännu efter matandelarna', () => {
      const vikt = matviktPerDeltagare(data([rad('m1', 1, 'Gröt', 'anna'), rad('m2', 2, 'Gryta', null)]), [anna, erik], dagar)
      expect(vikt).toEqual(new Map([['anna', { gram: 200 + 150, andel: 150, saknas: 0, andelSaknas: 0 }], ['erik', { gram: 150, andel: 150, saknas: 0, andelSaknas: 0 }]]))
    })

    it('lägger till hundens egen mat', () => {
      const vikt = matviktPerDeltagare(data([rad('m1', 1, 'Gröt', 'anna')]), [anna, erik, hund], dagar)
      expect(vikt.get('hund')).toEqual({ gram: 300 * 2, andel: 0, saknas: 0, andelSaknas: 0 })
      expect(vikt.get('anna')?.gram).toBe(200)
    })
  })
})

describe('inkopsraknare', () => {
  it('räknar allt i raderna som visas, också det som ingen köper än', () => {
    const rader = [
      { kopare: 'oscar', klart: true, hemifran: false },
      { kopare: 'oscar', klart: false, hemifran: false },
      { kopare: 'erik', klart: true, hemifran: false },
      { kopare: null, klart: false, hemifran: false },
    ]
    expect(inkopsraknare(rader)).toEqual({ klara: 2, totalt: 4 })
    expect(inkopsraknare(rader.filter((r) => r.kopare === 'oscar'))).toEqual({ klara: 1, totalt: 2 })
  })
})

describe('köpt och hemifrån', () => {
  it('räknar det som tas med hemifrån som klart, även utan köpare, och lägger det ihopfällt med det köpta', () => {
    const rader = [
      { kopare: 'oscar', klart: true, hemifran: false },
      { kopare: 'oscar', klart: false, hemifran: false },
      { kopare: null, klart: true, hemifran: true },
      // Äldre varor märkta hemifrån utan namn.
      { kopare: 'erik', klart: false, hemifran: true },
      { kopare: null, klart: false, hemifran: false },
    ]
    expect(inkopsraknare(rader)).toEqual({ klara: 3, totalt: 5 })
    const { kvar, klara } = delaKlara(rader)
    expect(kvar).toEqual([rader[1], rader[4]])
    expect(klara).toEqual([rader[0], rader[2], rader[3]])
    // Det som just bockades av ligger kvar på sin plats en stund.
    expect(delaKlara(rader, (r) => r === rader[0])).toEqual({ kvar: [rader[0], rader[1], rader[4]], klara: [rader[2], rader[3]] })
  })

  it('säger vem som tar med varan hemifrån', () => {
    expect(hemifranText('e', 'Ebba')).toBe('Ebba tar med hemifrån')
    expect(hemifranText(null, null)).toBe('Tas med hemifrån')
  })
})

describe('efter köpet', () => {
  it('läser mängder som går att räkna med', () => {
    expect(tolkaMangd('3 påsar')).toEqual({ tal: 3, enhet: 'pase' })
    expect(tolkaMangd('1,2 kg')).toEqual({ tal: 1200, enhet: 'g' })
    expect(tolkaMangd('6 dl')).toEqual({ tal: 600, enhet: 'ml' })
    expect(tolkaMangd('6 dl och 2 msk')).toBeNull()
    expect(tolkaMangd('2 msk')).toBeNull()
  })

  it('säger hur mycket som ska köpas till när mängden har ökat', () => {
    expect(efterKop('3 påsar', '5 påsar')).toEqual({ klart: false, kopTill: '2 påsar', andradFran: null })
    expect(efterKop('800 g', '1,2 kg')).toEqual({ klart: false, kopTill: '400 g', andradFran: null })
    expect(efterKop('1 påse', '2 påsar')).toMatchObject({ kopTill: '1 påse' })
  })

  it('är klar när det köpta räcker, och visar den gamla mängden när det inte går att räkna', () => {
    expect(efterKop('5 påsar', '3 påsar')).toEqual({ klart: true, kopTill: null, andradFran: null })
    expect(efterKop('6 dl och 2 msk', '8 dl')).toEqual({ klart: false, kopTill: null, andradFran: '6 dl och 2 msk' })
    expect(efterKop('3 st', '300 g')).toMatchObject({ klart: false, andradFran: '3 st' })
  })

  it('hittar det som är köpt men inte behövs längre', () => {
    const data = {
      ratter: [{ id: 'r1', namn: 'Test Curry', matprodukt_id: 'p1', ansvarig: null, klart: false }],
      varor: [{ id: 'v1', namn: 'Havregryn' }] as never[],
      pasar: new Map([['p1', { id: 'p1', namn: 'Curry' }]]) as never,
      klart: [
        { tur_id: 't', deltagare_id: 'o', vara_id: 'v1', ratt_id: null, mangd: '4 dl' },
        { tur_id: 't', deltagare_id: 'o', vara_id: null, ratt_id: 'r1', mangd: '3 påsar' },
        { tur_id: 't', deltagare_id: 'borta', vara_id: 'v1', ratt_id: null, mangd: '1 dl' },
      ],
    }
    expect(onodigaKop(data as never, [{ nyckel: 'o:vara:v1' }], ['o'])).toEqual([{ nyckel: 'o:pase:r1', typ: 'pase', id: 'r1', namn: 'Curry', kopare: 'o', mangd: '3 påsar' }])
  })
})

describe('inköpslistans rader', () => {
  const pase = (pasar: number, svenskt: string | null = 'Krispig granola') => ({ typ: 'pase' as const, namn: 'Real Turmat Crunchy Granola', mangd: `${pasar} påsar`, pasar, pase: { marke: 'Real Turmat', namn: 'Crunchy Granola', svenskt_namn: svenskt } })

  it('skriver mängden först för en påse och räknar av det man har hemma', () => {
    expect(kopradtext(pase(16), 1)).toEqual({ rubrik: 'Köp 15\u00a0påsar Krispig granola', under: '16 behövs till turen, 1 finns hemma' })
    expect(kopradtext(pase(16), null)).toEqual({ rubrik: 'Köp 16\u00a0påsar Krispig granola', under: null })
    expect(kopradtext(pase(2), 1)).toEqual({ rubrik: 'Köp 1\u00a0påse Krispig granola', under: '2 behövs till turen, 1 finns hemma' })
    expect(kopradtext(pase(3), 5)).toEqual({ rubrik: 'Krispig granola', under: 'Du har alla 3 hemma' })
    expect(kopradtext(pase(1, null), 0)).toEqual({ rubrik: 'Köp 1\u00a0påse Crunchy Granola', under: null })
  })

  it('skriver mängden efter namnet för en vara', () => {
    expect(kopradtext({ typ: 'vara', namn: 'Ris', mangd: '400 g' }, null)).toEqual({ rubrik: 'Ris, 400\u00a0g', under: null })
    expect(kopradtext({ typ: 'vara', namn: 'Salt', mangd: '' }, null)).toEqual({ rubrik: 'Salt', under: null })
    expect(kopradtext({ typ: 'vara', namn: 'Marabou Daim Mini 200 g', mangd: '4 st', forpackningar: true }, null)).toEqual({ rubrik: '4\u00a0st Marabou Daim Mini 200 g', under: null })
  })

  it('ordnar efter butiksavdelning och sedan namn och köpare', () => {
    const r = (namn: string, avdelning: string, kopare: string | null) => ({ namn, avdelning, kopare }) as unknown as Handlarad
    const g = avdelningsgrupper([r('Ost', 'mejeri', null), r('Ost', 'mejeri', 'b'), r('Ägg', 'mejeri', 'a'), r('Äpple', 'frukt_gront', 'a')], ['a', 'b'])
    expect(g.map((x) => [x.avdelning, x.rader.map((y) => `${y.namn}:${y.kopare}`)])).toEqual([
      ['frukt_gront', ['Äpple:a']],
      ['mejeri', ['Ost:b', 'Ost:null', 'Ägg:a']],
    ])
  })
})
