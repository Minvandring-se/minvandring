import { describe, expect, it } from 'vitest'
import { KATEGORIER } from '@/moduler/utrustning'
import { antalstext,
  attPacka,
  tolkaPackordning,
  tyngstForst,
  visadRadvikt,
  gasforslag,
  medGas,
  bandvikt,
  behovstext,
  detSomSaknas,
  dubbletter,
  dubblettSvar,
  dubblettText,
  filtrera,
  FORSLAG_GEMENSAMT,
  forslagSomSaknas,
  packat,
  packradFranForslag,
  iPacklistan,
  packradFranSak,
  perKategori,
  somPackar,
  statusKarta,
  borjaMed,
  minaVal,
  vantarPaMig,
  utanBarare,
  viktrader,
} from './packlista'
import type { Forradssak, PackradRad, PackstatusRad } from '@/lib/typer'
import { packvikter, startvikter } from './vikt'

let n = 0
const rad = (r: Partial<PackradRad>): PackradRad => ({
  id: `r${n++}`,
  tur_id: 't',
  namn: 'Sak',
  kategori: 'ovrigt',
  underkategori: null,
  produkt_id: null,
  antal: 1,
  vikt_g: null,
  typ: 'ryggsack',
  bars_av: null,
  alla: false,
  gemensam: false,
  dubblett_ok: false,
  med: true,
  notering: null,
  sortering: 0,
  ...r,
})

describe('dubbletter', () => {
  it('hittar två kök, även när det ena är en brännare och det andra ett komplett kök', () => {
    const a = rad({ underkategori: 'brannare', bars_av: 'anna' })
    const o = rad({ underkategori: 'komplett_kok', bars_av: 'oscar' })
    expect(dubbletter([a, o, rad({ underkategori: 'talt', bars_av: 'anna' })])).toEqual([{ sort: 'kok', etikett: 'kök', rader: [a, o] }])
  })

  it('räknar antalet på en rad', () => {
    expect(dubbletter([rad({ underkategori: 'talt', antal: 2 })]).map((d) => d.sort)).toEqual(['talt'])
  })

  it('frågar inte om det man redan har svarat på, men igen när en ny rad läggs till', () => {
    const svarat = [rad({ underkategori: 'talt', dubblett_ok: true }), rad({ underkategori: 'talt', dubblett_ok: true })]
    expect(dubbletter(svarat)).toEqual([])
    expect(dubbletter([...svarat, rad({ underkategori: 'talt' })])).toHaveLength(1)
  })

  it('bryr sig inte om saker alla ska ha, saker som inte ska med eller sorter där flera är vanligt', () => {
    expect(dubbletter([rad({ underkategori: 'sovsack' }), rad({ underkategori: 'sovsack' })])).toEqual([])
    expect(dubbletter([rad({ underkategori: 'talt', alla: true }), rad({ underkategori: 'talt', alla: true })])).toEqual([])
    expect(dubbletter([rad({ underkategori: 'talt' }), rad({ underkategori: 'talt', med: false })])).toEqual([])
  })
})

describe('förslag på det gruppen behöver gemensamt', () => {
  it('föreslår allt när packlistan är tom', () => {
    expect(forslagSomSaknas([])).toEqual(FORSLAG_GEMENSAMT)
  })

  it('föreslår inte det som redan finns, och räknar ett komplett kök som kök', () => {
    const kvar = forslagSomSaknas([rad({ underkategori: 'talt', bars_av: 'anna' }), rad({ underkategori: 'komplett_kok' })])
    expect(kvar.map((f) => f.namn)).not.toContain('Tält')
    expect(kvar.map((f) => f.namn)).not.toContain('Kök')
    expect(kvar.map((f) => f.namn)).toContain('Gas')
  })

  it('har kategorier och underkategorier som finns i förrådet', () => {
    for (const f of FORSLAG_GEMENSAMT) {
      const k = KATEGORIER.find((x) => x.nyckel === f.kategori)
      expect(k?.under.some((u) => u.nyckel === f.underkategori), f.namn).toBe(true)
    }
  })
})

describe('gemensamma saker utan bärare', () => {
  it('är de gemensamma rader som ska med och som ingen tar med', () => {
    const kok = rad({ gemensam: true })
    expect(utanBarare([kok, rad({ gemensam: true, bars_av: 'anna' }), rad({ gemensam: true, med: false }), rad({})])).toEqual([kok])
  })
})

