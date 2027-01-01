import { useEffect, useState } from 'react'
import { hamtaHojder } from '@/moduler/turer/hookar/hamtaKartlager'
import { packaUppHojder } from '@/moduler/turer/logik/ledhojd'
import { cn } from '@/lib/utils'

const BREDD = 320
const HOJD = 80
const PUNKTER = 110

/** Kurvan som en väg i en ruta på BREDD × HOJD, med medelhöjden i varje del av leden. */
function vag(hojder: readonly number[], max: number): string {
  const n = Math.min(PUNKTER, hojder.length)
  return Array.from({ length: n }, (_, i) => {
    const del = hojder.slice(Math.floor((i * hojder.length) / n), Math.max(Math.floor(((i + 1) * hojder.length) / n), Math.floor((i * hojder.length) / n) + 1))
    const h = del.reduce((s, v) => s + v, 0) / del.length
    return `${((i / (n - 1)) * BREDD).toFixed(1)} ${(HOJD - 3 - (Math.max(0, h) / max) * (HOJD - 8)).toFixed(1)}`
  }).join('L')
}

/**
 * Höjdkurvan för en hel led, som en rostfärgad linje med en ljus yta under. max är höjden som når toppen, så att flera
 * leder i en lista ritas i samma skala. Ytan har sin höjd från början, och kurvan ritas när höjderna är hämtade.
 */
export function Ledkurva({ led, max, className }: { led: string; max: number; className?: string }) {
  const [hojder, setHojder] = useState<{ led: string; h: number[] } | null>(null)
  useEffect(() => {
    let aktuell = true
    hamtaHojder(led).then(
      (fil) => aktuell && setHojder({ led, h: packaUppHojder(fil.hojder) }),
      () => undefined,
    )
    return () => {
      aktuell = false
    }
  }, [led])
  const d = hojder?.led === led && hojder.h.length > 1 ? vag(hojder.h, max) : null
  return (
    <svg viewBox={`0 0 ${BREDD} ${HOJD}`} preserveAspectRatio="none" aria-hidden className={cn('block h-20 w-full', className)}>
      {d && (
        <>
          <path d={`M0 ${HOJD}L${d}L${BREDD} ${HOJD}Z`} className="fill-accent-soft" />
          <path d={`M${d}`} fill="none" className="stroke-accent" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </>
      )}
    </svg>
  )
}
