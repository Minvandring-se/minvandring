import { describe, expect, it } from 'vitest'
import { allaOrdFinns, ord, sokniva, sokorden } from './sok'

describe('sökning i text', () => {
  it('delar en text i ord med små bokstäver', () => {
    expect(ord('Pasta kokt u. salt')).toEqual(['pasta', 'kokt', 'u', 'salt'])
    expect(ord('X-Mid 1')).toEqual(['x', 'mid', '1'])
    expect(ord('Älgfärs')).toEqual(['älgfärs'])
    expect(ord('  ')).toEqual([])
  })

  it('delar söktexten vid mellanslag', () => {
    expect(sokorden('  X-Mid  1 ')).toEqual(['x-mid', '1'])
  })

  it('kräver att varje ord finns, utan hänsyn till stora och små bokstäver', () => {
    expect(allaOrdFinns('Real Turmat Viltgryta', 'turmat vilt')).toBe(true)
    expect(allaOrdFinns('Real Turmat Viltgryta', 'turmat pasta')).toBe(false)
    expect(allaOrdFinns('Real Turmat Viltgryta', '')).toBe(true)
  })
})

describe('sokniva', () => {
  /** Namnen sorterade efter nivå, och i bokstavsordning inom samma nivå, utan de som inte passar. */
  const ordning = (namn: string[], sok: string) =>
    namn
      .map((n) => ({ n, t: sokniva(n, sok) }))
      .filter((x) => x.t !== null)
      .sort((a, b) => a.t! - b.t! || a.n.localeCompare(b.n, 'sv'))
      .map((x) => `${x.t} ${x.n}`)

  it('mjöl: sammansatta mjölsorter före mjölk, och mjöl inne i ett ord sist', () => {
    const namn = ['Vetemjöl', 'Rågmjöl fullkorn', 'Mjölk fett 3% berikad', 'Mjölkchoklad', 'Rågmjölsgröt', 'Filmjölk fett 3%', 'Kalvdans m. mjölkpulver', 'Pasta okokt']
    expect(ordning(namn, 'mjöl')).toEqual([
      '2 Rågmjöl fullkorn',
      '2 Vetemjöl',
      '3 Mjölk fett 3% berikad',
      '3 Mjölkchoklad',
      '4 Filmjölk fett 3%',
      '4 Kalvdans m. mjölkpulver',
      '4 Rågmjölsgröt',
    ])
    expect(sokniva('Mjöl', 'mjöl')).toBe(0)
  })

  it('ägg: ägg före äggula och äggvita, och pålägg är inget ägg', () => {
    const namn = ['Ägg', 'Ägg rått', 'Äggula rå', 'Äggvita rå', 'Pizzapålägg', 'Påläggskaviar', 'Pasta färsk m. ägg kokt u. salt']
    expect(ordning(namn, 'ägg')).toEqual(['0 Ägg', '1 Ägg rått', '3 Äggula rå', '3 Äggvita rå', '4 Pasta färsk m. ägg kokt u. salt', '4 Pizzapålägg', '4 Påläggskaviar'])
    expect(sokniva('Pizzapålägg', 'pålägg')).toBe(2)
  })

  it('mjölk: mjölk, sedan sammansatt mjölk, sedan det som börjar på mjölk', () => {
    const namn = ['Mjölk fett 3% berikad', 'Lättmjölk fett 0,5%', 'Filmjölk fett 3%', 'Mjölkchoklad', 'Mjölkpulver fett 1%', 'Modersmjölksersättning']
    expect(ordning(namn, 'mjölk')).toEqual([
      '1 Mjölk fett 3% berikad',
      '2 Filmjölk fett 3%',
      '2 Lättmjölk fett 0,5%',
      '3 Mjölkchoklad',
      '3 Mjölkpulver fett 1%',
      '4 Modersmjölksersättning',
    ])
  })

  it('ris: gris och sparris är inga risorter, men råris är det', () => {
    const namn = ['Ris jasmin okokt', 'Råris', 'Havreris kokt', 'Riskaka', 'Gris kotlett rå', 'Sparris grön', 'Polkagris', 'Pastöriserad mjölk']
    expect(ordning(namn, 'ris')).toEqual([
      '1 Ris jasmin okokt',
      '2 Havreris kokt',
      '2 Råris',
      '3 Riskaka',
      '4 Gris kotlett rå',
      '4 Pastöriserad mjölk',
      '4 Polkagris',
      '4 Sparris grön',
    ])
  })

  it('bullens: märket först i namnet är en exakt träff på första ordet', () => {
    expect(sokniva('Bullens Pilsnerkorv 455 g', 'bullens')).toBe(1)
    expect(sokniva('Bullens Pilsnerkorv 455 g', 'pilsnerkorv')).toBe(4)
    expect(sokniva('Pilsnerkorv 455 g', 'pilsnerkorv')).toBe(1)
  })

  it('flera ord, sammansatta ord isär och stora bokstäver', () => {
    expect(sokniva('Ren kött rå', 'ren kött')).toBe(1)
    expect(sokniva('Renkött torkat', 'ren kött')).toBe(1)
    expect(sokniva('Renkött torkat', 'renkött')).toBe(1)
    expect(sokniva('Ren kött rå', 'renkött')).toBe(3)
    expect(sokniva('Älg färs rå', 'älgfärs')).toBe(3)
    expect(sokniva('Pasta fullkorn okokt', 'pasta okokt')).toBe(1)
    expect(sokniva('Fullkornspasta okokt', 'pasta okokt')).toBe(2)
    expect(sokniva('ÄGG', 'ägg')).toBe(0)
    expect(sokniva('Pasta', 'ägg')).toBeNull()
    expect(sokniva('Pasta', '  ')).toBeNull()
  })
})