describe('det som saknas, på raden ovanför listan', () => {
  const filter = rad({ namn: 'Vattenfilter', gemensam: true, underkategori: 'filter' })
  const karta = rad({ namn: 'Karta', gemensam: true, underkategori: 'karta' })
  const tvaKok = dubbletter([rad({ underkategori: 'brannare', bars_av: 'anna' }), rad({ underkategori: 'komplett_kok', bars_av: 'oscar' })])

  it('är tom när inget saknas', () => {
    expect(detSomSaknas([], [])).toBeNull()
  })

  it('visar först en gemensam sak som ingen tar med, och räknar resten', () => {
    expect(detSomSaknas([filter, karta], tvaKok)).toEqual({ typ: 'barare', text: 'Ingen tar med Vattenfilter', rad: filter, mer: 'Visa 2 till' })
    expect(detSomSaknas([filter], [])).toMatchObject({ mer: null })
  })

  it('frågar sedan om dubbletten', () => {
    expect(detSomSaknas([], tvaKok)).toEqual({ typ: 'dubblett', text: 'Kök: 2 i listan. Behövs båda?' })
  })

  it('samlas i en rad under listan', () => {
    expect(behovstext(0, 0, [])).toBeNull()
    expect(behovstext(0, 0, FORSLAG_GEMENSAMT)).toBe('Saknas i listan: tält, kök, gas och 4\u00a0till')
    expect(behovstext(2, 1, FORSLAG_GEMENSAMT)).toBe('2 saker utan bärare, 1 möjlig dubblett och 7 förslag')
    expect(behovstext(1, 0, [])).toBe('1 sak utan bärare')
  })

  it('räknar upp få förslag, utan gasens patroner', () => {
    const tva = medGas(FORSLAG_GEMENSAMT.filter((f) => ['bransle', 'filter'].includes(f.underkategori)), 2, 5)
    expect(tva[0].namn).toMatch(/^Gas, /)
    expect(behovstext(0, 0, tva)).toBe('Saknas i listan: gas och vattenfilter')
  })
})

const anna = { id: 'anna', typ: 'person' as const }
const oscar = { id: 'oscar', typ: 'person' as const }
const bamse = { id: 'bamse', typ: 'hund' as const }
const bock = (r: PackradRad, deltagare: string, ovrigt: Partial<PackstatusRad> = {}): PackstatusRad => ({
  packrad_id: r.id,
  deltagare_id: deltagare,
  tur_id: 't',
  packad: true,
  namn: null,
  vikt_g: null,
  produkt_id: null,
  ...ovrigt,
})
const sak = (s: Partial<Forradssak>): Forradssak => ({
  id: 's',
  produkt_id: null,
  namn: 'Sak',
  kategori: 'ovrigt',
  underkategori: null,
  antal: 1,
  vikt_g: null,
  typ: 'ryggsack',
  notering: null,
  ...s,
})

describe('filter', () => {
  const egen = rad({ bars_av: 'anna' })
  const alla = rad({ alla: true })
  const gemensam = rad({ gemensam: true, bars_av: 'oscar' })
  const oscars = rad({ bars_av: 'oscar' })
  const rader = [egen, alla, gemensam, oscars]

  it('Min packning är det jag bär och det alla ska ha', () => {
    expect(filtrera(rader, 'min', 'anna')).toEqual([egen, alla])
    expect(filtrera(rader, 'min', null)).toEqual([])
  })

  it('Gemensamt är det som bärs åt gruppen, och Alla är allt', () => {
    expect(filtrera(rader, 'gemensamt', 'anna')).toEqual([gemensam])
    expect(filtrera(rader, 'alla', 'anna')).toEqual(rader)
  })
})

describe('kategorier', () => {
  it('följer förrådets ordning och sorterar raderna efter sortering och namn', () => {
    const k = perKategori([
      rad({ kategori: 'ovrigt', namn: 'Bok' }),
      rad({ kategori: 'sova', namn: 'Sovsäck', sortering: 1 }),
      rad({ kategori: 'sova', namn: 'Liggunderlag', sortering: 1 }),
      rad({ kategori: 'sova', namn: 'Kudde', sortering: 0 }),
    ])
    expect(k.map((x) => x.etikett)).toEqual(['Sova', 'Övrigt'])
    expect(k[0].rader.map((r) => r.namn)).toEqual(['Kudde', 'Liggunderlag', 'Sovsäck'])
  })
})

