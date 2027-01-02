import { describe, expect, it } from 'vitest'
import { KATEGORIER } from './forrad'
import { godkanda, importera } from './katalogimport'
import { gArAttSoka, passarSokning, sokdelar, sokfilter, sokforslag, sokord, sokvillkor } from './katalogsokning'

type Rad = ReturnType<typeof godkanda>[number]

/** Raderna i CSV-filerna, som är huvudlistan för katalogen. */
const filer = import.meta.glob<string>('../../../../supabase/katalog/*.csv', { query: '?raw', import: 'default', eager: true })
const katalog: Rad[] = Object.values(filer).flatMap((fil) => godkanda(importera(fil)))

/** Samma urval som databasen gör med sokfilter. */
function sok(text: string): Rad[] {
  const delar = sokdelar(text)
  return katalog.filter((r) => passarSokning(delar, r))
}
const sorter = (rader: Rad[]) => [...new Set(rader.map((r) => r.underkategori))].sort()
const marken = (rader: Rad[]) => [...new Set(rader.map((r) => r.marke))].sort()

it('jacka ger alla sorters jackor men inga byxor och tröjor', () => {
  const rader = sok('jacka')
  expect(sorter(rader)).toEqual(expect.arrayContaining(['isolering', 'mellanlager', 'regnklader', 'vindklader']))
  expect(rader.filter((r) => ['byxor', 'poncho', 'vast'].includes(String(r.egenskaper.plagg)) && !/jacket/i.test(r.modell))).toEqual([])
  expect(sorter(rader)).not.toContain('byxor')
})

describe('sokord', () => {
  it('delar upp texten i ord med små bokstäver', () => {
    expect(sokord('  Hilleberg   AKTO ')).toEqual(['hilleberg', 'akto'])
    expect(sokord('Fjällräven')).toEqual(['fjällräven'])
  })

  it('delar på allt som inte är bokstäver eller siffror, så att inget kan ändra filtret', () => {
    expect(sokord('X-Mid 1')).toEqual(['x', 'mid', '1'])
    expect(sokord('a,b)or(c.eq%_"')).toEqual(['a', 'b', 'or', 'c', 'eq'])
    expect(sokord('%%% ,,, ()')).toEqual([])
  })

  it('tar högst fem ord', () => {
    expect(sokord('a b c d e f g')).toHaveLength(5)
  })
})

describe('gArAttSoka', () => {
  it('kräver minst två tecken som går att söka på', () => {
    expect(gArAttSoka('')).toBe(false)
    expect(gArAttSoka(' a ')).toBe(false)
    expect(gArAttSoka('--')).toBe(false)
    expect(gArAttSoka('ak')).toBe(true)
    expect(gArAttSoka('x 1')).toBe(true)
  })
})

describe('sokfilter', () => {
  it('ger ett filter per ord, i märke, modell och version', () => {
    expect(sokfilter('rab 2')).toEqual([
      'marke.imatch."r[aåäæ]b",modell.imatch."r[aåäæ]b",version.imatch."r[aåäæ]b"',
      'marke.imatch."2",modell.imatch."2",version.imatch."2"',
    ])
  })

  it('tar med sorten, med egenskapen när ordet bara gäller en del av den', () => {
    expect(sokfilter('tarp')[0]).toContain(',underkategori.in.(tarp)')
    expect(sokfilter('regnjacka')[0]).toContain(',and(underkategori.in.(regnklader),egenskaper->>plagg.in.(jacka))')
    expect(sokfilter('2 personer')).toEqual(['egenskaper->>personer.eq.2'])
  })

  it('tar med hela huvudkategorin när ordet finns i dess namn', () => {
    expect(sokfilter('vindskydd')[0]).toContain('underkategori.in.(talt,tarp,vindsack,hangmatta,talttillbehor)')
    expect(sokfilter('sova')[0]).toContain('underkategori.in.(sovsack,quilt,liggunderlag,kudde,lakan,sittunderlag,pump)')
  })

  it('gissar inte sort på ett eller två tecken', () => {
    expect(sokfilter('tä')[0]).not.toContain('underkategori')
  })

  it('släpper aldrig igenom tecken från söktexten som kan ändra filtret', () => {
    for (const f of sokfilter('a".b)|(c.* or(id.eq.1)\\')) for (const m of f.matchAll(/imatch\."([^"]*)"/g)) expect(m[1]).toMatch(/^[\p{L}\p{N}[\]+?^$|() -]+$/u)
  })
})

