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
  it('visar namnet, När med datum och vandringsdagar och Skapa tur, men ingen Avbryt', () => {
    const html = rita()
    for (const t of ['Vad heter turen?', 'När? (frivilligt)', 'Avresa', 'Hemkomst', 'type="date"', 'Vandringsdagar', 'Reservdagar', 'extra dagar om vädret stoppar er', 'kan vara färre än resans dagar', 'type="number"', 'fylla i det senare i turen', 'Skapa tur']) expect(html).toContain(t)
    expect(html).not.toContain('Avbryt')
    expect(html).not.toContain('Vänner som ska med')
  })

  it('visar vännerna att välja när man har vänner', () => {
    vanner.lista = [{ user_id: 'v1', namn: 'Astra', bild_uppdaterad: null, turer_ihop: 1, senaste_tur: null }]
    const html = rita()
    expect(html).toContain('Vänner som ska med')
    expect(html).toContain('Astra')
    expect(html).toContain('läggs till som redigerare')
  })

  it('visar Fyll i vännerna från med grupperna när man har en grupp med medlemmar', () => {
    vanner.lista = [{ user_id: 'v1', namn: 'Astra', bild_uppdaterad: null, turer_ihop: 1, senaste_tur: null }]
    grupper.lista = [{ id: 'g1', namn: 'Fjällgänget', medlemmar: ['v1'] }]
    const html = rita()
    expect(html).toContain('Fyll i vännerna från')
    expect(html).toContain('Fjällgänget')
  })
})