describe('tyngst först', () => {
  const tre = rad({ namn: 'Tre pinnar', antal: 3, vikt_g: 200 })
  const tung = rad({ namn: 'Säck', vikt_g: 900, alla: true })
  const lika = rad({ namn: 'Annan', vikt_g: 600 })
  const noll = rad({ namn: 'Noll', vikt_g: 0 })
  const utan = rad({ namn: 'Utan vikt', vikt_g: null })

  it('räknar vikt gånger antal, sorterar lika tunga efter namn och ställer de utan vikt sist', () => {
    expect(tyngstForst([utan, noll, tre, lika, tung], new Map(), 'anna')).toEqual([tung, lika, tre, noll, utan])
  })

  it('räknar min egen modell på det alla har var sin av, men inte någon annans', () => {
    const status = statusKarta([bock(tung, 'anna', { vikt_g: 500 }), bock(tung, 'oscar', { vikt_g: 2000 })])
    expect(visadRadvikt(tung, status, 'anna')).toBe(500)
    expect(tyngstForst([tung, lika], status, 'anna')).toEqual([lika, tung])
    expect(tyngstForst([tung, lika], status, 'oscar')).toEqual([tung, lika])
  })

  it('räknar ihop bandets vikt, med minst när en vikt saknas', () => {
    expect(bandvikt([tung], new Map(), 'anna')).toBeNull()
    expect(bandvikt([utan, utan], new Map(), 'anna')).toBeNull()
    expect(bandvikt([tung, utan], new Map(), 'anna')).toMatch(/^minst /)
    expect(bandvikt([tung, noll], new Map(), 'anna')).not.toMatch(/minst/)
  })

  it('läser valet ur adressen, och allt annat är per kategori', () => {
    expect(tolkaPackordning('tyngst')).toBe('tyngst')
    expect(tolkaPackordning(null)).toBe('kategori')
    expect(tolkaPackordning('annat')).toBe('kategori')
  })
})

describe('det jag själv ska packa', () => {
  it('är det jag bär och det alla har var sin av, men inte andras saker eller det som inte ska med', () => {
    const min = rad({ bars_av: 'anna' })
    const gemensam = rad({ bars_av: 'anna', gemensam: true })
    const alla = rad({ alla: true })
    expect(attPacka([min, gemensam, alla, rad({ bars_av: 'oscar' }), rad({ gemensam: true }), rad({ bars_av: 'anna', med: false })], 'anna')).toEqual([min, gemensam, alla])
  })
})

describe('bockar', () => {
  it('alla personer packar en rad som alla ska ha, annars den som bär den', () => {
    expect(somPackar(rad({ alla: true }), [anna, oscar, bamse])).toEqual(['anna', 'oscar'])
    expect(somPackar(rad({ bars_av: 'oscar' }), [anna, oscar])).toEqual(['oscar'])
    expect(somPackar(rad({ gemensam: true }), [anna, oscar])).toEqual([])
  })

  it('räknar hur mycket av det egna som är packat, utan det som inte ska med', () => {
    const a = rad({ bars_av: 'anna' })
    const b = rad({ alla: true })
    const c = rad({ bars_av: 'anna', med: false })
    const status = statusKarta([bock(a, 'anna'), bock(b, 'oscar')])
    expect(packat([a, b, c], status, anna)).toEqual({ packat: 1, totalt: 2 })
    expect(packat([a, b, c], status, oscar)).toEqual({ packat: 1, totalt: 1 })
  })
})

describe('vikter från packlistan', () => {
  it('räknar var och ens egen sovsäck och den gemensamma saken på den som bär den', () => {
    const sovsack = rad({ alla: true, vikt_g: 1000 })
    const talt = rad({ gemensam: true, bars_av: 'oscar', vikt_g: 1800 })
    const v = startvikter(viktrader([sovsack, talt], [bock(sovsack, 'anna', { vikt_g: 780 })]), [
      { ...anna, matandel: null },
      { ...oscar, matandel: null },
    ], new Map())
    expect(v.get('anna')!.bas).toBe(780)
    expect(v.get('oscar')!.bas).toBe(2800)
  })
})

