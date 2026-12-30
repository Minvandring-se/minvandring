import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

// Formuläret ritas som HTML utan webbläsare och utan databas, så att det som visas går att kontrollera.

const vanner = vi.hoisted(() => ({ lista: [] as import('@/moduler/vanner').Van[] }))
vi.mock('@/moduler/vanner/hookar/useVanner', () => ({ useMinaVanner: () => vanner.lista, laggTillVannerITur: async () => null }))
vi.mock('@/moduler/konto/hookar/useProfilbilder', () => ({ useProfilbilder: () => ({}) }))
const grupper = vi.hoisted(() => ({ lista: [] as { id: string; namn: string; medlemmar: string[] }[] }))
vi.mock('@/moduler/vanner/hookar/useGrupper', () => ({ useGrupper: () => ({ grupper: grupper.lista, laddaOm: async () => {} }) }))

const { NyTurInnehall } = await import('./NyTurRuta')

const rita = () =>
  renderToStaticMarkup(
    <MemoryRouter>
      <NyTurInnehall anvandarId="u1" />
    </MemoryRouter>,
  )

describe('Ny tur', () => {
  it('visar namnet först, sedan platsen, När med datum eller antal dagar och Skapa tur, men inga ledförslag', () => {
    const html = rita()
    for (const t of ['Var ska ni gå?', 'Vad heter turen?', 'När? (frivilligt)', 'Avresa', 'Hemkomst', 'type="date"', 'Vandringsdagar', 'Skriv bara antalet dagar', 'Skapa tur']) expect(html).toContain(t)
    for (const t of ['Avbryt', 'Förslag på leder', 'Reservdagar', 'Vilka ska med?']) expect(html).not.toContain(t)
    expect(html.indexOf('Vad heter turen?')).toBeLessThan(html.indexOf('Var ska ni gå?'))
  })

  it('visar vännerna att välja när man har vänner', () => {
    vanner.lista = [{ user_id: 'v1', namn: 'Astra', bild_uppdaterad: null, turer_ihop: 1, senaste_tur: null }]
    const html = rita()
    expect(html).toContain('Vilka ska med?')
    expect(html).toContain('Astra')
    expect(html).toContain('kan ändra i turen')
  })

  it('visar grupperna att välja på en gång när man har en grupp med medlemmar', () => {
    vanner.lista = [{ user_id: 'v1', namn: 'Astra', bild_uppdaterad: null, turer_ihop: 1, senaste_tur: null }]
    grupper.lista = [{ id: 'g1', namn: 'Fjällgänget', medlemmar: ['v1'] }]
    const html = rita()
    expect(html).toContain('Välj flera på en gång')
    expect(html).toContain('Fjällgänget')
  })
})
