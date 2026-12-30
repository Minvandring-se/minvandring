import { describe, expect, it } from 'vitest'
import { LEDFAKTA } from '@/moduler/turer/logik/ledfakta'
import { LEDTEXTER, ledtext } from '@/moduler/turer/logik/ledtexter'

describe('texterna om lederna', () => {
  const filer = import.meta.glob<string>('/public/osm/leder.json', { query: '?raw', import: 'default', eager: true })
  const namn = new Set((JSON.parse(filer['/public/osm/leder.json']) as { leder: { namn: string }[] }).leder.map((l) => l.namn))

  it.each(Object.entries(LEDTEXTER))('%s finns i kartdatan och har en text och en länk', (led, { text, lasMer }) => {
    expect(namn.has(led)).toBe(true)
    expect(text).toMatch(/^[a-zåäö].*\.$/)
    // Inga tankstreck, och kort nog att läsa på en telefon.
    expect(text).not.toMatch(/[–—]| - /)
    expect(text.length).toBeLessThanOrEqual(230)
    expect(lasMer.adress).toMatch(/^https:\/\//)
    expect(lasMer.namn).not.toBe('')
    // En led har sin text på ett ställe.
    expect(LEDFAKTA[led]?.kort).toBeUndefined()
  })

  it('har ingen text om en led utan källa', () => expect(ledtext('Högsbyleden')).toBeNull())
})
