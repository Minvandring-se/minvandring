import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { Inkopslista } from '@/moduler/mat/komponenter/Inkopslista'
import type { Handlarad } from '@/moduler/mat/logik/handlingslista'

// Listan ritas som HTML utan webbläsare, så att det som visas går att kontrollera.

const rad = (namn: string, kopare: string | null, klart = false): Handlarad => ({
  nyckel: `${kopare}:${namn}`,
  typ: 'vara',
  id: namn,
  namn,
  kopare,
  avdelning: 'mejeri',
  avdelningVald: false,
  mangd: '6 dl',
  gram: 600,
  hemifran: false,
  klart,
  andradFran: null,
})

const personer = [
  { id: 'oscar', namn: 'Oscar' },
  { id: 'lisa', namn: 'Lisa' },
]

function rita(kanAndra: boolean) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <Inkopslista
        rader={[rad('Mjölk', 'oscar'), rad('Grädde', 'lisa', true), rad('Ost', null)]}
        personer={personer}
        farger={new Map()}
        kanAndra={kanAndra}
        mittDeltagareId="oscar"
        skafferi={[]}
        utskrift="/tur/t/mat/inkopslista"
        onBocka={async () => true}
        onAvdelning={async () => true}
      />
    </MemoryRouter>,
  )
}

describe('Inkopslista', () => {
  it('ordnar efter butiksavdelning, med vem som köper på raden och mängden nära namnet', () => {
    const html = rita(true)
    expect(html).toContain('Mejeri och ägg')
    expect(html).toContain('Mjölk, 6\u00a0dl')
    expect(html).toContain('Du köper')
    expect(html).toContain('Lisa köper')
    expect(html).toContain('Ingen köper än')
    expect(html).toContain('Hela gruppen')
    expect(html).toContain('Mina inköp')
    expect(html).toContain('1 av 2 klara')
    // Ägaren bockar åt Oscar och Lisa, men det som ingen köper har ingen ruta. Rutorna är runda.
    expect(html.match(/type="checkbox"/g)?.length).toBe(1 + 2)
    expect(html).toContain('rounded-full border-2')
  })

  it('säger matsedeln när listan är tom', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Inkopslista rader={[]} personer={personer} farger={new Map()} kanAndra mittDeltagareId="oscar" skafferi={[]} utskrift="/x" onBocka={async () => true} onAvdelning={async () => true} />
      </MemoryRouter>,
    )
    expect(html).toContain('Listan fylls på när ni lägger rätter i matsedeln.')
  })

  it('låter en läsare bocka av bara sitt eget', () => {
    const html = rita(false)
    // Bara Oscars rad har en ruta, och läsaren har ingen ruta för att ändra avdelningar.
    expect(html.match(/type="checkbox"/g)?.length).toBe(1)
    expect(html).not.toContain('Ändra butiksavdelning')
  })
})

describe('Inkopslista, ändrad mängd', () => {
  it('visar att mängden har ändrats sedan raden bockades av, och raden som oavbockad', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Inkopslista
          rader={[{ ...rad('Havregryn', 'oscar'), mangd: '3 dl', andradFran: '1 dl' }]}
          personer={personer}
          farger={new Map()}
          kanAndra
          mittDeltagareId="oscar"
          skafferi={[]}
          utskrift="/tur/t/mat/inkopslista"
          onBocka={async () => true}
          onAvdelning={async () => true}
        />
      </MemoryRouter>,
    )
    expect(html).toContain('Mängden har ändrats sedan du bockade av (var 1 dl)')
    expect(html).not.toMatch(/ checked=""/)
  })

  it('säger vem som köpte på någon annans rad, inte du', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Inkopslista
          rader={[{ ...rad('Havregryn', 'lisa'), mangd: '3 påsar', kopTill: '1 påse', kopt: '2 påsar' }, { ...rad('Mjölk', 'lisa'), andradFran: '1 dl' }]}
          personer={personer}
          farger={new Map()}
          kanAndra
          mittDeltagareId="oscar"
          skafferi={[]}
          utskrift="/tur/t/mat/inkopslista"
          onBocka={async () => true}
          onAvdelning={async () => true}
        />
      </MemoryRouter>,
    )
    expect(html).toContain('Lisa har köpt 2 påsar, och 3 påsar behövs nu.')
    expect(html).toContain('Mängden har ändrats sedan Lisa bockade av (var 1 dl)')
    expect(html).not.toContain('Du har köpt')
  })
})
