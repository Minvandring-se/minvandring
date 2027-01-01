import { Check } from 'lucide-react'
import type { ComponentProps } from 'react'

/** En kryssruta med rundade hörn med tydlig kant, fylld i primärfärgen med en bock när den är vald. Själva rutan är en vanlig kryssruta för tangentbord och skärmläsare. */
export function Kryssruta(props: Omit<ComponentProps<'input'>, 'type' | 'className'>) {
  return (
    <span className="relative inline-flex size-6 shrink-0">
      <input
        type="checkbox"
        {...props}
        className="peer size-6 cursor-pointer appearance-none rounded-[0.4rem] border-2 border-kontroll bg-card transition-colors checked:border-primary checked:bg-primary hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      />
      <Check className="pointer-events-none absolute inset-0 m-auto size-4 text-primary-foreground opacity-0 peer-checked:opacity-100" strokeWidth={3} aria-hidden />
    </span>
  )
}

/** Tecknet ≈ före en uppskattad vikt. Skärmläsare säger "ungefär". */
export function Ungefar() {
  return (
    <>
      <span aria-hidden>≈ </span>
      <span className="sr-only">ungefär </span>
    </>
  )
}
