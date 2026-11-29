import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { DetaljLank } from './DetaljLank'

const rita = (adress: string, param: 'recept' | 'torka', varde: string) =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[adress]}>
      <DetaljLank param={param} varde={varde}>
        Öppna
      </DetaljLank>
    </MemoryRouter>,
  )

describe('DetaljLank', () => {
  it('öppnar på samma sida och behåller resten av adressen', () => {
    expect(rita('/matplanering/recept?tur=abc', 'recept', 'aprikosgrot')).toContain('href="/matplanering/recept?tur=abc&amp;recept=aprikosgrot"')
    expect(rita('/matplanering/katalog?del=torka&flik=ravaror&kategori=frukt', 'torka', 'banan')).toContain(
      'href="/matplanering/katalog?del=torka&amp;flik=ravaror&amp;kategori=frukt&amp;torka=banan"',
    )
  })

  it('byter saken när en annan redan är öppen, i stället för att lägga till en till', () => {
    expect(rita('/matplanering/skafferi?recept=gryta', 'recept', 'grot')).toContain('href="/matplanering/skafferi?recept=grot"')
  })

  it('säger att länken öppnar en dialog', () => {
    expect(rita('/', 'recept', 'grot')).toContain('aria-haspopup="dialog"')
  })
})