describe('vardagsorden', () => {
  it('pekar bara på sorter som finns', () => {
    const finns = new Set<string>(KATEGORIER.flatMap((k) => k.under.map((u) => u.nyckel)))
    for (const ord of ['gasol', 'gasbrännare', 'gaskök', 'spritkök', 'stormkök', 'campingkök', 'kastrull', 'sked', 'regnjacka', 'regnbyxor', 'regnställ', 'vindjacka', 'dunjacka', 'vinterjacka', 'fleecejacka', 'vandringsbyxor', 'vandringskängor', 'vattenfilter', 'vattenflaska', 'vattenblåsa', 'liggmatta', 'gåstavar', 'mygghatt', 'inreach', 'nödsändare', 'PLB', 'satellitsändare']) {
      const sort = sokvillkor(ord)[0].find((v) => v.typ === 'sort')
      expect(sort?.sorter.every((s) => finns.has(s)), ord).toBe(true)
    }
  })
})

describe('sökningar mot katalogens rader', () => {
  it.each([
    ['nalo', 'Hilleberg'],
    ['hileberg', 'Hilleberg'],
    ['fjallraven keb', 'Fjällräven'],
    ['termarest', 'Therm-a-Rest'],
    ['thermarest neoair', 'Therm-a-Rest'],
    ['haglofs', 'Haglöfs'],
    ['norröna', 'Norrøna'],
  ])('%s hittar %s', (text, marke) => {
    expect(marken(sok(text))).toContain(marke)
  })

  it.each([
    ['regnjacka', ['regnklader']],
    ['skaljacka', ['regnklader']],
    ['gasol', ['bransle']],
    ['gaspatron', ['bransle']],
    ['dunjackor', ['isolering']],
    ['vattenfilter', ['filter', 'rening']],
    ['sovsäckar', ['sovsack']],
    ['ryggsack', ['dagsryggsack', 'ryggsack']],
  ])('%s ger rätt sort', (text, sort) => {
    expect(sorter(sok(text))).toEqual(sort)
  })

  it('förstår antal personer', () => {
    for (const text of ['tält 2 personer', '2-personstält', 'tvåmanstält', 'tält 2 pers']) {
      const traffar = sok(text)
      expect(traffar.length, text).toBeGreaterThan(50)
      expect(traffar.every((r) => r.egenskaper.personer === 2), text).toBe(true)
    }
  })

  it('kombinerar märke och vardagsord', () => {
    expect(sok('trangia gasbrännare').map((r) => r.modell)).toEqual(['Gas burner Storm', 'Multifuel burner X2'])
  })

  it('hittar nödsändarna på vardagsorden', () => {
    for (const text of ['nödsändare', 'PLB', 'inreach', 'satellit']) expect(sorter(sok(text)), text).toEqual(['kommunikation'])
    expect(marken(sok('nödsändare'))).toEqual(['ACR', 'Garmin', 'Ocean Signal', 'SPOT', 'ZOLEO'])
  })

  // Det här ger inga träffar förrän katalogen får produkterna. Då visar sidan förslag och Skapa egen produkt.
  it('ger inget påhittat för det som katalogen saknar', () => {
    for (const text of ['kniv', 'mygghatt']) expect(sok(text), text).toEqual([])
  })

  it('tappar aldrig en träff där varje ord står i namnet', () => {
    for (const text of ['hilleberg nallo', 'trangia 25-1', 'fjällräven keb', 'therm-a-rest', 'msr pocketrocket', 'pocket rocket', 'spork', 'sawyer', 'kåsa', 'tarp', 'z lite', 'x-mid 1', "arc'teryx beta", 'exos', 'osprey 58']) {
      const traffar = new Set(sok(text))
      const iNamnet = katalog.filter((r) => sokord(text).every((o) => [r.marke, r.modell, r.version].some((t) => t?.toLowerCase().includes(o))))
      expect(iNamnet.length, text).toBeGreaterThan(0)
      expect(iNamnet.filter((r) => !traffar.has(r)), text).toEqual([])
    }
  })
})

