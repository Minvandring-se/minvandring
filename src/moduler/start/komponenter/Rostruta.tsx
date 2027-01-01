import { ArrowRight, Plus } from 'lucide-react'
import { Link, type LinkProps } from 'react-router'
import { Hojdkurvor } from '@/components/ui/hojdkurvor'
import { cn } from '@/lib/utils'

/**
 * Den rostfärgade rutan med höjdkurvor: sidans viktigaste steg, högst en per sida. Hela rutan är en länk. Pilen öppnar
 * något som finns, och pluset skapar något nytt.
 */
export function Rostruta({ rad, stort, ikon, to, state }: { rad: string; stort: string; ikon: 'pil' | 'plus' } & Pick<LinkProps, 'to' | 'state'>) {
  const Tecken = ikon === 'pil' ? ArrowRight : Plus
  // Ett kort namn får störst text. Ett långt namn eller en mening blir mindre, så att det får plats.
  const storlek = stort.length <= 9 ? 'text-[3.5rem] lg:text-[4.75rem]' : stort.length <= 22 ? 'text-[2.625rem] lg:text-[3.75rem]' : 'text-[2.125rem] lg:text-[3.75rem]'
  return (
    <Link
      to={to}
      state={state}
      className="group relative isolate flex items-center justify-between gap-4 overflow-hidden rounded-[1.375rem] bg-accent px-5.5 pt-5 pb-5.5 text-background focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ring lg:px-8 lg:pt-6.5 lg:pb-7"
    >
      <Hojdkurvor variant="band" sken={false} linje="stroke-background opacity-[0.24]" className="-z-10" />
      <span className="min-w-0">
        <span className="block text-lg font-medium lg:text-xl">{rad}</span>
        <span className={cn('mt-1 block font-bold tracking-[-0.045em] break-words hyphens-auto', storlek, 'leading-[1.02] lg:leading-[1.02]')}>{stort}</span>
      </span>
      <span aria-hidden className="flex size-15 shrink-0 items-center justify-center rounded-full bg-background text-accent lg:size-18">
        <Tecken className={cn('size-7 lg:size-8', ikon === 'pil' && 'transition-transform group-hover:translate-x-1 motion-reduce:transition-none')} strokeWidth={ikon === 'plus' ? 2.6 : 2} />
      </span>
    </Link>
  )
}
