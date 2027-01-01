import { Link } from 'react-router'
import type { Landskap } from '@/moduler/turer'
import { cn } from '@/lib/utils'

/** Fotona till landskapen, ur public/hero. */
const FOTO: Record<Landskap, { fil: string; lage: string }> = {
  fjall: { fil: '2-sommarfjall', lage: 'object-[50%_60%]' },
  kust: { fil: '4-kust', lage: 'object-[20%_60%]' },
  skog: { fil: '6-fjallang', lage: 'object-[50%_60%]' },
}

/** Fotot till ett landskap, med en mörk ton nertill så att vit text går att läsa. Fyller ytan det ligger i. */
export function Landskapsfoto({ landskap, sizes, direkt = false }: { landskap: Landskap; sizes: string; /** Hämtas direkt, för fotot överst på en sida. */ direkt?: boolean }) {
  const { fil, lage } = FOTO[landskap]
  return (
    <>
      <img
        src={`/hero/${fil}-1280.webp`}
        srcSet={[640, 1280, 1920].map((b) => `/hero/${fil}-${b}.webp ${b}w`).join(', ')}
        sizes={sizes}
        alt=""
        loading={direkt ? 'eager' : 'lazy'}
        decoding="async"
        className={cn('absolute inset-0 size-full object-cover', lage)}
      />
      <span className="absolute inset-0 bg-linear-to-t from-bildton/85 via-bildton/50 via-40% to-transparent to-75%" />
    </>
  )
}

/** Ett landskap som ett foto att trycka på, till Hitta. */
export function Landskapsbild({ landskap, namn, text, stor = false, className }: { landskap: Landskap; namn: string; text: string; stor?: boolean; className?: string }) {
  return (
    <Link
      to={`/hitta-vandring?landskap=${landskap}`}
      className={cn('group relative block overflow-hidden text-pa-bild focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-pa-bild lg:rounded-[1.125rem]', className)}
    >
      <Landskapsfoto landskap={landskap} sizes={stor ? '(min-width: 1024px) 45rem, 100vw' : '(min-width: 1024px) 30rem, 50vw'} />
      <span className="absolute inset-x-4 bottom-4 sm:inset-x-6 lg:inset-x-5">
        <span className={cn('block font-bold tracking-[-0.035em]', stor ? 'text-[3.75rem] lg:text-[4.75rem]' : 'text-[2.375rem] lg:text-5xl', 'leading-none lg:leading-none')}>{namn}</span>
        <span className="mt-1.5 block leading-tight">{text}</span>
      </span>
    </Link>
  )
}
