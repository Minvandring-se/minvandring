import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { hamtaMedReserv, RESERV_MS } from './hamtaMedReserv'

function prov(sparat: string | null, uppkopplad = true) {
  const handelser: string[] = []
  let svara: (v: string | null) => void = () => {}
  const avbryt = hamtaMedReserv<string, string>({
    hamta: () => new Promise((r) => (svara = r)),
    sparat: () => sparat,
    onNytt: (v) => handelser.push(`nytt ${v}`),
    onSparat: (v) => handelser.push(`sparat ${v}`),
    onFel: () => handelser.push('fel'),
    uppkopplad,
  })
  return { handelser, avbryt, svara: async (v: string | null) => (svara(v), await vi.advanceTimersByTimeAsync(0)) }
}

describe('nätet först, det sparade i reserv', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('visar bara det nya när nätet svarar i tid', async () => {
    const p = prov('gammalt')
    await vi.advanceTimersByTimeAsync(RESERV_MS - 1)
    await p.svara('a')
    await vi.advanceTimersByTimeAsync(RESERV_MS)
    expect(p.handelser).toEqual(['nytt a'])
  })

  it('visar det sparade på ett långsamt nät, och det nya när det kommer', async () => {
    const p = prov('gammalt')
    await vi.advanceTimersByTimeAsync(RESERV_MS)
    expect(p.handelser).toEqual(['sparat gammalt'])
    await p.svara('a')
    expect(p.handelser).toEqual(['sparat gammalt', 'nytt a'])
  })

  it('visar det sparade direkt utan nät, och inget fel när hämtningen sedan misslyckas', async () => {
    const p = prov('gammalt', false)
    await vi.advanceTimersByTimeAsync(0)
    expect(p.handelser).toEqual(['sparat gammalt'])
    await p.svara(null)
    expect(p.handelser).toEqual(['sparat gammalt'])
  })

  it('visar det sparade när hämtningen misslyckas direkt, och fel när inget är sparat', async () => {
    const med = prov('gammalt')
    await med.svara(null)
    expect(med.handelser).toEqual(['sparat gammalt'])
    const utan = prov(null)
    await utan.svara(null)
    expect(utan.handelser).toEqual(['fel'])
  })

  it('gör inget efter avbryt', async () => {
    const p = prov('gammalt')
    p.avbryt()
    await vi.advanceTimersByTimeAsync(RESERV_MS)
    await p.svara('a')
    expect(p.handelser).toEqual([])
  })
})
