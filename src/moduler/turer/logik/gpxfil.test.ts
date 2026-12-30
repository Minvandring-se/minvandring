import { describe, expect, it } from 'vitest'
import type { Etapp } from '@/lib/typer'
import { lasGpx } from './gpx'
import { gpxFilnamn, skrivGpx } from './gpxfil'
import type { Dagslinje, Punkt } from './karta'
import { profilAv } from './ledhojd'

const dag = (n: number, fran: string, till: string, linje: Punkt[], extra: Partial<Dagslinje> = {}): Dagslinje => ({ dag: { dag: n, etapp: { dag: n, fran, till, km: fran === till ? 0 : 10 } as Etapp, efterTuren: false }, linje, ...extra })
const [A, B]: Punkt[] = [[17, 67], [17.1, 67.1]]
const tur = [dag(1, 'Bilen', 'Stugan <vid> sjön', [A, B]), dag(2, 'Stugan <vid> sjön', 'Stugan <vid> sjön', [B, B], { vila: true }), dag(3, 'Stugan <vid> sjön', 'Bilen', [B, A])]

describe('turen som GPX', () => {
  const fil = skrivGpx('Till & från', tur, new Map([[1, profilAv([500, 640], 12)]]))

  it('har ett spår per dag man går, som appen själv kan läsa', () => {
    expect(lasGpx(fil)).toEqual({ ok: true, delar: [[A, B], [B, A]] })
    expect(fil).toContain('<name>Dag 1: Bilen till Stugan &lt;vid&gt; sjön</name>')
    expect(fil).toContain('<name>Till &amp; från</name>')
  })

  it('tar med höjderna bara för dagar som har dem', () => {
    expect(fil.match(/<ele>\d+<\/ele>/g)).toEqual(['<ele>500</ele>', '<ele>640</ele>'])
  })

  it('har en punkt per ställe, med dagarna man stannar', () => {
    expect(fil).toContain('(dagarna 1–2)')
    expect(fil.match(/<wpt/g)).toHaveLength(3)
  })

  it('anger OpenStreetMap bara när en dag följer en led', () => {
    expect(fil).not.toContain('OpenStreetMap')
    expect(skrivGpx('Tur', [{ ...tur[0], efterLed: true }], new Map())).toContain('opendatacommons.org/licenses/odbl')
  })

  it('ger filen ett namn utan å, ä och ö', () => {
    expect(gpxFilnamn('Jämtland på två ben!')).toBe('jamtland-pa-tva-ben.gpx')
    expect(gpxFilnamn('!!')).toBe('tur.gpx')
  })
})
