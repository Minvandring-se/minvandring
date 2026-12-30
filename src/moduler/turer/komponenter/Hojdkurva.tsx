import { useEffect, useState } from 'react'
import { useSyns } from '@/hooks/useSyns'
import { kurva, kurvskala } from '@/moduler/turer/logik/etappvy'
import type { Hojdprofil } from '@/moduler/turer/logik/ledhojd'
import { cn } from '@/lib/utils'

const HOJD = 148
const TOPP = 30
const BOTTEN = HOJD - 22

const moh = (h: number) => `${h.toLocaleString('sv-SE')} m`

/**
 * Höjdkurvan för en dag eller hela turen. Drar man med fingret eller musen visas avstånd och höjd, och onAndel säger
 * hur långt in man är (0 till 1), så att kartan kan visa var det är. Med tangentbordet flyttar pilarna punkten.
 */
export function Hojdkurva({
  profil,
  dagar,
  onAndel,
}: {
  profil: Hojdprofil
  /** Hela turen: dagarnas nummer och längd, för skiljelinjerna och siffrorna under. */
  dagar?: readonly { dag: number; langd: number }[]
  onAndel: (andel: number | null) => void
}) {
  const [ruta, syns] = useSyns<HTMLDivElement>()
  const [bredd, setBredd] = useState(0)
  const [andel, setAndel] = useState<number | null>(null)
  useEffect(() => {
    const el = ruta.current
    if (!el) return
    const matt = new ResizeObserver(() => setBredd(el.clientWidth))
    matt.observe(el)
    return () => matt.disconnect()
  }, [ruta])

  const { hojder, langd, lagst, hogst } = profil
  const visa = (a: number | null) => {
    setAndel(a)
    onAndel(a)
  }
  const peka = (x: number) => {
    const r = ruta.current?.getBoundingClientRect()
    if (r) visa(Math.min(1, Math.max(0, (x - r.left) / r.width)))
  }
  const i = andel === null ? 0 : Math.round(andel * (hojder.length - 1))
  const lasning = andel === null ? null : `${(andel * langd).toLocaleString('sv-SE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km, ${moh(hojder[i])}`
  const linje = bredd > 0 ? kurva(hojder, { bredd, topp: TOPP, botten: BOTTEN }, kurvskala(profil)) : ''
  const andar = (dagar ?? []).map((_, n, alla) => alla.slice(0, n).reduce((s, d) => s + d.langd, 0))

  return (
    <div
      ref={ruta}
      role="slider"
      tabIndex={0}
      aria-label={`Höjdkurva, från ${lagst} till ${hogst} meter över havet`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round((andel ?? 0) * 100)}
      aria-valuetext={lasning ?? `Start, ${moh(hojder[0])}`}
      className="relative mt-3 h-37 cursor-crosshair touch-pan-y rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      onPointerDown={(e) => peka(e.clientX)}
      onPointerMove={(e) => peka(e.clientX)}
      onPointerLeave={() => visa(null)}
      onPointerCancel={() => visa(null)}
      onBlur={() => visa(null)}
      onKeyDown={(e) => {
        const steg = { ArrowRight: 0.02, ArrowLeft: -0.02, Home: -1, End: 1 }[e.key]
        if (steg === undefined) return
        // Pilarna flyttar punkten här, och byter inte dag.
        e.preventDefault()
        e.stopPropagation()
        visa(Math.min(1, Math.max(0, (andel ?? 0) + steg)))
      }}
    >
      {bredd > 0 && (
        <svg aria-hidden className="block size-full overflow-visible">
          <g className={syns ? cn('hojdkurva-fram', dagar && 'hela') : 'hojdkurva-vantar'}>
            <path d={`${linje}L${bredd} ${BOTTEN}L0 ${BOTTEN}Z`} className="fill-primary-soft" />
            {andar.slice(1).map((km) => (
              <path key={km} d={`M${(km / langd) * bredd} ${TOPP}V${BOTTEN}`} className="stroke-background" strokeWidth="2" />
            ))}
            <path d={linje} fill="none" strokeWidth="4" strokeLinejoin="round" className={dagar ? 'stroke-primary' : 'stroke-hjortron'} />
          </g>
          <g className="fill-muted-foreground text-sm">
            {dagar ? (
              dagar.map((d, n) => (
                <text key={d.dag} x={((andar[n] + d.langd / 2) / langd) * bredd} y={HOJD - 4} textAnchor="middle">
                  {d.dag}
                </text>
              ))
            ) : (
              <>
                <text x="0" y={HOJD - 4}>
                  {moh(hojder[0])}
                </text>
                <text x={bredd} y={HOJD - 4} textAnchor="end">
                  {moh(hojder[hojder.length - 1])}
                </text>
              </>
            )}
          </g>
          {andel !== null && <path d={`M${andel * bredd} ${TOPP - 2}V${BOTTEN}`} className="stroke-foreground" strokeWidth="2" />}
        </svg>
      )}
      {lasning && andel !== null && (
        <span
          className={cn('pointer-events-none absolute top-0 rounded-md bg-foreground px-2 py-0.5 text-sm font-semibold whitespace-nowrap text-background tabular-nums')}
          style={{ left: Math.min(Math.max(andel * bredd, 62), bredd - 62), transform: 'translateX(-50%)' }}
        >
          {lasning}
        </span>
      )}
    </div>
  )
}

/** Den lilla kurvan i listan över dagarna. Alla dagar har samma skala, så att de går att jämföra. */
export function Minikurva({ profil, skala, className }: { profil: Hojdprofil; skala: { lagst: number; hogst: number }; className?: string }) {
  const linje = kurva(profil.hojder, { bredd: 300, topp: 2, botten: 36 }, skala)
  return (
    <svg viewBox="0 0 300 36" preserveAspectRatio="none" aria-hidden className={className}>
      <path d={`${linje}L300 36L0 36Z`} className="fill-primary-soft" />
      <path d={linje} fill="none" strokeWidth="2" vectorEffect="non-scaling-stroke" className="stroke-primary" />
    </svg>
  )
}
