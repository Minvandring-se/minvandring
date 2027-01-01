import { describe, expect, it } from 'vitest'
import { bytesrader, bytesval, delningar, garAttByta, omvag, raderNu, ritaderader, vandaPlatser, vandTuren, type Bytesrad } from '@/moduler/turer/logik/bytstuga'
import { bytOchDela } from '@/moduler/turer/logik/dagval'
import { bredvid } from '@/moduler/turer/logik/etappvy'
import { utanforLed, utanforText } from '@/moduler/turer/logik/utanforled'
import { etappdagar, type Etappdag } from '@/moduler/turer/logik/etapper'
import type { Lagerfil, Ledpost } from '@/moduler/turer/logik/kartlager'
import { packaUppHojder, type Hojdfil } from '@/moduler/turer/logik/ledhojd'
import { byggNat, natlinjerForDagar, type Natfil } from '@/moduler/turer/logik/lednat'
import { ledlinjerForDagar, skapaLedplan } from '@/moduler/turer/logik/ledplan'
import { ledvag } from '@/moduler/turer/logik/ledvag'
import type { Etapp } from '@/lib/typer'

const filer = import.meta.glob<string>(['/public/osm/leder.json', '/public/osm/rutor/1[67]_13[345].json', '/public/osm/nat/1[67]_13[345].json', '/public/osm/hojd/padjelantaleden.json'], {
  query: '?raw',
  import: 'default',
  eager: true,
})
const las = <T,>(f: string) => JSON.parse(filer[`/public/osm/${f}`]) as T
const rutor = ['16_133', '16_134', '16_135', '17_133', '17_134', '17_135'].map((ruta) => ({ ruta, fil: las<Lagerfil>(`rutor/${ruta}.json`), nat: las<Natfil>(`nat/${ruta}.json`) }))
const { leder } = las<{ leder: Ledpost[] }>('leder.json')
const kanda = new Set(leder.map((l) => l.namn))
const plan = skapaLedplan('Padjelantaleden', ledvag(rutor.filter((r) => leder.find((l) => l.namn === 'Padjelantaleden')!.rutor.includes(r.ruta)), 'Padjelantaleden')!)
const nat = byggNat(rutor, [plan], new Map([['Padjelantaleden', packaUppHojder(las<Hojdfil>('hojd/padjelantaleden.json').hojder)]]))

const etapp = (dag: number, v: Partial<Etapp> = {}): Etapp => ({
  id: String(dag), tur_id: 't', dag, fran: null, till: null, km: null, natt: null, boende: null, bokad: false, notering: null, linje: null, led: null, ...v,
})
const pad = (dag: number, fran: string, till: string, km: number, v: Partial<Etapp> = {}) => etapp(dag, { fran, till, km, natt: `${till} Fjällstuga`, boende: 'stuga', led: 'Padjelantaleden', ...v })
const tur = etappdagar(3, [
  pad(1, 'Stáloluokta', 'Låddejåhkå', 23),
  pad(2, 'Låddejåhkå', 'Kisuris', 22, { bokad: true, notering: 'Köp bröd' }),
  pad(3, 'Kisuris', 'Änonjálmme', 14.8, { natt: null, boende: 'ingen' }),
])
const linjerFor = (dagar: readonly Etappdag[]) => {
  const l = ledlinjerForDagar(plan, dagar).filter((l) => !l.gissad)
  const klara = new Set(l.map((x) => x.dag.dag))
  return [...l, ...natlinjerForDagar(nat, dagar.filter((d) => !klara.has(d.dag)), l[0]?.linje[0] ?? null)].sort((a, b) => a.dag.dag - b.dag.dag)
}
const sparat = (dagar: readonly Etappdag[], rader: readonly Bytesrad[]) => etappdagar(dagar.length, dagar.map((d) => etapp(d.dag, rader.find((r) => r.dag === d.dag) ?? d.etapp ?? {})))

