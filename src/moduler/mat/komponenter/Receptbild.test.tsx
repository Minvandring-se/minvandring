import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Receptbild } from './Receptbild'

describe('Receptbild', () => {
  it('visar Astras receptbild på en platta när receptet saknar illustration', () => {
    const html = renderToStaticMarkup(<Receptbild recept={{ id: 'r1', namn: 'Gryta', bild: false }} typ="kort" />)
    expect(html).toContain('/katalog/kort/mat-recept-960.webp')
    expect(html).toContain('bg-muted')
  })

  it('visar receptets egen bild när den finns', () => {
    const html = renderToStaticMarkup(<Receptbild recept={{ id: 'r1', namn: 'Gryta', bild: true }} typ="kort" />)
    expect(html).toContain('/recept/r1-kort-600.webp')
    expect(html).not.toContain('mat-recept')
  })
})
