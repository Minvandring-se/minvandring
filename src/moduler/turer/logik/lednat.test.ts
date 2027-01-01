import { describe, expect, it } from 'vitest'
import type { Lagerfil, Ledpost } from '@/moduler/turer/logik/kartlager'
import { packaUppHojder, type Hojdfil } from '@/moduler/turer/logik/ledhojd'
import { byggNat, natlinjerForDagar, platsMedNamn, vagMellan, type Natfil } from '@/moduler/turer/logik/lednat'
import { ledlinjerForDagar, skapaLedplan } from '@/moduler/turer/logik/ledplan'
import { ledvag } from '@/moduler/turer/logik/ledvag'
import type { Etapp } from '@/lib/typer'

// De riktiga filerna runt Padjelanta, så att vägarna provas som de ser ut i appen.
const filer = import.meta.glob<string>(['/public/osm/leder.json', '/public/osm/rutor/1[67]_13[345].json', '/public/osm/nat/1[67]_13[345].json', '/public/osm/hojd/padjelantaleden.json'], {
  query: '?raw',
  import: 'default',
  eager: true,
})
const las = <T,>(f: string) => JSON.parse(filer[`/public/osm/${f}`]) as T
const RUTOR = ['16_133', '16_134', '16_135', '17_133', '17_134', '17_135']
const rutor = RUTOR.map((ruta) => ({ ruta, fil: las<Lagerfil>(`rutor/${ruta}.json`), nat: las<Natfil>(`nat/${ruta}.json`) }))
const { leder } = las<{ leder: Ledpost[] }>('leder.json')
const plan = skapaLedplan('Padjelantaleden', ledvag(rutor.filter((r) => leder.find((l) => l.namn === 'Padjelantaleden')!.rutor.includes(r.ruta)), 'Padjelantaleden')!)
const nat = byggNat(rutor, [plan], new Map([['Padjelantaleden', packaUppHojder(las<Hojdfil>('hojd/padjelantaleden.json').hojder)]]))
const utanPlan = byggNat(rutor)
const plats = (namn: string, n = nat) => {
  const p = platsMedNamn(n, namn, null)
  if (!p) throw new Error(`${namn} saknas`)
  return p
}
const vag = (a: string, b: string, n = nat) => vagMellan(n, plats(a, n), plats(b, n))

describe('vägen mellan två stugor', () => {
  // Längden och stigningen enligt Länsstyrelsen (Naturkartan) och DNT (ut.no), hämtade 2026-12-29.
  it.each([
    ['Låddejåhkå', 'Kutjaure', 17, 319],
    ['Kutjaure', 'Vaisaluokta', 16.6, 358],
  ])('%s till %s stämmer med källorna', (a, b, km, upp) => {
    const v = vag(a, b)!
    expect(Math.abs(v.langd - km)).toBeLessThan(1.7)
    expect(Math.abs(v.profil!.upp - upp)).toBeLessThan(90)
    expect(v.leder[0]).toBe('Nordkalottleden')
    expect(v.texter).toHaveLength(1)
  })

  it('är lika lång åt andra hållet, med upp och ner ombytta', () => {
    const [fram, bak] = [vag('Låddejåhkå', 'Kutjaure')!, vag('Kutjaure', 'Låddejåhkå')!]
    expect(bak.langd).toBeCloseTo(fram.langd, 5)
    expect(Math.abs(bak.profil!.upp - fram.profil!.ner)).toBeLessThan(25)
    expect(bak.linje[0]).toEqual(fram.linje.at(-1))
  })

  it('följer leden när båda ligger på den, och nätet ger samma höjder', () => {
    const efterLeden = vag('Låddejåhkå', 'Kisuris')!
    const iNatet = vag('Låddejåhkå', 'Kisuris', utanPlan)!
    expect(efterLeden.leder).toEqual(['Padjelantaleden'])
    expect(efterLeden.texter).toHaveLength(1)
    expect(Math.abs(efterLeden.langd - iNatet.langd)).toBeLessThan(0.5)
    expect(Math.abs(efterLeden.profil!.upp - iNatet.profil!.upp)).toBeLessThan(40)
  })

  it('går aldrig över vatten där det går en båt', () => {
    // Kortaste linjen på kartan är båten över Akkajaure. Till fots går man runt.
    expect(vag('Vaisaluokta', 'Akka')!.langd).toBeGreaterThan(6.5)
    for (const p of nat.platser.filter((p) => /ritsem/i.test(p.namn))) expect(vagMellan(nat, plats('Akka'), p)).toBeNull()
  })

  it('har varje plats en gång', () => {
    const orter = nat.platser.map((p) => p.ort)
    for (const o of ['Vaisaluokta', 'Kvikkjokk', 'Kisuris', 'Duottar']) expect(orter.filter((x) => x === o), o).toHaveLength(1)
  })
})

