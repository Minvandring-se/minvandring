import { describe, expect, it } from 'vitest'
import type { Lagerfil } from './kartlager'
import { delarAvLed } from './kartlager'
import { kartaUrDelar, kartaUrPlan } from './ledkarta'
import { skapaLedplan } from './ledplan'
import { ledvag } from './ledvag'

const filer = import.meta.glob<string>(['/public/osm/rutor/12_115.json', '/public/osm/rutor/12_126.json'], { query: '?raw', import: 'default', eager: true })
const las = (rutor: string[]) => rutor.map((ruta) => ({ ruta, fil: JSON.parse(filer[`/public/osm/rutor/${ruta}.json`]) as Lagerfil }))
const plan = (led: string, rutor: string[]) => skapaLedplan(led, ledvag(las(rutor), led)!)

describe('leden på kartan i Ny tur', () => {
  it('visar Vildmarksleden från Skatås i väster till Hindås i öster', () => {
    const { linjer, andar, km } = kartaUrPlan(plan('Vildmarksleden', ['12_115']))
    expect(linjer).toHaveLength(1)
    expect(andar.map((a) => a.text)).toEqual(['Skatås', 'Hindås'])
    expect(andar[0].punkt[0]).toBeLessThan(andar[1].punkt[0])
    expect(Math.round(km!)).toBe(39)
  })

  it('visar ett varv av en runda', () => {
    const p = plan('Jämtlandstriangeln', ['12_126'])
    const { linjer, km } = kartaUrPlan(p)
    expect(linjer[0].linje[0]).toEqual(linjer[0].linje.at(-1))
    expect(linjer[0].linje.length).toBeLessThan(p.linje.length)
    expect(Math.round(km!)).toBe(46)
  })

  it('visar alla delar av en led som har flera vägar', () => {
    const delar = delarAvLed(las(['12_115'])[0].fil, 'Vildmarksleden')
    const { linjer, andar, km } = kartaUrDelar([...delar, [[12, 57]]])
    expect(linjer).toHaveLength(delar.length)
    expect([andar, km]).toEqual([[], null])
  })
})
