import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Datumfalt } from './datumfalt'

describe('Datumfalt', () => {
  it('har alltid min och max, så att året tar fyra siffror', () => {
    const html = renderToStaticMarkup(<Datumfalt value="" onChange={() => {}} />)
    expect(html).toContain('type="date"')
    expect(html).toContain('min="1900-01-01"')
    expect(html).toContain('max="2099-12-31"')
  })

  it('använder ett eget min och max före standardgränserna', () => {
    const html = renderToStaticMarkup(<Datumfalt min="2027-07-10" max="2027-08-01" value="" onChange={() => {}} />)
    expect(html).toContain('min="2027-07-10"')
    expect(html).toContain('max="2027-08-01"')
  })

  it('behåller standardgränsen när det egna min är tomt', () => {
    expect(renderToStaticMarkup(<Datumfalt min={undefined} value="" onChange={() => {}} />)).toContain('min="1900-01-01"')
  })
})
