import { describe, expect, it } from 'vitest'
import { arPlatslista, gallraNamn, platsSomHeter, platsVidPunkt, sokPlatsnamn } from '@/moduler/turer/logik/platsnamn'

const fil = import.meta.glob<string>('/public/osm/namn/platser.json', { query: '?raw', import: 'default', eager: true })
const lista: unknown = JSON.parse(Object.values(fil)[0])
if (!arPlatslista(lista)) throw new Error('Platslistan har fel form')
const { platser } = lista

describe('förslagen på platser', () => {
  it('hittar stugorna på Jämtlandstriangeln och längs Padjelanta', () => {
    for (const ort of ['Storulvån', 'Blåhammaren', 'Sylarna', 'Kutjaure', 'Låddejåhkå']) expect(sokPlatsnamn(platser, ort.slice(0, 5), null).map((p) => p.ort)).toContain(ort)
  })

  it('väljer den närmaste när flera heter likadant', () => {
    const tva = [['Byn', '', 'ort', 15, 60], ['Byn', '', 'ort', 18, 68]] as const
    expect(platsSomHeter(tva.map((t) => [...t]), 'byn', [18, 67])?.punkt).toEqual([18, 68])
    expect(platsSomHeter(platser, '', null)).toBeNull()
  })

  it('ger inget förslag på en bokstav', () => expect(sokPlatsnamn(platser, 'a', null)).toEqual([]))

  it('hittar platsen vid en punkt, men inte en som ligger längre bort', () => {
    const tva = [['Stugan', 'Stugan', 'stuga', 15, 63], ['Byn', 'Byn', 'ort', 15.1, 63]].map((t) => t as (typeof platser)[number])
    expect(platsVidPunkt(tva, [15.002, 63])?.ort).toBe('Stugan')
    expect(platsVidPunkt(tva, [15.05, 63])).toBeNull()
  })

  it('visar den största sjön när två namn krockar, med det första av två namn', () => {
    const fil = { sjoar: [['Lilla sjön', 15, 63, 1], ['Stora - Stuorra', 15, 63, 5]], toppar: [] } as unknown as Parameters<typeof gallraNamn>[0][number]
    expect(gallraNamn([fil], () => ({ x: 200, y: 200 }), { bredd: 400, hojd: 400 }, 12).map((n) => n.text)).toEqual(['Stora'])
  })

  it('visar städer utzoomat och byar, stugor och gårdar längre in', () => {
    const fil = { sjoar: [], toppar: [['Toppen', 1, 0, 1000]], orter: [['Staden', 2, 0, 4], ['Byn', 3, 0, 2], ['Gården', 4, 0, 1]] } as unknown as Parameters<typeof gallraNamn>[0][number]
    const stugor = [{ ort: 'Stugan', namn: 'Stugan', typ: 'stuga' as const, punkt: [5, 0] as [number, number] }]
    const vid = (zoom: number) => gallraNamn([fil], ([x]) => ({ x: x * 100, y: 200 }), { bredd: 600, hojd: 400 }, zoom, [], { stugor }).map((n) => n.text)
    expect(vid(6)).toEqual(['Staden'])
    expect(vid(9.5)).toEqual(['Staden', 'Byn', 'Stugan'])
    expect(vid(12)).toEqual(['Staden', 'Byn', 'Stugan', 'Toppen', 'Gården'])
  })
})