describe('nya rader', () => {
  it('kopierar namn, vikt och kategori från förrådet och sätter vem som bär', () => {
    const s = sak({ namn: 'Nemo Hornet', kategori: 'talt', underkategori: 'talt', vikt_g: 900, produkt_id: 'p1' })
    expect(packradFranSak(s, 't', { som: 'jag', id: 'anna' })).toMatchObject({
      tur_id: 't', namn: 'Nemo Hornet', kategori: 'talt', underkategori: 'talt', vikt_g: 900, produkt_id: 'p1', bars_av: 'anna', alla: false, gemensam: false,
    })
    expect(packradFranSak(s, 't', { som: 'gemensam', id: 'anna' })).toMatchObject({ bars_av: 'anna', gemensam: true, alla: false })
    expect(packradFranSak(s, 't', { som: 'alla' })).toMatchObject({ bars_av: null, gemensam: false, alla: true })
  })

  it('gör ett förslag till en gemensam rad som ingen bär', () => {
    expect(packradFranForslag(FORSLAG_GEMENSAMT[0], 't')).toMatchObject({ namn: 'Tält', gemensam: true, bars_av: null, alla: false, vikt_g: null })
  })

})

describe('frågan om dubbletter', () => {
  const namn = new Map([['anna', 'Anna'], ['oscar', 'Oscar'], ['pichi', 'Pichi']])
  const forsta = (rader: PackradRad[]) => dubbletter(rader)[0]
  const fraga = (rader: PackradRad[]) => dubblettText(forsta(rader), namn)

  it('säger vilka som tar med en var', () => {
    expect(fraga([rad({ underkategori: 'brannare', bars_av: 'anna' }), rad({ underkategori: 'komplett_kok', bars_av: 'oscar' })])).toBe(
      'Kök: Anna och Oscar tar med en var. Behövs båda?',
    )
    expect(
      fraga([rad({ underkategori: 'forband', bars_av: 'anna' }), rad({ underkategori: 'forband', bars_av: 'oscar' }), rad({ underkategori: 'forband', bars_av: 'pichi' })]),
    ).toBe('Förbandslåda: Anna, Oscar och Pichi tar med en var. Behövs alla tre?')
  })

  it('säger när samma person tar med flera, och när några inte har någon som tar med dem', () => {
    expect(fraga([rad({ underkategori: 'talt', bars_av: 'anna', antal: 3 })])).toBe('Tält: 3 i listan, och Anna tar med dem. Behövs alla tre?')
    expect(fraga([rad({ underkategori: 'brannare', bars_av: 'anna' }), rad({ underkategori: 'brannare', gemensam: true })])).toBe(
      'Kök: Anna tar med en, och en till har ingen tagit på sig. Behövs båda?',
    )
    expect(fraga([rad({ underkategori: 'karta', gemensam: true }), rad({ underkategori: 'karta', gemensam: true })])).toBe(
      'Karta och kompass: 2 i listan, som ingen tar med ännu. Behövs båda?',
    )
  })

  it('svarar med samma antal som frågan', () => {
    expect(dubblettSvar(forsta([rad({ underkategori: 'talt', antal: 2 })]))).toBe('Ja, båda behövs')
    expect(dubblettSvar(forsta([rad({ underkategori: 'talt', antal: 2 }), rad({ underkategori: 'talt' })]))).toBe('Ja, alla behövs')
  })
})

describe('gasforslag', () => {
  it('är patronerna med vikten, och raden bärs av mig när jag är ensam', () => {
    const f = gasforslag(470)!
    expect([f.namn, f.vikt_g, f.typ]).toEqual(['Gas, 450 g + 100 g', 843, 'forbrukas'])
    expect(packradFranForslag(f, 't')).toMatchObject({ gemensam: true, bars_av: null })
    expect(packradFranForslag(f, 't', { som: 'jag', id: 'anna' })).toMatchObject({ gemensam: false, alla: false, bars_av: 'anna' })
  })
  it('finns inte när inget fattas eller det blir för många patroner', () => {
    expect([gasforslag(0), gasforslag(5000)]).toEqual([null, null])
  })
})

