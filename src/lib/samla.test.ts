import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { samla } from './samla'

describe('samla', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('kör en gång för tio ändringar i följd', () => {
    const kor = vi.fn()
    const s = samla(kor)
    for (let i = 0; i < 10; i++) {
      s.anropa()
      vi.advanceTimersByTime(100)
    }
    expect(kor).not.toHaveBeenCalled()
    vi.advanceTimersByTime(500)
    expect(kor).toHaveBeenCalledTimes(1)
  })

  it('väntar aldrig längre än gränsen när ändringarna fortsätter', () => {
    const kor = vi.fn()
    const s = samla(kor)
    for (let i = 0; i < 40; i++) {
      s.anropa()
      vi.advanceTimersByTime(100)
    }
    expect(kor).toHaveBeenCalledTimes(1)
  })

  it('kör inte efter avbryt', () => {
    const kor = vi.fn()
    const s = samla(kor)
    s.anropa()
    s.avbryt()
    vi.advanceTimersByTime(5000)
    expect(kor).not.toHaveBeenCalled()
  })
})
