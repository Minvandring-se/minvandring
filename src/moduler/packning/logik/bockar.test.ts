import { describe, expect, it } from 'vitest'
import { arBockad, bockfelText, medBockar, skapaBockko, type Bock, type Bockar } from './bockar'
import type { PackstatusRad } from '@/lib/typer'

/** En kö där testet själv svarar på varje sparning, i den ordning de skickades. */
function kopp() {
  let bockar: Bockar = new Map()
  let tid = 0
  const fel: string[] = []
  const skickat: { nyckel: string; varde: boolean; svara: (ok: boolean) => Promise<void> }[] = []
  const bocka = skapaBockko(
    (b) => (bockar = b),
    (b) => fel.push(b.namn),
    () => tid,
  )
  return {
    fel,
    skickat,
    klocka: (t: number) => (tid = t),
    tryck: (nyckel: string, varde: boolean) => {
      const spara: Bock['spara'] = (v) =>
        new Promise((losa) =>
          skickat.push({
            nyckel,
            varde: v,
            svara: async (ok) => {
              losa(ok)
              await new Promise((r) => setTimeout(r))
            },
          }),
        )
      bocka({ nyckel, namn: `Sak ${nyckel}`, varde, spara })
    },
    syns: (nyckel: string, hamtat: boolean, hamtad: number) => arBockad(bockar, nyckel, hamtat, hamtad),
  }
}

describe('bockar som sparas i bakgrunden', () => {
  it('syns direkt och skickas utan att vänta på varandra', () => {
    const k = kopp()
    for (const n of ['a', 'b', 'c']) k.tryck(n, true)
    expect(['a', 'b', 'c'].map((n) => k.syns(n, false, 0))).toEqual([true, true, true])
    expect(k.skickat).toHaveLength(3)
  })

  it('skickar två tryck på samma ruta i ordning, och det sista gäller', async () => {
    const k = kopp()
    k.tryck('a', true)
    k.tryck('a', false)
    expect(k.skickat.map((s) => s.varde)).toEqual([true])
    expect(k.syns('a', false, 0)).toBe(false)
    await k.skickat[0].svara(true)
    expect(k.skickat.map((s) => s.varde)).toEqual([true, false])
    await k.skickat[1].svara(true)
    expect(k.syns('a', true, -1)).toBe(false)
    expect(k.fel).toEqual([])
  })

  it('skickar inget mer när man hann trycka tillbaka till samma värde', async () => {
    const k = kopp()
    k.tryck('a', true)
    k.tryck('a', false)
    k.tryck('a', true)
    await k.skickat[0].svara(true)
    expect(k.skickat).toHaveLength(1)
    expect(k.syns('a', false, -1)).toBe(true)
  })

  it('låter inte en hämtning som började före sparningen skriva över bocken', async () => {
    const k = kopp()
    k.tryck('a', true)
    k.klocka(100)
    await k.skickat[0].svara(true)
    expect(k.syns('a', false, 99)).toBe(true)
    // En senare hämtning gäller, till exempel när man bockat ur saken på en annan telefon.
    expect(k.syns('a', false, 101)).toBe(false)
  })

  it('går tillbaka och säger vilken sak det gäller när det inte går att spara', async () => {
    const k = kopp()
    k.tryck('a', true)
    await k.skickat[0].svara(false)
    expect(k.syns('a', false, 0)).toBe(false)
    expect(k.fel).toEqual(['Sak a'])
  })

  it('går tillbaka till det som senast sparades, inte till en gammal hämtning', async () => {
    const k = kopp()
    k.klocka(100)
    k.tryck('a', true)
    await k.skickat[0].svara(true)
    k.tryck('a', false)
    await k.skickat[1].svara(false)
    expect(k.syns('a', false, 50)).toBe(true)
  })

  it('försöker med det nya värdet när det förra inte gick, utan fel', async () => {
    const k = kopp()
    k.tryck('a', true)
    k.tryck('a', false)
    await k.skickat[0].svara(false)
    await k.skickat[1].svara(true)
    expect(k.fel).toEqual([])
    expect(k.syns('a', true, -1)).toBe(false)
  })
})

describe('bockarna i listan', () => {
  const status = (r: Partial<PackstatusRad>): PackstatusRad => ({ packrad_id: 'r1', deltagare_id: 'jag', tur_id: 't', packad: false, namn: null, vikt_g: null, produkt_id: null, ...r })
  const tryckt: Bockar = new Map([['r1:jag', { varde: true, sparad: null }]])

  it('ändrar bara min bock och behåller min egen modell', () => {
    const fore = [status({ namn: 'Min', vikt_g: 900 }), status({ deltagare_id: 'oscar' })]
    expect(medBockar(fore, tryckt, 0, 't', [{ id: 'r1' }], 'jag')).toEqual([{ ...fore[0], packad: true }, fore[1]])
  })

  it('ger en rad utan status en bock', () => {
    expect(medBockar([], tryckt, 0, 't', [{ id: 'r1' }, { id: 'r2' }], 'jag')).toEqual([status({ packad: true })])
  })

  it('lägger inte till en bock på en rad som inte finns längre', () => {
    expect(medBockar([], tryckt, 0, 't', [], 'jag')).toEqual([])
  })
})

describe('felet när bockar inte sparades', () => {
  it('säger vilka det gäller', () => {
    expect(bockfelText(['Tält'])).toBe('Bocken för Tält sparades inte. Kontrollera uppkopplingen och försök igen.')
    expect(bockfelText(['Tält', 'Kök'])).toBe('2 bockar sparades inte: Tält och Kök. Kontrollera uppkopplingen och försök igen.')
    expect(bockfelText(['Tält', 'Kök', 'Gas', 'Karta'])).toMatch(/^4 bockar sparades inte: Tält, Kök och 2 till\./)
  })
})