describe('medGas', () => {
  const gas = FORSLAG_GEMENSAMT.find((f) => f.underkategori === 'bransle')!
  it('sätter patronerna som räcker på sommaren i gasförslaget', () => {
    // Två personer i sju dagar: 2 × 460 g = 920 g. Två 450 g räcker inte, så det blir tre patroner med minst överskott.
    const r = medGas([gas], 2, 7)
    expect(r[0].namn).toBe('Gas, 2 × 450 g + 100 g')
    expect(r[0].hjalp).toMatch(/Primus/)
    // Fulla patroner: 645 + 645 + 198 g. Vikten följer med till raden i packlistan.
    expect(r[0].vikt_g).toBe(1488)
    expect(packradFranForslag(r[0], 't').vikt_g).toBe(1488)
  })

  it('räknar med snösmältning för en vintertur', () => {
    // Två personer i sju dagar på vintern: 2 × 680 g = 1 360 g. Fyra patroner, och den som ger exakt 1 360 g.
    const r = medGas([gas], 2, 7, true)
    expect(r[0].namn).toBe('Gas, 2 × 450 g + 2 × 230 g')
    expect(r[0].hjalp).toMatch(/snösmältning enligt Primus/)
  })

  it('en person i två dagar behöver en 230-grammare', () => {
    expect(medGas([gas], 1, 2)[0].namn).toBe('Gas, 230 g')
  })

  it('rör inte de andra förslagen och lämnar gasen som den är utan dagar', () => {
    const talt = FORSLAG_GEMENSAMT[0]
    expect(medGas([talt, gas], 3, 4)[0]).toEqual(talt)
    expect(medGas([gas], 3, 0)[0]).toEqual(gas)
    expect(medGas([gas], 0, 4)[0]).toEqual(gas)
  })
})

describe('iPacklistan', () => {
  it('hittar saker med samma produkt eller samma namn, och ens egen modell', () => {
    const saker = [
      { id: 'a', namn: 'Fjällräven Kajka 85', produkt_id: 'p1' },
      { id: 'b', namn: 'Min sovsäck', produkt_id: null },
      { id: 'c', namn: 'Tält', produkt_id: 'p3' },
      { id: 'd', namn: 'Stormkök', produkt_id: null },
    ]
    const rader = [
      { namn: 'Kajka 85 (omdöpt)', produkt_id: 'p1' },
      { namn: 'min sovsäck ', produkt_id: null },
    ]
    expect([...iPacklistan(saker, rader, [{ namn: 'Tält', produkt_id: null }])].sort()).toEqual(['a', 'b', 'c'])
    expect(iPacklistan(saker, []).size).toBe(0)
  })

  it('håller isär två storlekar av samma modell, som har samma namn men var sin produkt', () => {
    const namn = 'Fjällräven Abisko Three Seasons'
    const saker = [
      { id: 'regular', namn, produkt_id: 'p-regular' },
      { id: 'long', namn, produkt_id: 'p-long' },
      { id: 'egen', namn, produkt_id: null },
    ]
    expect([...iPacklistan(saker, [{ namn, produkt_id: 'p-long' }])].sort()).toEqual(['egen', 'long'])
    expect([...iPacklistan(saker, [], [{ namn, produkt_id: 'p-regular' }])].sort()).toEqual(['egen', 'regular'])
    // En rad utan produkt går bara att jämföra på namnet.
    expect(iPacklistan(saker, [{ namn, produkt_id: null }]).size).toBe(3)
  })

  it('håller isär två storlekar av samma plagg, men bara när raden har en storlek', () => {
    const saker = [
      { id: 'm', namn: 'Jacka', produkt_id: 'p', storlek: 'M' },
      { id: 'l', namn: 'Jacka', produkt_id: 'p', storlek: 'L' },
    ]
    expect([...iPacklistan(saker, [{ namn: 'Jacka', produkt_id: 'p', storlek: 'L' }])]).toEqual(['l'])
    expect(iPacklistan(saker, [{ namn: 'Jacka', produkt_id: 'p', storlek: null }]).size).toBe(2)
  })
})

describe('gruppens förslag', () => {
  const sovsack = rad({ namn: 'Sovsäck', alla: true })
  const kasa = rad({ namn: 'Kåsa', alla: true })
  const talt = rad({ namn: 'Tält', gemensam: true })

  it('väntar på mig tills jag har valt min sak, oavsett vad andra har valt', () => {
    const status = statusKarta([bock(sovsack, 'anna', { namn: 'Marmot Helium', vikt_g: null }), bock(kasa, 'oscar', { namn: 'Kupilka', vikt_g: 89 })])
    expect(vantarPaMig(sovsack, status, 'anna')).toBe(false)
    expect(vantarPaMig(kasa, status, 'anna')).toBe(true)
    expect(vantarPaMig(talt, status, 'anna')).toBe(false)
    expect(vantarPaMig(kasa, status, null)).toBe(false)
    expect(minaVal([sovsack, kasa, talt], status, 'anna')).toEqual({ valda: 1, totalt: 2 })
  })

  it('utan sådana rader finns inget att räkna', () => {
    expect(minaVal([talt], statusKarta([]), 'anna')).toBeNull()
    expect(minaVal([sovsack], statusKarta([]), null)).toBeNull()
  })
})

