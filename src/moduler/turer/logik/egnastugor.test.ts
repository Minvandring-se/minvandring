import { describe, expect, it } from 'vitest'
import { allaStugor, EGNA_STUGOR, forslagMedEgnaStugor, medEgnaStugor, rutaMedEgnaStugor } from '@/moduler/turer/logik/egnastugor'
import { rutnyckel, sakerHemsida, type Filplats, type Lagerfil } from '@/moduler/turer/logik/kartlager'

const matskan = EGNA_STUGOR.find((s) => s[3] === 'Matskanstugan')!
const ruta = rutnyckel([matskan[1] / 1e5, matskan[2] / 1e5])

describe('egna stugor', () => {
  it('ligger i Sverige, har egna namn och en sida att läsa mer på', () => {
    for (const [, lng, lat, namn, fakta] of EGNA_STUGOR) {
      expect(lng, namn).toBeGreaterThan(10.9e5)
      expect(lng, namn).toBeLessThan(24.2e5)
      expect(lat, namn).toBeGreaterThan(55.3e5)
      expect(lat, namn).toBeLessThan(69.1e5)
      expect(sakerHemsida(fakta?.hemsida), namn).toMatch(/^https:/)
    }
    expect(new Set(EGNA_STUGOR.map((s) => s[3])).size).toBe(EGNA_STUGOR.length)
  })

  it('ger stugor med fel namn i kartdatan det namn de har', () => {
    const [kebnekaise, akka] = forslagMedEgnaStugor([['Kebnekaise Restaurant', '', 'stuga', 18.6, 67.87], ['Akka', '', 'stuga', 17.4, 67.6]])
    expect(kebnekaise).toEqual(['Kebnekaise', 'Kebnekaise Fjällstation', 'stuga', 18.6, 67.87])
    expect(akka[0]).toBe('Akka')
    const [abisko] = rutaMedEgnaStugor('18_136', { platser: [['stuga', 1877789, 6835957, 'Abiskojåkka Fjällstuga', {}]] } as unknown as Lagerfil).platser
    expect(abisko[3]).toBe('STF Abisko Turiststation')
    expect(abisko[4]?.baddar).toBe('377')
  })

  it('läggs till i sin ruta och byter ut stugan utan namn på samma ställe', () => {
    const namnlos: Filplats = ['obemannad', matskan[1] + 20, matskan[2] + 20]
    const granne: Filplats = ['obemannad', matskan[1] + 30, matskan[2], 'Grannen']
    const topp: Filplats = ['topp', matskan[1], matskan[2]]
    const langtBort: Filplats = ['hydda', matskan[1] + 2000, matskan[2]]
    const ut = medEgnaStugor(ruta, [namnlos, granne, topp, langtBort])
    expect(ut).toContain(matskan)
    expect(ut).not.toContain(namnlos)
    expect(ut).toEqual(expect.arrayContaining([granne, topp, langtBort]))
  })

  it('rör inte rutor utan egna stugor', () => {
    const fil: Lagerfil = { leder: [], linjer: [], platser: [] }
    expect(rutaMedEgnaStugor('0_0', fil)).toBe(fil)
  })

  it('går att skriva i Från och Till, en gång', () => {
    const ut = forslagMedEgnaStugor([['Matskanstugan', '', 'stuga', 16.0, 65.11]])
    expect(ut.filter((p) => p[0] === 'Matskanstugan')).toHaveLength(1)
    expect(ut.some((p) => p[0] === 'Nattsjöstugan')).toBe(true)
  })

  it('har med stugan i Ritsem, fast orten heter likadant, och varje stuga en gång', () => {
    const orten = ['Ritsem', '', 'ort', 17.4757, 67.7199] as const
    const stugor = allaStugor([[...orten], ['Akka', '', 'stuga', 17.4, 67.6]])
    expect(stugor.filter((p) => p[0] === 'Ritsem').map((p) => p[2])).toEqual(['stuga'])
    expect(stugor.filter((p) => p[0] === 'Akka')).toHaveLength(1)
    expect(allaStugor(stugor)).toHaveLength(stugor.length)
  })
})
