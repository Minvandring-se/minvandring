import { memo, useImperativeHandle, useState, type Ref } from 'react'
import { Minikurva } from '@/moduler/turer/komponenter/Hojdkurva'
import { kurvskala } from '@/moduler/turer/logik/etappvy'
import type { Hojdprofil } from '@/moduler/turer/logik/ledhojd'

export interface Kurva3DRef {
  /** Flyttar strecket, 0 till 1, utan att säga till kartan. null tar bort det. */
  visa: (andel: number | null) => void
}

const Kurvan = memo(({ profil }: { profil: Hojdprofil }) => <Minikurva profil={profil} skala={kurvskala(profil)} className="h-10 w-full sm:h-14" />)
const km = (n: number) => `${n.toLocaleString('sv-SE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}\u00a0km`
const meter = (n: number) => `${n.toLocaleString('sv-SE')}\u00a0m`

/**
 * Höjdkurvan i 3D. Pekar man på den, eller flyttar sig med pilarna, visas samma punkt på kartan, och raden under säger hur
 * långt man har gått, höjden och hur långt det är kvar. Medan kartan åker längs leden följer strecket med, och ett tryck
 * flyttar en dit.
 */
export function Kurva3D({
  ref,
  profil,
  dagar,
  dagord,
  aker,
  onPeka,
}: {
  ref: Ref<Kurva3DRef>
  profil: Hojdprofil
  /** Hela turen: dagarnas nummer och längd. */
  dagar?: readonly { dag: number; langd: number }[]
  /** Dag eller Etapp. */
  dagord: string
  /** Kartan åker längs leden. Då räcker det inte att hålla pekaren över kurvan. */
  aker: boolean
  /** flyg säger att kartan ska flytta sig dit. dag är null när kurvan bara visar en dag. */
  onPeka: (dag: number | null, andel: number | null, flyg: boolean) => void
}) {
  const [andel, setAndel] = useState<number | null>(null)
  /** Punkten man har tryckt på blir kvar när pekaren lämnar kurvan. */
  const [fast, setFast] = useState<number | null>(null)
  useImperativeHandle(
    ref,
    () => ({
      visa(a) {
        setAndel(a)
        setFast(a)
      },
    }),
    [],
  )
  const { hojder, langd, lagst, hogst } = profil

  /** Dagen på en plats i kurvan, och hur långt in på den man är. */
  function paDag(a: number): { dag: number | null; andel: number; langd: number } {
    let kvar = a * langd
    for (const [i, d] of (dagar ?? []).entries()) {
      if (kvar <= d.langd || i === dagar!.length - 1) return { dag: d.dag, andel: Math.min(1, kvar / d.langd), langd: d.langd }
      kvar -= d.langd
    }
    return { dag: null, andel: a, langd }
  }
  function visa(a: number | null, flyg = false) {
    setAndel(a)
    if (flyg) setFast(a)
    const d = a === null ? null : paDag(a)
    onPeka(d?.dag ?? null, d?.andel ?? null, flyg)
  }
  const plats = (e: { clientX: number; currentTarget: HTMLElement }) => {
    const r = e.currentTarget.getBoundingClientRect()
    return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
  }
  const nu = andel === null ? null : paDag(andel)
  const lasning = nu && `${nu.dag === null ? '' : `${dagord} ${nu.dag}, `}${km(nu.andel * nu.langd)} från start, ${meter(hojder[Math.round(andel! * (hojder.length - 1))])} högt, ${km((1 - nu.andel) * nu.langd)} kvar`

  return (
    <div className="mt-2">
      <div
        role="slider"
        tabIndex={0}
        aria-label={`Höjdkurva, från ${lagst} till ${hogst} meter över havet`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round((andel ?? 0) * 100)}
        aria-valuetext={lasning ?? 'Start'}
        className="relative cursor-crosshair touch-pan-y rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        onPointerDown={(e) => visa(plats(e), true)}
        onPointerMove={(e) => {
          if (e.buttons || e.pointerType === 'touch') visa(plats(e), aker)
          else if (!aker) visa(plats(e))
        }}
        onPointerLeave={() => !aker && andel !== fast && visa(fast)}
        onKeyDown={(e) => {
          const steg = { ArrowRight: 0.02, ArrowLeft: -0.02, Home: -1, End: 1 }[e.key]
          if (steg === undefined) return
          e.preventDefault()
          e.stopPropagation()
          visa(Math.min(1, Math.max(0, (andel ?? 0) + steg)), true)
        }}
      >
        <Kurvan profil={profil} />
        {andel !== null && <span aria-hidden className="absolute inset-y-0 -ml-px w-0.5 bg-accent" style={{ left: `${andel * 100}%` }} />}
      </div>
      <p className="mt-1 min-h-5 text-sm text-muted-foreground tabular-nums">{lasning ?? `Från ${meter(lagst)} till ${meter(hogst)} över havet`}</p>
    </div>
  )
}
