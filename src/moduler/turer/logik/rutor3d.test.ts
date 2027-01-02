import { describe, expect, it } from 'vitest'
import type { Etapp } from '@/lib/typer'
import type { Dagslinje, Punkt } from '@/moduler/turer/logik/karta'
import { bildfiler, fonster, hojdfiler, mattKm, namnfiler, omradeForTuren, orkarSkarpt, rutorI, SKARPRUTA, skarpaRutor, skarpnat, type Rutlista } from '@/moduler/turer/logik/rutor3d'

const dag = (nr: number, linje: Punkt[], vila = false): Dagslinje => ({ dag: { dag: nr, efterTuren: false, etapp: {} as Etapp } as Dagslinje['dag'], linje, ...(vila && { vila: true as const }) })
const KVIKKJOKK: Punkt = [17.7196, 66.9537]
const AKKA: Punkt = [17.55, 67.58]
const ABISKO: Punkt = [18.7809, 68.3583]
const NIKKALUOKTA: Punkt = [19.0132, 67.8506]

/** Påhittade skarpa rutor för allt i en ram. */
const lista = (ram: [number, number, number, number]): Rutlista => ({ 0: Object.fromEntries(rutorI(0, ram).map(([k, r]) => [`${k}_${r}`, 'x'])) })

describe('omradeForTuren', () => {
  it('täcker lederna och ritade turer i samma fjäll, med fjäll runt om', () => {
    for (const linje of [[KVIKKJOKK, AKKA], [[12.3621, 63.1693], [12.2736, 63.0426]], [ABISKO, NIKKALUOKTA], [[17.1, 67.2], [17.3, 67.3]]] as Punkt[][]) {
      const omrade = omradeForTuren([dag(1, linje)])!
      expect(omrade.niva).toBe(0)
      for (const [lng, lat] of linje) {
        expect(lng - omrade.ram[0]).toBeGreaterThan(0.1)
        expect(omrade.ram[3] - lat).toBeGreaterThan(0.05)
      }
      // 60 km, eller fram till där de skarpa rutorna tar slut.
      expect(mattKm(omrade, omrade).bredd).toBeGreaterThan(40)
    }
  })

  it('är null där det inte finns rutor och utan vandring', () => {
    expect(omradeForTuren([dag(1, [KVIKKJOKK, AKKA]), dag(2, [[18.3, 57.5], [18.4, 57.6]])])).toBeNull()
    expect(omradeForTuren([dag(1, [[14.1, 55.6], [14.2, 55.7]])])).toBeNull()
    expect(omradeForTuren([dag(1, [AKKA, AKKA], true)])).toBeNull()
    expect(omradeForTuren([])).toBeNull()
  })

  it('väljer en grövre skärpa för en lång tur', () => {
    const allt = lista([14, 64, 21, 70])
    expect(omradeForTuren([dag(1, [ABISKO, KVIKKJOKK])], allt)!.niva).toBe(1)
    const kungsleden = omradeForTuren([dag(1, [ABISKO, [15.1, 65.8]])], allt)!
    expect(kungsleden.niva).toBe(2)
    expect(kungsleden.bredd * kungsleden.hojd).toBeLessThan(2_600_000)
  })

  it('drar in kanten när en ruta saknas där, men aldrig över turen', () => {
    const omrade = omradeForTuren([dag(1, [[17.2, 67.2], [17.4, 67.3]])], lista([16.5, 67, 18, 67.5]))!
    expect(omrade.ram[1]).toBeCloseTo(67, 3)
    expect(omrade.ram[3]).toBeCloseTo(67.5, 3)
    expect(omradeForTuren([dag(1, [[17.2, 66.99], [17.4, 67.3]])], lista([16.5, 67, 18, 67.5]))).toBeNull()
  })

  it('klarar en led på snedden, fast rutorna i hörnen saknas', () => {
    const rutor = { 0: { ...lista([16, 66.75, 18, 68])[0], ...lista([17.5, 67.5, 19.5, 68.75])[0] } }
    const omrade = omradeForTuren([dag(1, [KVIKKJOKK, AKKA, [18.1, 67.8], ABISKO])], rutor)!
    expect(omrade.ram[0]).toBeLessThan(AKKA[0])
    expect(omrade.ram[2]).toBeGreaterThan(ABISKO[0])
    expect(hojdfiler(fonster(0, omrade.ram), rutor).length).toBeLessThan(rutorI(0, omrade.ram).length)
  })
})

