import { Star } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { cn } from '@/lib/utils'

/** Stjärnan: fylld i hjortron när saken är en favorit. */
export function Favoritstjarna({ favorit, className }: { favorit: boolean; className?: string }) {
  return <Star className={cn('size-5 shrink-0', favorit ? 'fill-hjortron text-hjortron-ikon' : 'text-current', className)} aria-hidden />
}

/**
 * Knappen som gör en sak till favorit eller tar bort den. Utan text är den en rund ikonknapp (på ett kort, i en rad
 * eller på en bild). Med text är den en knapp med "Favorit" eller "Gör till favorit", i foten eller bland knapparna.
 * aria-pressed säger om saken är favorit, och namnet läses upp så att det går att skilja knapparna åt.
 */
export function FavoritKnapp({
  favorit,
  namn,
  onVaxla,
  disabled,
  medText = false,
  variant = 'outline',
  yta = 'vanlig',
  className,
}: {
  favorit: boolean
  namn: string
  onVaxla: () => void
  disabled?: boolean
  /** En knapp med text i stället för bara stjärnan. */
  medText?: boolean
  /** Bara med text: fylld när favorit är vyns huvudknapp. */
  variant?: 'default' | 'outline'
  /** Bara utan text: ytan knappen står på. */
  yta?: 'vanlig' | 'paBild'
  className?: string
}) {
  if (!medText)
    return (
      <IkonKnapp etikett={`Favorit: ${namn}`} yta={yta} aria-pressed={favorit} disabled={disabled} onClick={onVaxla} className={className}>
        <Favoritstjarna favorit={favorit} />
      </IkonKnapp>
    )
  return (
    <Button variant={variant} aria-pressed={favorit} disabled={disabled} onClick={onVaxla} className={className}>
      <Favoritstjarna favorit={favorit} className="size-4" />
      {favorit ? 'Favorit' : 'Gör till favorit'}
      <span className="sr-only">: {namn}</span>
    </Button>
  )
}
