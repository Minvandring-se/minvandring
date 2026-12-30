import type { InputHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

/**
 * En rund avbockningsruta, samma överallt där något bockas av (inköpslistan). Den riktiga kryssrutan ligger kvar, så
 * tangentbord och skärmläsare fungerar som vanligt, men ser ut som en cirkel med en bock i primärfärgen, som ritas när man bockar av. Lägg den i en
 * label med texten, så att hela raden är tryckytan (minst 44 px hög).
 */
export function Avbockning({ className, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <span className={cn('relative inline-flex size-6 shrink-0', className)}>
      <input
        type="checkbox"
        className="peer size-6 cursor-pointer appearance-none rounded-full border-2 border-muted-foreground bg-card transition duration-200 active:scale-90 motion-reduce:transition-none checked:border-primary checked:bg-primary hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-50"
        {...props}
      />
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className="pointer-events-none absolute inset-0 m-auto size-4 text-primary-foreground opacity-0 transition-[stroke-dashoffset] duration-300 ease-out [stroke-dasharray:1] [stroke-dashoffset:1] peer-checked:opacity-100 peer-checked:[stroke-dashoffset:0] motion-reduce:transition-none"
      >
        <path pathLength={1} d="M4 12l5 5L20 6" />
      </svg>
    </span>
  )
}