describe('byta stuga', () => {
  it('går från Kisuris till Kutjaure och sedan till Vaisaluokta, som Oscar gick', () => {
    const forst = bytesval(nat, tur, linjerFor(tur), 2)!
    expect([forst.fran.ort, forst.nu.ort, forst.nasta?.ort]).toEqual(['Låddejåhkå', 'Kisuris', 'Änonjálmme'])
    const kutjaure = forst.val.find((v) => v.plats.ort === 'Kutjaure')!
    expect(kutjaure.vag.langd).toBeGreaterThan(16)
    expect(kutjaure.nasta!.linje.at(-1)![0]).toBeGreaterThan(17.3)
    const rader = bytesrader(nat, tur, 2, kutjaure, kanda)
    expect(rader[0]).toMatchObject({ dag: 2, fran: 'Låddejåhkå', till: 'Kutjaure', natt: 'Kutjaure Fjällstuga', boende: 'stuga', bokad: false, notering: 'Köp bröd', led: 'Nordkalottleden', linje: null })
    expect(rader[1]).toMatchObject({ dag: 3, fran: 'Kutjaure', till: 'Änonjálmme', natt: null, boende: 'ingen' })

    const sedan = sparat(tur, rader)
    const linjer = linjerFor(sedan)
    expect(linjer.map((l) => l.dag.dag)).toEqual([1, 2, 3])
    const andra = bytesval(nat, sedan, linjer, 3)!
    const vaisa = andra.val.find((v) => v.plats.ort === 'Vaisaluokta')!
    expect(vaisa.nasta).toBeUndefined()
    const slut = bytesrader(nat, sedan, 3, vaisa, kanda)
    expect(slut).toHaveLength(1)
    expect(slut[0]).toMatchObject({ fran: 'Kutjaure', till: 'Vaisaluokta', natt: null, boende: 'ingen', led: 'Nordkalottleden' })
    // Och tillbaka igen.
    expect(bytesval(nat, sparat(sedan, slut), linjerFor(sparat(sedan, slut)), 3)!.val.map((v) => v.plats.ort)).toContain('Akka')
    expect(linjerFor(sparat(sedan, slut)).at(-1)!.vag?.profil?.upp).toBeGreaterThan(250)
  })

  it('visar de närmaste stugorna först och räknar nästa dag i rätt riktning', () => {
    const { val } = bytesval(nat, tur, linjerFor(tur), 2)!
    expect(val.slice(0, 3).map((v) => v.plats.ort)).toContain('Kutjaure')
    expect(val.every((v) => v.plats.ort !== 'Kisuris' && v.plats.ort !== 'Låddejåhkå' && v.vag.langd <= 35)).toBe(true)
    const akka = val.find((v) => v.plats.ort === 'Akka')
    if (akka?.nasta) expect(akka.nasta.linje[0][0]).toBeCloseTo(akka.vag.linje.at(-1)![0], 1)
  })

  it('går inte på en dag som är ritad för hand', () => {
    const ritad = etappdagar(2, [pad(1, 'A', 'B', 10, { linje: [[17, 67], [17.1, 67]] }), pad(2, 'B', 'C', 10)])
    expect(garAttByta(ritad, [{ dag: ritad[0], linje: [[17, 67], [17.1, 67]] }], 1)).toBe(false)
    expect(garAttByta(tur, linjerFor(tur), 2)).toBe(true)
  })
})

describe('vända turen', () => {
  const linje: [number, number][] = [[17, 67], [17.1, 67.1]]
  const dagar = etappdagar(4, [
    etapp(1, { fran: 'A', till: 'B', km: 10, natt: 'B stuga', boende: 'stuga', bokad: true, led: 'L' }),
    etapp(2, { fran: 'B', till: 'C', km: '12.5', natt: 'C stuga', boende: 'stuga', bokad: true, notering: 'Båt', linje }),
    etapp(3, { fran: 'C', till: 'D', km: 8, natt: 'D tält', boende: 'talt' }),
    etapp(4, { fran: 'D', till: 'E', km: 9, boende: 'ingen' }),
    etapp(6, { fran: 'X', till: 'Y' }),
  ])
  const { rader, bokningar } = vandTuren(dagar)

  it('byter plats på dagarna, platserna och nätterna', () => {
    expect(rader.map((r) => [r.dag, r.fran, r.till, r.km, r.natt, r.boende])).toEqual([
      [1, 'E', 'D', 9, 'D tält', 'talt'],
      [2, 'D', 'C', 8, 'C stuga', 'stuga'],
      [3, 'C', 'B', 12.5, 'B stuga', 'stuga'],
      [4, 'B', 'A', 10, null, 'ingen'],
    ])
    expect(rader[2].linje).toEqual(linje.toReversed())
    expect(rader[2].notering).toBe('Båt')
  })

  it('behåller en bokning som gäller samma natt och säger vilka som måste bokas om', () => {
    expect(rader.map((r) => r.bokad)).toEqual([false, true, false, false])
    expect(bokningar).toEqual([1])
  })

  it('ger samma väg när den vänds två gånger', () => {
    const igen = vandTuren(sparat(dagar.slice(0, 4), rader)).rader
    expect(igen.map((r) => [r.fran, r.till, r.km, r.natt, r.boende])).toEqual(raderNu(dagar, igen).map((r) => [r.fran, r.till, r.km, r.natt, r.boende]))
  })

  it('byter turens startpunkt bara när den är där turen började', () => {
    expect(vandaPlatser({ startpunkt: 'a', destination: 'Padjelanta' }, rader)).toEqual({ startpunkt: 'E' })
    expect(vandaPlatser({ startpunkt: 'Hem', destination: 'E' }, rader)).toEqual({ destination: 'A' })
  })

  it('klarar dagar som inte är planerade', () => {
    expect(vandTuren(etappdagar(3, [])).rader).toEqual([])
    const glest = vandTuren(etappdagar(4, [etapp(1, { fran: 'A', till: 'B' }), etapp(3, { fran: 'C', till: 'D' })])).rader
    expect(glest.map((r) => [r.dag, r.fran, r.till])).toEqual([[1, 'D', 'C'], [2, null, null], [3, 'B', 'A']])
  })
})

