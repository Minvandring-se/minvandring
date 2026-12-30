import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Maltidskolumn } from '@/moduler/mat/komponenter/Maltidskolumn'
import { utfallningsnyckel } from '@/moduler/mat/logik/matsedel'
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
  behov: [{ deltagare_id: 'o', namn: 'Oscar', vegetarisk: false, vegansk: false, utan: ['gluten'] }],
  personer: [
    { id: 'o', namn: 'Oscar' },
    { id: 'l', namn: 'Lisa' },
  ],
  farger: new Map([
    ['o', 'var(--color-person-a)'],
    ['l', 'var(--color-person-b)'],
  ]),
  korta: new Map([
    ['o', 'O'],
    ['l', 'L'],
  ]),
  kanAndra: true,
  visa: null,
}
const inget = () => {}
const ruta = (d: Partial<Matsedelsdata>, maltid: Maltid = 'lunch') => renderToStaticMarkup(<Maltidsruta dag={dag1} maltid={maltid} data={{ ...grund, ...d }} onOppna={inget} />)
const oppnad = (d: Partial<Matsedelsdata>, utfalld: string | null = null, utanRubrik = false) =>
  renderToStaticMarkup(
    <Maltidskolumn
      utanRubrik={utanRubrik}
      utfalld={new Set(utfalld ? [utfalld] : [])}
      onUtfall={inget}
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
      atgarder={{ onLaggTill: inget, onTaBort: inget, onVem: inget, onAndraRatt: inget }}
    />,
  )

describe('Maltidsruta', () => {
  it('visar rätten utan märke med vilka som äter, bäraren och en kort kostrad', () => {
    const html = ruta({ maltider: [rad('m1', 'pase', 'l')] })
    // Namnet utan märke, ett ord i taget så att det bara bryts mellan ord.
    expect(html).toContain('>Pasta</span> <span class="inline-block max-w-full truncate align-top">med</span> <span class="inline-block max-w-full truncate align-top">vete<')
    // Att alla äter är det vanliga och står inte i rutan.
    expect(html).not.toContain('>Alla<')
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
    // En rätt samma dag, så att dagen är påbörjad.
    const annan = { maltider: [{ ...rad('m9', 'pase'), maltid: 'middag' as const }] }
    expect(ruta(annan)).toContain('border-accent')
    expect(ruta(annan, 'mellanmal')).not.toContain('border-accent')
    // En dag utan någon rätt är inte påbörjad, så dess tomma rutor är neutrala.
    expect(ruta({ maltider: [{ ...rad('m9', 'pase'), dag: 2 }] })).not.toContain('border-accent')
    // I en tur utan rätter är den tomma rutan neutral.
    expect(ruta({})).not.toContain('border-accent')
    expect(ruta({})).toContain('aria-label="Lägg till lunch dag 1"')
  })

  it('ger läsaren ingen uppmaning att lägga till', () => {
    const html = ruta({ kanAndra: false })
    expect(html).not.toContain('Lägg till')
    expect(html).toContain('>Tom<')
  })

  it('markerar en vald tom ruta utan den streckade ramen', () => {
    const html = renderToStaticMarkup(<Maltidsruta dag={dag1} maltid="lunch" data={grund} vald onOppna={inget} />)
    expect(html).toContain('ring-primary')
    expect(html).not.toContain('border-dashed')
  })

  it('tonar ner det den valda personen inte äter, och säger att hen saknar mat', () => {
    const d = { maltider: [rad('m1', 'pase'), rad('m2', 'gryta')], atare: [{ maltid_id: 'm1', deltagare_id: 'l' }, { maltid_id: 'm2', deltagare_id: 'l' }], visa: 'o' }
    const html = ruta(d)
    // Andras rätter syns kvar, nedtonade, och Oscar saknar lunch i rost.
    expect(html).toContain('>vete<')
    expect(html).toContain('äts inte av Oscar')
    expect(html).toContain('Oscar saknar lunch')
    expect(html).not.toContain('Du äter inte här')
    // Med Lisa vald är inget nedtonat och ingen saknar mat, för Oscars del står inget i rost.
    expect(ruta({ ...d, visa: 'l' })).not.toContain('äts inte av')
    expect(ruta({ ...d, visa: 'l' })).not.toContain('saknar lunch')
    expect(ruta({ ...d, visa: 'l' })).not.toContain('color-mix')
  })

  it('visar vilka som äter i högerkanten och bäraren vid hovring', () => {
    const html = ruta({ maltider: [rad('m1', 'gryta', 'l')] })
    expect(html).not.toContain('>Alla<')
    expect(html).toContain('title="Lisa bär"')
    const enAter = ruta({ maltider: [rad('m1', 'gryta')], atare: [{ maltid_id: 'm1', deltagare_id: 'l' }] })
    expect(enAter).toContain('title="Lisa äter"')
    // Ätarna står före namnet och bärarens initial efter, utan ryggsäck. Ryggsäcken står bara för Alla delar.
    expect(enAter.indexOf('title="Lisa äter"')).toBeLessThan(enAter.indexOf('>Gryta<'))
    expect(html.indexOf('title="Lisa bär"')).toBeGreaterThan(html.indexOf('>Gryta<'))
    expect(html).not.toContain('lucide-backpack')
    expect(ruta({ maltider: [{ ...rad('m1', 'gryta'), alla_delar: true }] })).toContain('lucide-backpack')
    expect(ruta({ maltider: [rad('m1', 'gryta')] })).toContain('title="Ingen bär än"')
  })

  it('lägger namnet överst och ätarna och bäraren under i mobil', () => {
    const html = renderToStaticMarkup(<Maltidsruta dag={dag1} maltid="lunch" medMaltid data={{ ...grund, maltider: [rad('m1', 'gryta', 'l')] }} onOppna={inget} />)
    expect(html).not.toContain('>Alla<')
    expect(html.indexOf('>Gryta<')).toBeLessThan(html.indexOf('title="Lisa bär"'))
  })

  it('ger reservdagens rutor streckad kant och den blågrå ytan, utan rost kostrad', () => {
    const [, reserv] = matdagar(1, 1)
    const html = renderToStaticMarkup(<Maltidsruta dag={reserv} maltid="lunch" data={{ ...grund, maltider: [{ ...rad('m1', 'pase'), dag: -1 }] }} onOppna={inget} />)
    expect(html).toContain('border-dashed border-reserv-linje bg-reserv-soft')
    expect(html).toContain('Passar inte Oscar')
    expect(html).not.toContain('text-accent-strong')
  })

  it('ger namnet två rader med en eller två rätter, och en med fler', () => {
    expect(ruta({ maltider: [rad('m1', 'gryta')] })).toContain('line-clamp-2')
    const tre = ruta({ maltider: [rad('m1', 'gryta'), rad('m2', 'pase'), rad('m3', 'jatte')] })
    expect(tre).not.toContain('line-clamp-2">')
    expect(tre).toContain('truncate')
  })
})

