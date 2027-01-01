import { describe, expect, it } from 'vitest'
import { etappdagar, type Etappdag } from '@/moduler/turer/logik/etapper'
import { avstandKm, type Punkt } from '@/moduler/turer/logik/karta'
import type { Lagerfil, Ledpost } from '@/moduler/turer/logik/kartlager'
import { packaUppHojder, type Hojdfil } from '@/moduler/turer/logik/ledhojd'
import { byggNat, natlinjerForDagar, type Natfil } from '@/moduler/turer/logik/lednat'
import { ledlinjerForDagar, skapaLedplan } from '@/moduler/turer/logik/ledplan'
import { ledvag } from '@/moduler/turer/logik/ledvag'
import { bytbarDag, bytesforslag, dagskillnad, forslagsnamn, forslagsprofil, forslagsvia, stugforslag, svart, type Stugforslag } from '@/moduler/turer/logik/stugaitur'
import type { Etapp } from '@/lib/typer'

const filer = import.meta.glob<string>(['/public/osm/leder.json', '/public/osm/rutor/1[67]_13[345].json', '/public/osm/nat/1[67]_13[345].json', '/public/osm/hojd/padjelantaleden.json'], { query: '?raw', import: 'default', eager: true })
const las = <T,>(f: string) => JSON.parse(filer[`/public/osm/${f}`]) as T
const rutor = ['16_133', '16_134', '16_135', '17_133', '17_134', '17_135'].map((ruta) => ({ ruta, fil: las<Lagerfil>(`rutor/${ruta}.json`), nat: las<Natfil>(`nat/${ruta}.json`) }))
const { leder } = las<{ leder: Ledpost[] }>('leder.json')
const kanda = new Set(leder.map((l) => l.namn))
const plan = skapaLedplan('Padjelantaleden', ledvag(rutor.filter((r) => leder.find((l) => l.namn === 'Padjelantaleden')!.rutor.includes(r.ruta)), 'Padjelantaleden')!)
const nat = byggNat(rutor, [plan], new Map([['Padjelantaleden', packaUppHojder(las<Hojdfil>('hojd/padjelantaleden.json').hojder)]]))

const orter: [string, string, number][] = [
  ['Kvikkjokk', 'Njunjes', 15.6],
  ['Njunjes', 'Såmmarlappa', 18.3],
  ['Såmmarlappa', 'Darreluoppal', 14.8],
  ['Darreluoppal', 'Duottar', 9.6],
  ['Duottar', 'Stáloluokta', 17.5],
  ['Stáloluokta', 'Låddejåhkå', 23],
  ['Låddejåhkå', 'Kisuris', 22],
  ['Kisuris', 'Änonjálmme', 14.8],
]
const etapp = (dag: number, v: Partial<Etapp>): Etapp => ({ id: String(dag), tur_id: 't', dag, fran: null, till: null, km: null, natt: null, boende: null, bokad: false, notering: null, linje: null, led: null, ...v })
const tur = (v: Record<number, Partial<Etapp>> = {}) =>
  etappdagar(8, orter.map(([fran, till, km], i) => etapp(i + 1, { fran, till, km, led: 'Padjelantaleden', ...(i === 7 ? { boende: 'ingen' } : { natt: `${till} Fjällstuga`, boende: 'stuga' }), ...v[i + 1] })))
const linjerFor = (dagar: readonly Etappdag[]) => {
  const l = ledlinjerForDagar(plan, dagar).filter((l) => !l.gissad)
  const klara = new Set(l.map((x) => x.dag.dag))
  return [...l, ...natlinjerForDagar(nat, dagar.filter((d) => !klara.has(d.dag)), l[0]?.linje[0] ?? null)].sort((a, b) => a.dag.dag - b.dag.dag)
}
const vid = (ort: string): Punkt => nat.platser.find((p) => p.ort === ort)!.punkt
const forslagTill = (ort: string, dagar = tur()) => stugforslag(nat, dagar, linjerFor(dagar), vid(ort), kanda)
/** Turen när förslaget är sparat, som databasen gör det. */
const sparat = (dagar: readonly Etappdag[], { andring }: Stugforslag) => {
  const rader = new Map(dagar.flatMap((d) => (d.etapp ? [[d.dag, d.etapp] as const] : [])))
  for (const r of andring.rader) rader.set(r.dag, etapp(r.dag, r))
  for (const d of andring.taBort ?? []) rader.delete(d)
  return etappdagar(andring.dagar!, [...rader.values()])
}
const vagen = (f: Stugforslag) => [f.dagar[0].fran.ort, ...f.dagar.map((d) => d.till.ort)]

