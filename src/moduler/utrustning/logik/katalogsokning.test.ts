import { describe, expect, it } from 'vitest'
import { KATEGORIER } from './forrad'
import { gArAttSoka, sokfilter, sokforslag, sokord, sokvillkor } from './katalogsokning'

type Rad = Record<string, string>

/** Raderna i CSV-filerna, som är huvudlistan för katalogen. Ett citerat fält har aldrig semikolon i kolumnerna som söks. */
const filer = import.meta.glob<string>('../../../../supabase/katalog/*.csv', { query: '?raw', import: 'default', eager: true })
const katalog: Rad[] = Object.values(filer).flatMap((fil) => {
  const [huvud, ...rader] = fil
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r?\n/)
    .map((r) => r.split(';'))
  return rader.map((r) => Object.fromEntries(huvud.map((k, i) => [k, r[i] ?? ''])))
})

/** Samma urval som databasen gör med sokfilter. */
function sok(text: string): Rad[] {
  const ord = sokvillkor(text).map((villkor) =>
    villkor.map((v): ((r: Rad) => boolean) => {
      if (v.typ === 'personer') return (r) => r.personer === String(v.antal)
      if (v.typ === 'sort') return (r) => v.sorter.includes(r.underkategori) && (!v.egenskap || v.egenskap[1].includes(r[v.egenskap[0]]))
      const monster = new RegExp(v.monster, 'i')
      return (r) => [r.marke, r.modell, r.version].some((t) => monster.test(t))
    }),
  )
  return katalog.filter((r) => ord.every((villkor) => villkor.some((passar) => passar(r))))
}
const sorter = (rader: Rad[]) => [...new Set(rader.map((r) => r.underkategori))].sort()
const marken = (rader: Rad[]) => [...new Set(rader.map((r) => r.marke))].sort()

it('jacka ger alla sorters jackor men inga byxor och tröjor', () => {
  const rader = sok('jacka')
  expect(sorter(rader)).toEqual(expect.arrayContaining(['isolering', 'mellanlager', 'regnklader', 'vindklader']))
  expect(rader.filter((r) => ['byxor', 'poncho', 'vast'].includes(r.plagg) && !/jacket/i.test(r.modell))).toEqual([])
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
    expect(sokfilter('tält')[0]).toContain('underkategori.in.(talt,tarp,vindsack,hangmatta,talttillbehor)')
    expect(sokfilter('sova')[0]).toContain('underkategori.in.(sovsack,quilt,liggunderlag,kudde,lakan,sittunderlag,pump)')
  })

  it('gissar inte sort på ett eller två tecken', () => {
    expect(sokfilter('tä')[0]).not.toContain('underkategori')
  })

  it('släpper aldrig igenom tecken från söktexten som kan ändra filtret', () => {
    for (const f of sokfilter('a".b)|(c.* or(id.eq.1)\\')) for (const m of f.matchAll(/imatch\."([^"]*)"/g)) expect(m[1]).toMatch(/^[\p{L}\p{N}[\]+?-]+$/u)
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
      expect(traffar.every((r) => r.personer === '2'), text).toBe(true)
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
      const iNamnet = katalog.filter((r) => sokord(text).every((o) => [r.marke, r.modell, r.version].some((t) => t.toLowerCase().includes(o))))
      expect(iNamnet.length, text).toBeGreaterThan(0)
      expect(iNamnet.filter((r) => !traffar.has(r)), text).toEqual([])
    }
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