describe('Maltidskolumn och Rattrad', () => {
  const utfalld = (rattId: string) => utfallningsnyckel(1, 'lunch', rattId)

  it('visar en kompakt rad med namn, antal, bärare och kostrad', () => {
    const html = oppnad({ maltider: ['a', 'b', 'c'].map((id) => rad(id, 'pase')) })
    // Namnet utan märke, ett ord i taget så att det bara bryts mellan ord.
    expect(html).toContain('>Pasta</span> <span class="inline-block max-w-full truncate align-top">med</span> <span class="inline-block max-w-full truncate align-top">vete<')
    // Tre gånger samma påse till två personer är tre var.
    expect(html).toContain('3 var')
    expect(html).toContain('Passar inte Oscar')
    expect(html).toContain('ingen bär än')
    expect(html).toContain('aria-expanded="false"')
    expect(html).not.toContain('Detaljer')
  })

  it('har Ändra rätten för en egen rätt med ingredienser, Lägg till ingredienser utan, och inget för påsar', () => {
    const utfalldRad = (ratt: string) => oppnad({ maltider: [rad('m1', ratt)] }, utfallningsnyckel(1, 'lunch', ratt))
    expect(utfalldRad('gryta')).toContain('Ändra rätten')
    expect(utfalldRad('jatte')).toContain('Lägg till ingredienser')
    expect(utfalldRad('pase')).not.toContain('Ändra rätten')
    expect(utfalldRad('pase')).not.toContain('Lägg till ingredienser')
    expect(oppnad({ maltider: [rad('m1', 'gryta')], kanAndra: false }, utfallningsnyckel(1, 'lunch', 'gryta'))).not.toContain('Ändra rätten')
  })

  it('fäller ut rätten med Äter, Bär, varningen, Detaljer och Ta bort', () => {
    const html = oppnad({ maltider: ['a', 'b', 'c'].map((id) => rad(id, 'pase')) }, utfalld('pase'))
    expect(html).toContain('aria-expanded="true"')
    expect(html).toContain('Innehåller gluten, passar inte Oscar')
    expect(html).toContain('Alla 2')
    expect(html).toContain('Ingen bär än')
    expect(html).toContain('vem som äter Test Pasta med vete')
    expect(html).toContain('vem som bär Test Pasta med vete')
    expect(html).toContain('3 gånger i måltiden')
    expect(html).toContain('en av 3 Test Pasta med vete från lunch dag 1')
  })

  it('räknar aldrig saknad vikt och energi som noll, och visar ingredienserna', () => {
    const html = oppnad({ maltider: [rad('m1', 'gryta')] }, utfalld('gryta'))
    expect(html).toContain('Energi saknas')
    expect(html).toContain('Vikt saknas')
    expect(html).toContain('Älgfärs, Potatis')
  })

  it('ber en att kontrollera en orimlig portion', () => {
    expect(oppnad({ maltider: [rad('m1', 'jatte')] }, utfalld('jatte'))).toContain('Kontrollera mängderna')
  })

  it('ger läsaren inget att ändra', () => {
    const html = oppnad({ maltider: [rad('m1', 'pase')], kanAndra: false }, utfalld('pase'))
    expect(html).not.toContain('Ändra')
    expect(html).not.toContain('Ta bort')
    expect(html).not.toContain('Lägg till')
  })

  it('säger läget under rubriken och har Lägg till längst ner', () => {
    expect(oppnad({})).toContain('Tom')
    expect(oppnad({})).toContain('Lägg till')
    expect(oppnad({ maltider: [rad('m1', 'gryta')] })).toContain('Alla har mat')
  })

  it('visar fältet Lägg till direkt i en tom måltid i mobilens blad', () => {
    expect(oppnad({}, null, true)).toContain('Sök påse, rätt eller recept')
    expect(oppnad({ kanAndra: false }, null, true)).not.toContain('Sök påse')
  })

  it('tonar ner rätter den valda personen inte äter, och säger att hen saknar mat', () => {
    const html = oppnad({ maltider: [rad('m1', 'gryta')], atare: [{ maltid_id: 'm1', deltagare_id: 'l' }], visa: 'o' })
    expect(html).toContain('Gryta')
    expect(html).toContain('äts inte av Oscar')
    expect(html).toContain('Oscar saknar mat')
  })
})
