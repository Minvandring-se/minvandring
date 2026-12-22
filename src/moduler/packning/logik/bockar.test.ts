import { describe, expect, it } from 'vitest'
import { antalAndringar, arBockad, bockfelText, bocksvar, medBockar, skapaBockko, vantarText, type Bock, type Bockar, type Svar } from './bockar'
import type { PackstatusRad } from '@/lib/typer'

const bock = (nyckel: string, varde: boolean): Bock => ({ nyckel, turId: 't', deltagareId: 'jag', typ: 'rad', id: nyckel, namn: `Sak ${nyckel}`, varde })

/** En kö där testet själv svarar på varje sparning, i den ordning de skickades. */
function kopp(paTelefonen: Bock[] = []) {
  let tid = 0
  const minne = new Map(paTelefonen.map((b) => [b.nyckel, b]))
  const klara: [string, boolean][] = []
  const skickat: { nyckel: string; varde: boolean; svara: (svar: Svar) => Promise<void> }[] = []
  const ko = skapaBockko(
    (b) =>
      new Promise((losa) =>
        skickat.push({
          nyckel: b.nyckel,
          varde: b.varde,
          svara: async (svar) => {
            losa(svar)
            await new Promise((r) => setTimeout(r))
          },
        }),
      ),
    {
      las: () => [...minne.values()],
      laggTill: (b) => void minne.set(b.nyckel, b),
      klar: (b, sparad) => {
        minne.delete(b.nyckel)
        klara.push([b.nyckel, sparad])
      },
    },
    () => {},
    () => tid,
  )
  return {
    ko,
    skickat,
    klara,
    telefonen: () => [...minne.values()].map((b) => [b.nyckel, b.varde]),
    vantar: () => ko.lage().vantar.map((b) => b.nyckel),
    fel: () => ko.lage().fel.map((b) => b.namn),
    klocka: (t: number) => (tid = t),
    tryck: (nyckel: string, varde: boolean) => ko.bocka(bock(nyckel, varde)),
    syns: (nyckel: string, hamtat: boolean, hamtad: number) => arBockad(ko.lage().bockar, nyckel, hamtat, hamtad),
  }
}

describe('bockar som sparas i bakgrunden', () => {
  it('syns direkt och skickas utan att vänta på varandra', () => {
    const k = kopp()
    for (const n of ['a', 'b', 'c']) k.tryck(n, true)
    expect(['a', 'b', 'c'].map((n) => k.syns(n, false, 0))).toEqual([true, true, true])
    expect(k.skickat).toHaveLength(3)
    expect(k.vantar()).toEqual([])
  })

  it('skickar två tryck på samma ruta i ordning, och det sista gäller', async () => {
    const k = kopp()
    k.tryck('a', true)
    k.tryck('a', false)
    expect(k.skickat.map((s) => s.varde)).toEqual([true])
    expect(k.syns('a', false, 0)).toBe(false)
    await k.skickat[0].svara('sparad')
    expect(k.skickat.map((s) => s.varde)).toEqual([true, false])
    expect(k.telefonen()).toEqual([['a', false]])
    await k.skickat[1].svara('sparad')
    expect(k.syns('a', true, -1)).toBe(false)
    expect(k.telefonen()).toEqual([])
    expect(k.fel()).toEqual([])
  })

  it('skickar inget mer när man hann trycka tillbaka till samma värde', async () => {
    const k = kopp()
    k.tryck('a', true)
    k.tryck('a', false)
    k.tryck('a', true)
    await k.skickat[0].svara('sparad')
    expect(k.skickat).toHaveLength(1)
    expect(k.syns('a', false, -1)).toBe(true)
  })

  it('låter inte en hämtning som började före sparningen skriva över bocken', async () => {
    const k = kopp()
    k.tryck('a', true)
    k.klocka(100)
    await k.skickat[0].svara('sparad')
    expect(k.syns('a', false, 99)).toBe(true)
    // En senare hämtning gäller, till exempel när man bockat ur saken på en annan telefon.
    expect(k.syns('a', false, 101)).toBe(false)
  })

  it('går tillbaka och säger vilken sak det gäller när databasen säger nej', async () => {
    const k = kopp()
    k.tryck('a', true)
    await k.skickat[0].svara('nekad')
    expect(k.syns('a', false, 0)).toBe(false)
    expect(k.fel()).toEqual(['Sak a'])
    expect(k.klara).toEqual([['a', false]])
    // Ett nytt försök tar bort felet.
    k.tryck('a', true)
    expect(k.fel()).toEqual([])
  })

  it('går tillbaka till det som senast sparades, inte till en gammal hämtning', async () => {
    const k = kopp()
    k.klocka(100)
    k.tryck('a', true)
    await k.skickat[0].svara('sparad')
    k.tryck('a', false)
    await k.skickat[1].svara('nekad')
    expect(k.syns('a', false, 50)).toBe(true)
  })

  it('försöker med det nya värdet när det förra inte gick, utan fel', async () => {
    const k = kopp()
    k.tryck('a', true)
    k.tryck('a', false)
    await k.skickat[0].svara('nekad')
    await k.skickat[1].svara('sparad')
    expect(k.fel()).toEqual([])
    expect(k.syns('a', true, -1)).toBe(false)
  })
})