describe('gå till en stuga som turen inte går till', () => {
  it('går till Pieskehaure över Vaimok, och turen blir lika lång', () => {
    const dagar = tur({ 3: { bokad: true }, 6: { bokad: true } })
    const [forst, andra] = forslagTill('Pieskehaure', dagar)
    expect(vagen(forst)).toEqual(['Njunjes', 'Vaimok', 'Pieskehaure', 'Stáddajåhkå', 'Stáloluokta'])
    expect(forst).toMatchObject({ forsta: 2, fler: 0, slutar: null, ersatter: [2, 3, 4, 5], hoppar: ['Såmmarlappa', 'Darreluoppal', 'Duottar'] })
    // Bara de fyra dagarna ändras, och bokningen dag 6 står kvar.
    expect(forst.andring).toMatchObject({ dagar: 8, taBort: [], bokningar: [3] })
    expect(forst.andring.rader.map((r) => r.dag)).toEqual([2, 3, 4, 5])
    expect(forst.andring.rader[1]).toMatchObject({ fran: 'Vaimok', till: 'Pieskehaure', natt: 'Pieskehaure Fjällstuga', boende: 'stuga', bokad: false, linje: null })
    expect(forst.dagar[2].vag.texter[0].text).toContain('vad')
    expect(forslagsnamn(forst)).toBe('Från Njunjes till Stáloluokta')
    expect(dagskillnad(forst)).toBe('4 dagar, 88 km. Turen blir lika lång.')
    expect(andra.fler).toBeGreaterThan(0)
  })

  it('hänger ihop på kartan när det är sparat, för varje stuga och förslag', () => {
    for (const ort of ['Pieskehaure', 'Vaimok', 'Kutjaure', 'Sårjåsjaure', 'Stáddajåhkå', 'Vaisaluokta', 'Pårte']) {
      const alla = forslagTill(ort)
      expect(alla.length, ort).toBeGreaterThan(0)
      for (const f of alla) {
        const ny = sparat(tur(), f)
        const linjer = linjerFor(ny)
        expect(linjer.map((l) => l.dag.dag), `${ort}: ${vagen(f)}`).toEqual(ny.map((d) => d.dag))
        expect(ny.some((d) => d.etapp?.till === ort)).toBe(true)
        linjer.slice(1).forEach((l, i) => expect(avstandKm(l.linje[0], linjer[i].linje.at(-1)!), `${ort} dag ${l.dag.dag}`).toBeLessThan(1.5))
        ny.slice(1).forEach((d, i) => expect(d.etapp?.fran).toBe(ny[i].etapp?.till))
        expect(ny.at(-1)!.etapp?.boende).toBe('ingen')
      }
    }
  })

  it('flyttar dagarna efter när turen blir längre, och bokningarna får göras om', () => {
    const dagar = tur({ 2: { notering: 'Köp bröd' }, 6: { bokad: true } })
    const vaimok = forslagTill('Vaimok', dagar).find((f) => f.fler === 1)!
    expect(vagen(vaimok)).toEqual(['Njunjes', 'Vaimok', 'Såmmarlappa'])
    expect(vaimok.andring).toMatchObject({ dagar: 9, bokningar: [6] })
    expect(vaimok.andring.rader.find((r) => r.dag === 3)).toMatchObject({ till: 'Såmmarlappa', notering: 'Köp bröd' })
    expect(vaimok.andring.rader.find((r) => r.dag === 7)).toMatchObject({ till: 'Låddejåhkå', bokad: false })
  })

  it('föreslår vägen via Kutjaure till Vaisaluokta, där båten också går', () => {
    const [forst, andra] = forslagTill('Vaisaluokta')
    expect(vagen(forst)).toEqual(['Låddejåhkå', 'Kutjaure', 'Vaisaluokta'])
    expect([forslagsnamn(forst), forslagsvia(forst)]).toEqual(['Från Låddejåhkå till Vaisaluokta', 'via Kutjaure'])
    expect(dagskillnad(forst)).toBe('2 dagar, 34 km. Turen slutar i Vaisaluokta och blir lika lång.')
    expect(forst.hoppar).toEqual(['Kisuris', 'Änonjálmme'])
    expect(forst.andring.rader).toMatchObject([
      { dag: 7, till: 'Kutjaure', boende: 'stuga' },
      { dag: 8, till: 'Vaisaluokta', natt: null, boende: 'ingen' },
    ])
    expect(vagen(andra)).toEqual(['Kisuris', 'Vaisaluokta'])
    // Trycker man på Kutjaure går det att både sluta som förut och i Vaisaluokta.
    const kutjaure = forslagTill('Kutjaure')
    expect(kutjaure[0]).toMatchObject({ slutar: null, fler: 0 })
    expect(kutjaure.map(vagen)).toContainEqual(['Låddejåhkå', 'Kutjaure', 'Vaisaluokta'])
  })

  it('kan börja i Vaisaluokta när turen går åt andra hållet', () => {
    const vand = etappdagar(8, orter.toReversed().map(([till, fran, km], i) => etapp(i + 1, { fran, till, km, led: 'Padjelantaleden' })))
    const forst = forslagTill('Vaisaluokta', vand).find((f) => f.borjar)!
    expect(vagen(forst)).toEqual(['Vaisaluokta', 'Kutjaure', 'Låddejåhkå'])
    expect(forst).toMatchObject({ forsta: 1, fler: 0, borjar: 'Vaisaluokta', slutar: null })
    expect(dagskillnad(forst)).toBe('2 dagar, 34 km. Turen börjar i Vaisaluokta och blir lika lång.')
  })

  it('ersätter aldrig en dag man har ritat själv', () => {
    const ritad = tur({ 4: { linje: [vid('Darreluoppal'), vid('Duottar')] } })
    const linjer = [...linjerFor(tur())].map((l) => ({ ...l, dag: ritad[l.dag.dag - 1] }))
    for (const f of stugforslag(nat, ritad, linjer, vid('Pieskehaure'), kanda)) expect(f.ersatter).not.toContain(4)
  })

  it('visar höjdmeter och långa dagar så att förslagen går att jämföra', () => {
    const [forst] = forslagTill('Pieskehaure')
    const profil = forslagsprofil(forst)!
    expect(profil.upp).toBe(forst.dagar.reduce((s, d) => s + d.vag.profil!.upp, 0))
    expect(svart(forst)).toMatch(/^1\s\d{3} m upp och 2 långa dagar$/)
    // Saknas höjderna för en dag visas ingen summa, som annars skulle bli för låg.
    const utan = { dagar: forst.dagar.map((d, i) => (i ? d : { ...d, vag: { ...d.vag, profil: null } })) }
    expect(forslagsprofil(utan)).toBeNull()
    expect(svart(utan)).toBe('2 långa dagar')
  })

  it('har inget förslag för en stuga där turen redan stannar', () => {
    expect(forslagTill('Duottar')).toEqual([])
  })

  it('byter en stuga där turen redan stannar, och turen hänger ihop efteråt', () => {
    const dagar = tur({ 7: { bokad: true } })
    const dag = bytbarDag(dagar, linjerFor(dagar), vid('Kisuris'))!
    expect(dag).toBe(7)
    const [forst, ...fler] = bytesforslag(nat, dagar, linjerFor(dagar), dag, kanda)
    expect(vagen(forst)).toEqual(['Låddejåhkå', 'Kutjaure', 'Änonjálmme'])
    expect(forst).toMatchObject({ forsta: 7, fler: 0, ersatter: [7, 8], hoppar: ['Kisuris'], slutar: null, andring: { bokningar: [7] } })
    for (const f of [forst, ...fler]) expect(linjerFor(etappdagar(8, [...new Map([...dagar.map((d) => d.etapp!), ...f.andring.rader.map((r) => etapp(r.dag, r))].map((e) => [e.dag, e])).values()]))).toHaveLength(8)
  })

  it('säger hellre ingenting när varje annan stuga ger en för lång dag', () => {
    expect(bytesforslag(nat, tur(), linjerFor(tur()), 3, kanda)).toEqual([])
  })

  it('byter aldrig starten, och slutet bara mot ett ställe där båten går', () => {
    const dagar = tur()
    expect(bytbarDag(dagar, linjerFor(dagar), vid('Kvikkjokk'))).toBeNull()
    const sista = bytesforslag(nat, dagar, linjerFor(dagar), 8, kanda).map((f) => f.slutar)
    expect(sista.every((o) => ['Akka', 'Vaisaluokta', 'Änonjálmme'].includes(o!))).toBe(true)
  })
})
