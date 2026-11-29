import type { ButtonHTMLAttributes } from 'react'
import { ikonKnappStil } from '@/components/ui/knappStil'
import { cn } from '@/lib/utils'

/**
 * En knapp med bara en ikon, med hovring och fokus på alla ytor. Etiketten läses upp av skärmläsare, eftersom ikonen
 * inte har någon text. Skriv inga egna ikonknappar: använd den här, eller ikonKnappStil på en länk.
 */
export function IkonKnapp({
  etikett,
  yta = 'vanlig',
  className,
  type = 'button',
  ...props
}: { etikett: string; yta?: 'vanlig' | 'paBild' | 'mork' } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'>) {
  return <button type={type} aria-label={etikett} className={cn(ikonKnappStil({ yta }), className)} {...props} />
}
