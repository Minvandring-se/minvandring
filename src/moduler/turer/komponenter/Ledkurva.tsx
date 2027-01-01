import { useEffect, useState } from 'react'
import { hamtaHojder } from '@/moduler/turer/hookar/hamtaKartlager'
import { packaUppHojder } from '@/moduler/turer/logik/ledhojd'
import { cn } from '@/lib/utils'

const BREDD = 320
const HOJD = 80
const PUNKTER = 110
/** Skillnaden i höjd som fyller kurvan för en dagstur, i meter, så att en platt tur ser platt ut. */
const MINSTA_SPANN = 120

/** Kurvan som en väg i en ruta på BREDD × HOJD, med medelhöjden i varje del av leden. */
function vag(hojder: readonly number[], min: number, max: number): string {
  const n = Math.min(PUNKTER, hojder.length)
  return Array.from({ length: n }, (_, i) => {
    const del = hojder.slice(Math.floor((i * hojder.length) / n), Math.max(Math.floor(((i + 1) * hojder.length) / n), Math.floor((i * hojder.length) / n) + 1))
    const h = del.reduce((s, v) => s + v, 0) / del.length
    return `${((i / (n - 1)) * BREDD).toFixed(1)} ${(HOJD - 3 - (Math.max(0, h - min) / (max - min)) * (HOJD - 8)).toFixed(1)}`
  }).join('L')
}

/**
 * Höjdkurvan för en hel led, som en rostfärgad linje med en ljus yta under. max är höjden som når toppen, så att flera
 * leder i en lista ritas i samma skala. En dagstur ritas från sin
 * lägsta punkt, annars blir den ett rakt streck bredvid fjällederna. varv: filen har två varv av en runda, och kurvan
 * visar ett. Ytan har sin höjd från början, och kurvan ritas när höjderna är hämtade.
 */
export function Ledkurva({ led, max, dagstur = false, varv = false, className }: { led: string; max: number; dagstur?: boolean; varv?: boolean; className?: string }) {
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
  const h = hojder?.led === led ? (varv ? hojder.h.slice(0, Math.ceil(hojder.h.length / 2)) : hojder.h) : []
  const lagst = dagstur ? Math.min(...h) : 0
  const d = h.length > 1 ? vag(h, lagst, dagstur ? Math.max(lagst + MINSTA_SPANN, ...h) : max) : null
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