describe('bockar utan nät', () => {
  it('står kvar och väntar, utan fel, och gäller före allt som hämtas', async () => {
    const k = kopp()
    k.tryck('a', true)
    await k.skickat[0].svara('natfel')
    expect(k.syns('a', false, 999)).toBe(true)
    expect(k.vantar()).toEqual(['a'])
    expect(k.fel()).toEqual([])
    expect(k.telefonen()).toEqual([['a', true]])
  })

  it('skickas en i taget när nätet är tillbaka, och bara det sista trycket', async () => {
    const k = kopp()
    k.tryck('a', true)
    k.tryck('b', true)
    await k.skickat[0].svara('natfel')
    await k.skickat[1].svara('natfel')
    k.tryck('a', false)
    await k.skickat[2].svara('natfel')
    void k.ko.provaIgen()
    void k.ko.provaIgen()
    expect(k.skickat.slice(3).map((s) => [s.nyckel, s.varde])).toEqual([['a', false]])
    await k.skickat[3].svara('sparad')
    await k.skickat[4].svara('sparad')
    expect(k.skickat).toHaveLength(5)
    expect(k.vantar()).toEqual([])
    expect(k.telefonen()).toEqual([])
  })

  it('räknas en gång per sak, och inte när man har bockat i och ur igen', async () => {
    const k = kopp()
    const antal = () => antalAndringar(k.ko.lage().vantar)
    for (let i = 0; i < 101; i++) {
      k.tryck('a', i % 2 === 0)
      await k.skickat[i].svara('natfel')
    }
    expect(antal()).toBe(1)
    k.tryck('a', false)
    await k.skickat[101].svara('natfel')
    expect(antal()).toBe(0)
    // Den skickas ändå, eftersom ett tidigare tryck kan ha kommit fram.
    expect(k.vantar()).toEqual(['a'])
  })

  it('räknar från det som sparades sist', async () => {
    const k = kopp()
    k.tryck('a', true)
    k.tryck('a', false)
    await k.skickat[0].svara('sparad')
    await k.skickat[1].svara('natfel')
    expect(antalAndringar(k.ko.lage().vantar)).toBe(1)
  })

  it('slutar försöka när nätet inte svarar', async () => {
    const k = kopp([bock('a', true), bock('b', true)])
    void k.ko.provaIgen()
    await k.skickat[0].svara('natfel')
    expect(k.skickat).toHaveLength(1)
    expect(k.vantar()).toEqual(['a', 'b'])
    // Nästa försök är inte låst av det förra.
    void k.ko.provaIgen()
    expect(k.skickat).toHaveLength(2)
  })

  it('syns igen när appen öppnas, och skickas då', async () => {
    const k = kopp([bock('a', true)])
    expect(k.syns('a', false, 999)).toBe(true)
    expect(k.vantar()).toEqual(['a'])
    void k.ko.provaIgen()
    await k.skickat[0].svara('sparad')
    expect(k.klara).toEqual([['a', true]])
  })

  it('skickar resten när en ny bock går fram', async () => {
    const k = kopp([bock('a', true)])
    k.tryck('b', true)
    await k.skickat[0].svara('sparad')
    expect(k.skickat.map((s) => s.nyckel)).toEqual(['b', 'a'])
  })

  it('rör inget efter en utloggning', async () => {
    const k = kopp([bock('a', true), bock('b', true)])
    void k.ko.provaIgen()
    k.ko.stoppa()
    await k.skickat[0].svara('sparad')
    expect(k.klara).toEqual([])
    expect(k.skickat).toHaveLength(1)
  })
})

describe('databasens svar', () => {
  const fel = (status: number, code = '') => bocksvar({ error: { code }, status })
  it('skiljer på inget nät, nej och en sak som är borta', () => {
    expect(bocksvar({ error: null, status: 201 })).toBe('sparad')
    expect(fel(409, '23503')).toBe('sparad')
    expect([fel(0), fel(401, '42501'), fel(408), fel(429), fel(503)]).toEqual(Array(5).fill('natfel'))
    expect([fel(403, '42501'), fel(400)]).toEqual(['nekad', 'nekad'])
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

describe('texterna om bockar', () => {
  const namn = (...n: (string | null)[]) => bockfelText(n.map((x) => ({ namn: x })))
  it('säger vilka som inte sparades', () => {
    expect(namn('Tält')).toBe('Bocken för Tält sparades inte. Ladda om sidan och försök igen.')
    expect(namn(null)).toBe('Bocken för en sak i Alltid med sparades inte. Ladda om sidan och försök igen.')
    expect(namn('Tält', 'Kök')).toBe('2 bockar sparades inte: Tält och Kök. Ladda om sidan och försök igen.')
    expect(namn('Tält', 'Kök', 'Gas', 'Karta')).toMatch(/^4 bockar sparades inte: Tält, Kök och 2 till\./)
  })

  it('säger hur många som väntar', () => {
    expect([vantarText(1), vantarText(3)]).toEqual(['1 ändring sparas när du är uppkopplad igen.', '3 ändringar sparas när du är uppkopplad igen.'])
  })
})