describe('en dag som blir för lång', () => {
  const lang = etappdagar(4, [
    pad(1, 'Kvikkjokk', 'Njunjes', 15.7),
    pad(2, 'Njunjes', 'Såmmarlappa', 18.3),
    pad(3, 'Såmmarlappa', 'Darreluoppal', 14.8, { bokad: true, notering: 'Köp bröd' }),
    pad(4, 'Darreluoppal', 'Duottar', 9.6, { bokad: true }),
  ])
  const val = bytesval(nat, lang, linjerFor(lang), 2)!
  const vaimok = val.val.find((v) => v.plats.ort === 'Vaimok')!
  const [delning] = delningar(nat, vaimok.plats, val.nasta!, vaimok.nasta!.langd)

  it('delas vid Såmmarlappa när man går från Vaimok till Darreluoppal', () => {
    expect(vaimok.nasta!.langd).toBeGreaterThan(40)
    expect(delning.plats.ort).toBe('Såmmarlappa')
    expect(delning.forst.langd + delning.sedan.langd).toBeCloseTo(vaimok.nasta!.langd, 0)
    const andring = bytOchDela(nat, lang, bytesrader(nat, lang, 2, vaimok, kanda), 3, delning, kanda)!
    expect(andring.rader.map((r) => [r.dag, r.fran, r.till, r.bokad, r.notering])).toEqual([
      [2, 'Njunjes', 'Vaimok', false, null],
      [3, 'Vaimok', 'Såmmarlappa', false, null],
      [4, 'Såmmarlappa', 'Darreluoppal', false, 'Köp bröd'],
      [5, 'Darreluoppal', 'Duottar', false, null],
    ])
    expect(andring).toMatchObject({ dagar: 5, bokningar: [3, 4] })
  })

  it('delas inte när den är lagom lång', () => {
    expect(delningar(nat, val.fran, val.nu, 18.3)).toEqual([])
  })

  it('ritas bredvid dagen före där de går på samma led, och ensam sedan', () => {
    const sida = bredvid(vaimok.nasta!.linje, vaimok.vag.linje)
    expect(Math.abs(sida[0])).toBe(1)
    expect(sida.at(-1)).toBe(0)
    // Leden viker av norrut, till vänster.
    expect(sida[0]).toBe(-1)
  })
})

describe('utanför led', () => {
  it('varnar för en rak linje mellan stugorna men inte för leden', () => {
    const { linje } = linjerFor(tur)[0]
    const filer = rutor.map((r) => r.fil)
    expect(utanforLed(filer, linje)).toBe(0)
    expect(utanforText(0, 23)).toBeNull()
    const rak = [[16.3, 67.0], [16.3, 67.2]] as [number, number][]
    const km = utanforLed(filer, rak)
    expect(km).toBeGreaterThan(15)
    expect(utanforText(6.2, 22.2)).toContain('Ungefär 6 km går utanför')
    expect(utanforText(22, 22.2)).toContain('ingen markerad led')
    expect(utanforText(null, 22)).toBeNull()
  })
})

describe('en stuga som ingen led går till', () => {
  it('går att välja och rita vägen till, och nästa dag börjar där', () => {
    const fran = etappdagar(3, [pad(1, 'Njunjes', 'Vaimok', 28.7), pad(2, 'Vaimok', 'Såmmarlappa', 27.9), pad(3, 'Såmmarlappa', 'Darreluoppal', 14.8)])
    const val = bytesval(nat, fran, linjerFor(fran), 2)!
    const utan = val.val.filter((v) => v.utanLed)
    expect(utan.length).toBeGreaterThan(0)
    for (const v of utan) {
      expect(v.vag.linje).toEqual([val.fran.punkt, v.plats.punkt])
      expect(v.vag.langd).toBeLessThanOrEqual(20)
    }
    const linje: [number, number][] = [[16.5, 67.0], [16.6, 67.1]]
    const rader = ritaderader(bytesrader(nat, fran, 2, utan[0], kanda), linje)
    expect(rader[0]).toMatchObject({ fran: 'Vaimok', till: utan[0].plats.ort, linje, bokad: false })
    expect(rader[0].km).toBeGreaterThan(10)
    expect(rader[1]).toMatchObject({ dag: 3, fran: utan[0].plats.ort, linje: null })
  })

  it('säger till när leden går en lång omväg', () => {
    const fran = etappdagar(1, [pad(1, 'Vaimok', 'Njunjes', 28.7)])
    const val = bytesval(nat, fran, linjerFor(fran), 1)!
    expect(omvag(val.val.find((v) => v.plats.ort === 'Såmmarlappa')!.vag)).toBeCloseTo(12, 0)
    expect(omvag(bytesval(nat, tur, linjerFor(tur), 2)!.val.find((v) => v.plats.ort === 'Kutjaure')!.vag)).toBeNull()
  })
})
