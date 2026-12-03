import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Maltidsinnehall } from '@/moduler/mat/komponenter/Maltidsinnehall'
import { Maltidsruta, type Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { matdagar, type Naring } from '@/moduler/mat/logik/mat'
import type { Maltid, Maltidsrad, Matprodukt, Ratt } from '@/lib/typer'

// Rutan och den öppnade måltiden ritas som HTML utan webbläsare, så att det som visas går att kontrollera.

const [dag1] = matdagar(1, 0)
const ratt = (id: string, namn: string, matprodukt_id: string | null = null): Ratt => ({ id, namn, matprodukt_id, ansvarig: null, klart: false })
const rad = (id: string, ratt_id: string, bars_av: string | null = null): Maltidsrad => ({ id, dag: 1, maltid: 'lunch', ratt_id, sortering: 0, bars_av })
const portion = (kcal: number, gram: number): Naring => ({ kcal, proteinG: 10, gram, ofullstandig: false })
const pase = { id: 'p1', marke: 'Test', namn: 'Pasta med vete', glutenfri: false, vegetarisk: true, vegansk: false, laktosfri: true, allergener: ['gluten'], spar: [] } as unknown as Matprodukt

const grund: Matsedelsdata = {
  maltider: [],
  atare: [],
  uppslag: { ratter: new Map([ratt('pase', 'Test Pasta med vete', 'p1'), ratt('gryta', 'Gryta'), ratt('jatte', 'Jättegryta')].map((r) => [r.id, r])), pasar: new Map([['p1', pase]]) },
  behov: [{ deltagare_id: 'o', namn: 'Oscar', vegetarisk: false, vegansk: false, glutenfri: true, laktosfri: false, utan: ['gluten'] }],
  personer: [
    { id: 'o', namn: 'Oscar' },
    { id: 'l', namn: 'Lisa' },
  ],
  farger: new Map([
    ['o', 'var(--color-person-a)'],
    ['l', 'var(--color-person-b)'],
  ]),
  kanAndra: true,
  baraMin: null,
}
const inget = () => {}
const ruta = (d: Partial<Matsedelsdata>, maltid: Maltid = 'lunch') => renderToStaticMarkup(<Maltidsruta dag={dag1} maltid={maltid} data={{ ...grund, ...d }} onOppna={inget} />)
const oppnad = (d: Partial<Matsedelsdata>) =>
  renderToStaticMarkup(
    <Maltidsinnehall
      dag={dag1}
      maltid="lunch"
      data={{ ...grund, ...d }}
      perPortion={
        new Map([
          ['pase', portion(600, 150)],
          ['gryta', portion(0, 0)],
          ['jatte', portion(4296, 1365)],
        ])
      }
      ingredienser={new Map([['gryta', ['Älgfärs', 'Potatis']]])}
      atgarder={{ onLaggTill: inget, onTaBort: inget, onVem: inget }}
    />,
  )

describe('Maltidsruta', () => {
  it('visar rätten utan märke med antalet som äter, bäraren och en kort kostrad', () => {
    const html = ruta({ maltider: [rad('m1', 'pase', 'l')] })
    expect(html).toContain('>Pasta med vete<')
    expect(html).toMatch(/× (<!-- -->)?2</)
    expect(html).not.toContain('Test Pasta')
    expect(html).toContain('Passar inte Oscar')
    expect(html).toContain('Lisa bär.')
  })

  it('varnar inte för den som inte äter, men säger vem som saknar mat', () => {
    const html = ruta({ maltider: [rad('m1', 'pase', 'o')], atare: [{ maltid_id: 'm1', deltagare_id: 'l' }] })
    expect(html).not.toContain('Passar inte')
    expect(html).toContain('Oscar saknar lunch')
  })

  it('har rostram när en huvudmåltid är tom, men inte ett mellanmål', () => {
    expect(ruta({})).toContain('border-accent')
    expect(ruta({}, 'mellanmal')).not.toContain('border-accent')
    expect(ruta({})).toContain('aria-label="Lägg till lunch dag 1"')
  })

  it('ger läsaren ingen uppmaning att lägga till', () => {
    const html = ruta({ kanAndra: false })
    expect(html).not.toContain('Lägg till')
    expect(html).toContain('Inget planerat')
  })

  it('markerar en vald tom ruta utan den streckade ramen', () => {
    const html = renderToStaticMarkup(<Maltidsruta dag={dag1} maltid="lunch" data={grund} vald onOppna={inget} />)
    expect(html).toContain('ring-primary')
    expect(html).not.toContain('border-dashed')
  })

  it('visar bara min mat, och att jag saknar mat', () => {
    const d = { maltider: [rad('m1', 'pase'), rad('m2', 'gryta')], atare: [{ maltid_id: 'm1', deltagare_id: 'l' }, { maltid_id: 'm2', deltagare_id: 'l' }], baraMin: 'o' }
    expect(ruta(d)).toContain('Du äter inte här')
    expect(ruta(d)).not.toContain('Pasta med vete')
    expect(ruta({ ...d, baraMin: 'l' })).toContain('Pasta med vete + Gryta')
    expect(ruta({ ...d, baraMin: 'l' })).toContain('Ingen bär din portion än')
    expect(ruta({ ...d, baraMin: 'l', maltider: [rad('m1', 'pase', 'l')], atare: [{ maltid_id: 'm1', deltagare_id: 'l' }] })).toContain('Du bär din portion')
    expect(ruta({ ...d, baraMin: 'l', maltider: [rad('m1', 'pase', 'o')], atare: [{ maltid_id: 'm1', deltagare_id: 'l' }] })).toContain('Oscar bär din portion')
    expect(ruta({ ...d, baraMin: 'l' })).not.toContain('color-mix')
  })
})

describe('Maltidsinnehall', () => {
  it('visar varningen, vem som äter och bär och en rad med antal för samma rätt', () => {
    const html = oppnad({ maltider: ['a', 'b', 'c'].map((id) => rad(id, 'pase')) })
    expect(html).toContain('Inte glutenfri, passar inte Oscar')
    expect(html).toContain('Alla 2')
    expect(html).toContain('Ingen än')
    expect(html).toContain('vem som äter Test Pasta med vete')
    expect(html).toContain('vem som bär Test Pasta med vete')
    expect(html).toContain('3 st')
    expect(html).toContain('aria-label="Ta bort en av 3 Test Pasta med vete från lunch dag 1"')
  })

  it('räknar aldrig saknad vikt och energi som noll, och visar ingredienserna', () => {
    const html = oppnad({ maltider: [rad('m1', 'gryta')] })
    expect(html).toContain('Energi saknas')
    expect(html).toContain('Vikt saknas')
    expect(html).toContain('Älgfärs, Potatis')
  })

  it('ber en att kontrollera en orimlig portion', () => {
    expect(oppnad({ maltider: [rad('m1', 'jatte')] })).toContain('Kontrollera mängderna')
  })

  it('ger läsaren inga knappar', () => {
    expect(oppnad({ maltider: [rad('m1', 'pase')], kanAndra: false })).not.toContain('<button')
  })

  it('visar fältet Lägg till direkt i en tom måltid', () => {
    expect(oppnad({})).toContain('Sök påse, rätt eller recept')
    expect(oppnad({ kanAndra: false })).not.toContain('Sök påse')
  })
})