describe('borjaMed', () => {
  const alla = (namn: string, underkategori: string) => rad({ namn, underkategori, alla: true })
  const under = alla('Liggunderlag', 'liggunderlag')
  const sack = alla('Sovsäck', 'sovsack')
  const rygg = alla('Ryggsäck', 'ryggsack')
  const mossa = alla('Mössa', 'huvudbonad')
  const talt = rad({ namn: 'Tält', underkategori: 'talt', gemensam: true, vikt_g: 2400, bars_av: 'oscar' })
  const lista = [mossa, under, sack, rygg, talt]

  it('ger ryggsäcken, sovsäcken och liggunderlaget innan jag har valt något, också när någon annan har en vikt', () => {
    expect(borjaMed(lista, statusKarta([]), 'anna')).toEqual([rygg, sack, under])
    expect(borjaMed(lista, statusKarta([bock(sack, 'oscar', { namn: 'Helags', vikt_g: 980 })]), 'anna')).toEqual([rygg, sack, under])
  })

  it('är tom så fort något jag bär har en vikt, också 0 g', () => {
    expect(borjaMed(lista, statusKarta([bock(mossa, 'anna', { namn: 'Min mössa', vikt_g: 0 })]), 'anna')).toEqual([])
    expect(borjaMed(lista, statusKarta([]), 'oscar')).toEqual([])
  })

  it('tar inte med det jag inte behöver eller har valt utan vikt', () => {
    const status = statusKarta([bock(rygg, 'anna', { behovs_inte: true }), bock(sack, 'anna', { namn: 'Gammal sovsäck' })])
    expect(borjaMed(lista, status, 'anna')).toEqual([under])
  })

  it('är tom för den som inte är med i turen och när listan saknar de sakerna', () => {
    expect(borjaMed(lista, statusKarta([]), null)).toEqual([])
    expect(borjaMed([mossa], statusKarta([]), 'anna')).toEqual([])
  })
})

describe('behövs inte för mig', () => {
  const stavar = rad({ namn: 'Stavar', alla: true, vikt_g: 400 })
  const sovsack = rad({ namn: 'Sovsäck', alla: true })
  const bockar = [bock(stavar, 'anna', { behovs_inte: true, packad: false })]
  const status = statusKarta(bockar)

  it('räknas inte i mina val, min packning eller min vikt, men för de andra', () => {
    expect(filtrera([stavar, sovsack], 'min', 'anna', status)).toEqual([sovsack])
    expect(filtrera([stavar, sovsack], 'min', 'oscar', status)).toEqual([stavar, sovsack])
    expect(filtrera([stavar, sovsack], 'alla', 'anna', status)).toEqual([stavar, sovsack])
    expect(minaVal([stavar, sovsack], status, 'anna')).toEqual({ valda: 0, totalt: 1 })
    expect(attPacka([stavar, sovsack], 'anna', status)).toEqual([sovsack])
    expect(packat([stavar, sovsack], status, { id: 'anna', typ: 'person' }).totalt).toBe(1)
    expect(somPackar(stavar, [{ id: 'anna', typ: 'person' }, { id: 'oscar', typ: 'person' }], status)).toEqual(['oscar'])
    const vikter = packvikter(viktrader([stavar], bockar), [{ id: 'anna', typ: 'person', matandel: null }, { id: 'oscar', typ: 'person', matandel: null }])
    expect(vikter.get('anna')).toMatchObject({ bas: 0, saknas: 0 })
    expect(vikter.get('oscar')).toMatchObject({ bas: 400 })
  })
})

describe('antalstext', () => {
  it('går ihop med Packa, som också räknar Alltid med', () => {
    expect(antalstext(42, 42, 0)).toBe('42 saker')
    expect(antalstext(1, 1, 0)).toBe('1 sak')
    expect(antalstext(42, 42, 3)).toBe('42 saker och 3 i Alltid med')
    expect(antalstext(42, 40, 3)).toBe('42 saker, varav 2 du inte packar, och 3 i Alltid med')
  })
})
