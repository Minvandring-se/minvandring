import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Forslagsrad } from '@/moduler/mat/komponenter/LaggTill'
import type { Forslag } from '@/moduler/mat/logik/laggtill'
import type { Matprodukt } from '@/lib/typer'

const skafferi = { favoriter: new Set<string>(), hemma: new Map<string, number>(), bokade: new Map<string, number>(), senast: [] }
const rad = (f: Forslag, onAndra?: () => void) =>
  renderToStaticMarkup(<Forslagsrad forslag={f} perPortion={new Map()} skafferi={skafferi} jamforMed="2026-12-04" onValj={() => {}} onAndra={onAndra} />)

describe('Forslagsrad', () => {
  it('lägger till det man skrivit som en egen rätt utan ingredienser', () => {
    const html = rad({ typ: 'fritext', nyckel: 'fritext', namn: 'Pannkakor' })
    expect(html).toContain('Lägg till ”Pannkakor”')
    expect(html).toContain('Egen rätt, utan ingredienser')
  })

  it('visar påsens svenska namn, att man har den hemma och vem den inte passar', () => {
    const pase = { id: 'p', marke: 'Real Turmat', namn: 'Reindeer Stew', svenskt_namn: 'Rengryta', andra_namn: [], vikt_torr_g: 120, kcal: 500, portioner: 1 } as unknown as Matprodukt
    const html = rad({ typ: 'pase', nyckel: 'pase:p', pase, hemma: 2, favorit: false, passarInte: ['Oscar'] })
    expect(html).toContain('Rengryta')
    expect(html).toContain('Reindeer Stew')
    expect(html).toContain('Du har 2 hemma')
    expect(html).toContain('Passar inte Oscar')
  })

  it('har Ändra bara för turens egna rätter', () => {
    const egen = rad({ typ: 'egen', nyckel: 'egen:r', ratt: { id: 'r', namn: 'Gryta', matprodukt_id: null, ansvarig: null, klart: false } }, () => {})
    expect(egen).toContain('aria-label="Ändra Gryta"')
    expect(rad({ typ: 'fritext', nyckel: 'fritext', namn: 'Gryta' }, () => {})).not.toContain('Ändra')
  })
})
