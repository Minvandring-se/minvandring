import { describe, expect, it } from 'vitest'
import { grupperaKategori, grupperaKlader, plaggtyp } from './plaggtyp'
import type { Forradssak } from '@/lib/typer'

type Sak = Pick<Forradssak, 'underkategori' | 'produkter'> & { namn: string }

function sak(namn: string, underkategori: string | null, plagg?: string): Sak {
  return {
    namn,
    underkategori,
    produkter: plagg === undefined ? null : ({ egenskaper: { plagg } } as unknown as Forradssak['produkter']),
  }
}

describe('plaggtyp', () => {
  it('använder katalogens plagg, så att regnjacka och regnbyxor blir olika typer', () => {
    expect(plaggtyp(sak('Keb Eco-Shell Jacket', 'regnklader', 'jacka'))).toBe('jackor')
    expect(plaggtyp(sak('Keb Eco-Shell Trousers', 'regnklader', 'byxor'))).toBe('byxor')
    expect(plaggtyp(sak('Fleece', 'mellanlager', 'troja'))).toBe('trojor')
    expect(plaggtyp(sak('Shorts', 'byxor', 'shorts'))).toBe('byxor')
  })

  it('räknar underställ som underställ, även långkalsonger med plagget byxor', () => {
    expect(plaggtyp(sak('Long Johns', 'understall', 'byxor'))).toBe('understall')
  })

  it('använder underkategorin när den säger vad plagget är och katalogen saknar plagg', () => {
    expect(plaggtyp(sak('Dunjacka', 'isolering'))).toBe('jackor')
    expect(plaggtyp(sak('Vandringsbyxor', 'byxor'))).toBe('byxor')
    expect(plaggtyp(sak('Ullsockor', 'strumpor'))).toBe('strumpor')
  })

  it('delar underkläderna i kalsonger, trosor och bh, och linnena hör till underställen', () => {
    const saker = [sak('Sport-bh', 'bh'), sak('Trosor', 'trosor'), sak('Boxer', 'underklader'), sak('Ullinne', 'understall')]
    expect(grupperaKlader(saker).map((g) => g.etikett)).toEqual(['Underställ', 'Kalsonger', 'Trosor', 'Bh och sport-bh'])
  })

  it('delar huvudbonaderna i mössor, kepsar och hattar, buffar och pannband', () => {
    const saker = [sak('Buff', 'buff'), sak('Solhatt', 'keps'), sak('Mössa', 'huvudbonad'), sak('Pannband', 'pannband')]
    expect(grupperaKlader(saker).map((g) => g.etikett)).toEqual(['Mössor', 'Kepsar och hattar', 'Buffar och halsvärmare', 'Pannband'])
  })

  it('är null när plaggtypen inte går att avgöra', () => {
    expect(plaggtyp(sak('Regnkläder utan plagg', 'regnklader'))).toBeNull()
    expect(plaggtyp(sak('Egen sak', null))).toBeNull()
    expect(plaggtyp(sak('Okänt plagg', 'vindklader', 'kappa'))).toBeNull()
  })
})

describe('grupperaKlader', () => {
  it('grupperar i fast ordning med Övriga kläder sist, och behåller ordningen inom varje grupp', () => {
    const saker = [
      sak('Byxor B', 'regnklader', 'byxor'),
      sak('Okänd', null),
      sak('Jacka', 'regnklader', 'jacka'),
      sak('Byxor A', 'byxor'),
      sak('Underställ', 'understall', 'langarmad'),
    ]
    expect(grupperaKlader(saker).map((g) => [g.etikett, g.saker.map((s) => s.namn)])).toEqual([
      ['Jackor', ['Jacka']],
      ['Byxor', ['Byxor B', 'Byxor A']],
      ['Underställ', ['Underställ']],
      ['Övriga kläder', ['Okänd']],
    ])
  })

  it('ger bara grupper med saker', () => {
    expect(grupperaKlader([sak('Jacka', 'isolering')]).map((g) => g.nyckel)).toEqual(['jackor'])
    expect(grupperaKlader([])).toEqual([])
  })
})

describe('grupperaKategori', () => {
  it('grupperar andra kategorier efter underkategori i katalogens ordning, med Övrigt sist', () => {
    const saker = [sak('Stekpanna', 'kastrull'), sak('Eget', null), sak('Trangia 25', 'komplett_kok'), sak('Gryta', 'kastrull')]
    expect(grupperaKategori('kok', saker).map((g) => [g.etikett, g.saker.map((s) => s.namn)])).toEqual([
      ['Kompletta kök', ['Trangia 25']],
      ['Kokkärl och stekpannor', ['Stekpanna', 'Gryta']],
      ['Övrigt', ['Eget']],
    ])
  })

  it('använder plaggtyp för kläder', () => {
    expect(grupperaKategori('klader', [sak('Jacka', 'regnklader', 'jacka')]).map((g) => g.etikett)).toEqual(['Jackor'])
  })
})