describe('filerna', () => {
  const f = fonster(0, [17.1, 67.1, 17.9, 67.4])
  const finnsHar: Rutlista = { 0: { '34_268': 'a', '35_268': 'b', '34_269': 'c', '35_269': 'd' }, 1: { '17_134': 'e' }, namn: { '8_67': 'n' } }

  it('lägger rutorna kant i kant', () => {
    const filer = hojdfiler(f, finnsHar)
    expect(filer.map((r) => r.adress)).toContain('/3d/0/34_268.bin?v=a')
    const [a, b] = [filer.find((r) => r.adress.includes('34_268'))!, filer.find((r) => r.adress.includes('35_269'))!]
    expect([b.x - a.x, a.y - b.y]).toEqual([384, 448])
    expect(Math.min(...filer.map((r) => r.x))).toBeLessThanOrEqual(0)
    expect(Math.max(...filer.map((r) => r.y + r.hojd))).toBeGreaterThanOrEqual(f.hojd)
  })

  it('tar bilden från nästa nivå på små skärmar, på samma plats', () => {
    const [liten, stor] = [bildfiler(f, false, finnsHar), bildfiler(f, true, finnsHar)]
    expect([liten.skala, stor.skala]).toEqual([1, 2])
    expect(liten.filer[0]).toMatchObject({ adress: '/3d/1/17_134.webp?v=e', bredd: 768, hojd: 896 })
    const vast = stor.filer.find((r) => r.adress.includes('34_268'))!
    expect(vast.x).toBe(liten.filer[0].x * 2)
    expect(namnfiler(f, finnsHar)).toEqual(['/3d/namn/8_67.json?v=n'])
  })
})

describe('bilden i full skärpa', () => {
  const ram: [number, number, number, number] = [16.1, 66.9, 17.9, 67.8]
  const f = fonster(0, ram)
  const allt: Rutlista = { skarp: Object.fromEntries(rutorI(0, ram).map(([k, r]) => [`${k}_${r}`, 'm'])) }

  it('tar rutorna runt punkten, den närmaste först, med var sin plats', () => {
    const rutor = skarpaRutor(f, [0.5, 0.5], [3, 3], allt)
    expect(rutor).toHaveLength(9)
    expect(new Set(rutor.map((r) => `${r.x % 3} ${r.y % 3}`)).size).toBe(9)
    // Mitten av området är 17,0 öster och 67,35 norr.
    const [k, r] = rutor[0].adress.match(/skarp\/(\d+)_(\d+)\.webp\?v=m/)!.slice(1).map(Number)
    expect(Math.abs((k + 0.5) * SKARPRUTA.lng - 17)).toBeLessThanOrEqual(SKARPRUTA.lng)
    expect(r).toBe(Math.floor(67.35 / SKARPRUTA.lat))
  })

  it('räknar platsen på kartan från samma hörn som filen', () => {
    const { kolumn, rad, start, matt } = skarpnat(f)
    for (const { x, y, adress } of skarpaRutor(f, [0.2, 0.8], [5, 4], allt)) {
      expect(adress).toContain(`/${kolumn + x}_${rad - y}.`)
      // Rutans nordvästra hörn, räknat som i skuggaren.
      expect(f.ram[0] + ((x - start[0]) / matt[0]) * (f.ram[2] - f.ram[0])).toBeCloseTo((kolumn + x) * SKARPRUTA.lng, 6)
      expect(f.ram[3] - ((y - start[1]) / matt[1]) * (f.ram[3] - f.ram[1])).toBeCloseTo((rad - y + 1) * SKARPRUTA.lat, 6)
    }
  })

  it('håller sig i området och hoppar över rutor som inte finns', () => {
    for (const { x, y } of skarpaRutor(f, [0, 0], [5, 4], allt)) expect(Math.min(x, y)).toBeGreaterThanOrEqual(0)
    expect(skarpaRutor(f, [0.5, 0.5], [3, 3], {})).toEqual([])
  })

  it('används inte i äldre telefoner, på långsamma nät eller när man sparar data', () => {
    expect(orkarSkarpt({ textur: 16384 })).toBe(true)
    expect(orkarSkarpt({ textur: 4096 })).toBe(false)
    expect(orkarSkarpt({ textur: 16384, minne: 2 })).toBe(false)
    expect(orkarSkarpt({ textur: 16384, sparar: true })).toBe(false)
    expect(orkarSkarpt({ textur: 16384, nat: '3g' })).toBe(false)
  })
})