describe('vardagsord i alla kategorier', () => {
  it.each([
    ['kupoltält', ['talt']],
    ['fyrmannatält', ['talt']],
    ['telt', ['talt']],
    ['tält', ['talt']],
    ['skor', ['kangor', 'lagerskor']],
    ['dunsovsäck', ['sovsack', 'quilt']],
    ['vintersovsäck', ['sovsack']],
    ['sovsäck -5', ['sovsack']],
    ['sovsäck 0 grader', ['sovsack']],
    ['skumunderlag', ['liggunderlag']],
    ['madrass', ['liggunderlag']],
    ['trangiakök', ['komplett_kok']],
    ['kopp', ['kasa']],
    ['ulltröja', ['mellanlager', 'trojor', 'understall']],
    ['tröja', ['mellanlager', 'trojor', 'understall']],
    ['t-shirt', ['trojor', 'understall']],
    ['långkalsonger', ['understall']],
    ['sockar', ['strumpor']],
    ['behå', ['bh']],
    ['väst', ['mellanlager']],
    ['linne', ['understall']],
    ['trailskor', ['kangor']],
    ['kenger', ['kangor']],
    ['ficklampa', ['pannlampa']],
  ])('%s ger rätt sort', (text, tillatna) => {
    const traffar = sorter(sok(text))
    expect(traffar.length).toBeGreaterThan(0)
    expect(traffar.filter((s) => !tillatna.includes(s))).toEqual([])
  })

  it('läser temperaturen på en sovsäck, men inte siffror i andra namn', () => {
    expect(sok('sovsäck -5').every((r) => Number(r.egenskaper.komfort_temp_c) >= -10 && Number(r.egenskaper.komfort_temp_c) <= -3)).toBe(true)
    expect(sok('trangia 25-1').length).toBeGreaterThan(0)
  })
})

describe('ryggsäcken som en ny användare söker den', () => {
  const volym = (r: Rad) => Number(r.egenskaper.volym_l)

  it('förstår liter, ungefär', () => {
    for (const text of ['ryggsäck 60 liter', 'ryggsäck 60l', 'ryggsäck 60 l', '60 liters ryggsäck']) {
      const traffar = sok(text)
      expect(traffar.length, text).toBeGreaterThan(20)
      expect(traffar.every((r) => volym(r) >= 48 && volym(r) <= 72), text).toBe(true)
      // Alla storlekar av en modell är med, också när den minsta rymmer mindre.
      expect(traffar.filter((r) => r.marke === 'Osprey' && r.modell === 'Ariel 55'), text).toHaveLength(2)
    }
    expect(sokfilter('1,5 l')[0]).toContain('egenskaper->>volym_l.in.("1.5")')
  })

  it('förstår dam och herr', () => {
    for (const text of ['ryggsäck dam', 'damryggsäck', 'osprey ryggsäck dam']) {
      const traffar = sok(text)
      expect(traffar.length, text).toBeGreaterThan(5)
      expect(traffar.every((r) => r.egenskaper.passform === 'dam'), text).toBe(true)
    }
  })

  it('bryr sig inte om småord, och delar modell och siffra', () => {
    expect(sok('min ryggsäck från osprey')).toEqual(sok('osprey ryggsäck'))
    expect(sok('exos58')).toEqual(sok('exos 58'))
    expect(sok('exos 58').length).toBeGreaterThan(0)
  })

  it.each(['vandringsryggsäck', 'väska', 'backpack'])('%s ger ryggsäckar', (text) => {
    expect(sorter(sok(text))).toContain('ryggsack')
  })
})

describe('sokforslag', () => {
  it('föreslår alla kategorier och sedan orden för sig', () => {
    expect(sokforslag('fjällräven kniv 2', true).map((f) => f.text)).toEqual(['fjällräven kniv 2', 'fjällräven', 'kniv'])
    expect(sokforslag('fjällräven kniv', false).map((f) => f.text)).toEqual(['fjällräven', 'kniv'])
  })

  it('har inget att föreslå för ett ensamt ord utan vald kategori', () => {
    expect(sokforslag('kniv', false)).toEqual([])
  })
})
