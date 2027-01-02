import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { HemTur } from '@/moduler/start/hookar/useHem'
import { LEDFORSLAG } from '@/moduler/turer'
import { grundlage } from '@/moduler/utrustning'
import { HemVy } from './HemVy'

// Hem ritas som HTML utan webbläsare och utan databas. Vyn för en ny användare utan turer går inte att se med ett
// riktigt konto som har turer, så den kontrolleras här.

const rita = (props: Partial<Parameters<typeof HemVy>[0]> = {}) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <HemVy namn="Oscar Edmelin" idag="2027-01-01" turer={[]} nasta={null} led={null} recept={null} grunden={grundlage([])} vanner={[]} {...props} />
    </MemoryRouter>,
  )
const tur = { id: 't1', namn: 'Halvön', destination: null, startpunkt: null, avresa: '2027-02-11', hemkomst: null, dagar: null, reservdagar: 0, skapad: '2026-12-01', deltagare: [] } as unknown as HemTur

describe('Hem', () => {
  it('leder en ny användare till den första vandringen', () => {
    const html = rita()
    for (const t of ['Hej Oscar!', 'Kul att du är här', 'Planera din första vandring', 'Hitta en led', 'Lägg in det du har hemma', 'Vem går du med?']) expect(html).toContain(t)
    expect(html).toContain('href="/?ny=1"')
  })

  it('räknar ner till nästa tur och öppnar den', () => {
    const html = rita({ turer: [tur], nasta: tur })
    expect(html).toContain('41 dagar till')
    expect(html).toContain('href="/tur/t1')
    expect(html).toContain('Hitta din nästa vandring')
  })

  it('leder till landskapen, och till Ny tur med veckans led ifylld', () => {
    const html = rita({ led: LEDFORSLAG.find((l) => l.led === 'Kungsleden')! })
    for (const l of ['fjall', 'kust', 'skog']) expect(html).toContain(`href="/hitta-vandring?landskap=${l}"`)
    expect(html).toContain('href="/?ny=1&amp;led=Kungsleden&amp;var=Sverige"')
    expect(html).toContain('471 km.')
  })

  it('visar vad som finns i grunden och frågar efter det som är kvar', () => {
    const html = rita({ grunden: grundlage([{ underkategori: 'ryggsack' }, { underkategori: 'talt' }]) })
    expect(html).toContain('2 av 6 i grunden är klara')
    expect(html).toContain('aria-label="Tält, finns i förrådet"')
    expect(html).toContain('aria-label="Sovsäck, lägg till"')
    expect(html).toContain('Vilken sovsäck har du?')
    const allt = rita({ grunden: grundlage(['ryggsack', 'talt', 'sovsack', 'brannare', 'regnklader', 'kangor'].map((underkategori) => ({ underkategori }))) })
    expect(allt).toContain('Hela grunden är klar')
    expect(allt).not.toContain('har du?')
  })

  it('öppnar veckans recept där man står', () => {
    expect(rita()).not.toContain('Veckans recept')
    expect(rita({ recept: { id: 'aprikosgrot', namn: 'Aprikosgröt med valnötter', bild: null } })).toContain('href="/?recept=aprikosgrot"')
  })

  it('visar vännerna och har alltid en ledig plats', () => {
    const html = rita({ vanner: ['Kim Ek', 'Lo Berg', 'Mika Dahl', 'Noa Lind'] })
    expect(html).toContain('aria-label="Du, Kim Ek och Lo Berg. Lägg till fler vänner"')
    expect(html).toContain('border-dashed border-accent bg-background')
  })

  it('frågar hur turen gick direkt under rutan med nästa tur', () => {
    expect(rita()).not.toContain('Hur gick det på')
    const html = rita({ turer: [tur], senast: tur, efterTuren: { id: 't1', namn: 'Halvön', inteNu: () => {} } })
    expect(html).toContain('Hur gick det på Halvön?')
    expect(html).toContain('efterat=1')
    expect(html.indexOf('Vart går du nästa gång?')).toBeLessThan(html.indexOf('Hur gick det på'))
    expect(html.indexOf('Hur gick det på')).toBeLessThan(html.indexOf('Hitta din nästa vandring'))
  })

  it('säger till när turerna inte går att hämta', () => {
    expect(rita({ turer: 'fel' })).toContain('Det gick inte att hämta dina turer')
  })
})