describe('dagar som lämnar sin led', () => {
  const dag = (dag: number, fran: string, till: string, km: number | null, led = 'Nordkalottleden') => ({ dag, efterTuren: false, etapp: { dag, fran, till, km, natt: null, led, linje: null } as unknown as Etapp })

  it('får sin väg ur nätet', () => {
    const linjer = natlinjerForDagar(nat, [dag(7, 'Låddejåhkå', 'Kutjaure', 17), dag(8, 'Kutjaure', 'Vaisaluokta', 17)], null)
    expect(linjer.map((l) => l.dag.dag)).toEqual([7, 8])
    expect(linjer[0].vag!.profil!.upp).toBeGreaterThan(200)
    expect(linjer[1].linje[0]).toEqual(linjer[0].linje.at(-1))
  })

  it('hoppas över när platsen saknas eller sträckan inte stämmer', () => {
    expect(natlinjerForDagar(nat, [dag(1, 'Låddejåhkå', 'Umeå', 17), dag(2, 'Låddejåhkå', 'Kutjaure', 60)], null)).toEqual([])
  })

  it('märks i ledens egna linjer som gissade', () => {
    const [d6, d7] = ledlinjerForDagar(plan, [dag(6, 'Stáloluokta', 'Låddejåhkå', 23, 'Padjelantaleden'), dag(7, 'Låddejåhkå', 'Kutjaure', 17, 'Padjelantaleden')])
    expect(d6.gissad).toBeUndefined()
    expect(d7.gissad).toBe('km')
  })
})

describe('leder som slutar mitt på en annan led', () => {
  const sodra = import.meta.glob<string>(['/public/osm/rutor/1[12]_12[3456].json', '/public/osm/nat/1[12]_12[3456].json', '/public/osm/rutor/14_131.json', '/public/osm/nat/14_131.json'], { query: '?raw', import: 'default', eager: true })
  const natFor = (rutor: string[]) =>
    byggNat(rutor.map((ruta) => ({ ruta, fil: JSON.parse(sodra[`/public/osm/rutor/${ruta}.json`]) as Lagerfil, nat: JSON.parse(sodra[`/public/osm/nat/${ruta}.json`]) as Natfil })))
  const jamtland = natFor(['12_125', '12_126'])
  const dalarna = natFor(['12_123', '12_124', '11_124'])

  // Längderna är ledernas egna i kartdatan.
  it.each([
    ['Sylarna', 'Helags', 19.4, jamtland],
    ['Helags', 'Vålåstugorna', 22.6, jamtland],
    ['Grövelsjön', 'Hävlingestugorna', 11.7, dalarna],
    ['Grövelsjön', 'Svukuriset', 23.8, dalarna],
  ] as const)('%s till %s följer leden', (a, b, km, n) => {
    const v = vag(a, b, n)!
    expect(Math.abs(v.langd - km)).toBeLessThan(0.5)
    expect(v.profil).not.toBeNull()
  })
})
