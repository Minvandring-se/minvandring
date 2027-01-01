import { ChevronLeft } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useApp } from '@/hooks/useApp'
import { Skelett } from '@/components/app/Laddar'
import { ikonKnappStil } from '@/components/ui/knappStil'
import { TillbakaLank } from '@/moduler/turer/komponenter/Tillbaka'
import { datumIntervall } from '@/moduler/turer/logik/turlista'
import type { Tur } from '@/lib/typer'
import { cn } from '@/lib/utils'

/**
 * Turens namn och datum i mobilens sidhuvud, i stället för logotypen, med pilen tillbaka till Mina turer. Samma på alla
 * turens flikar, så att innehållet börjar direkt under flikarna. Från sm står namnet i turens huvud (TurHuvud och Turrad).
 * Utan tur, medan den hämtas, visas pilen och en platshållare.
 */
export function Turtopp({ tur }: { tur?: Tur }) {
  const { sidhuvud } = useApp()
  if (!sidhuvud) return null
  return createPortal(
    <div className="flex min-h-11 items-center">
      <TillbakaLank aria-label="Tillbaka till Mina turer" className={cn(ikonKnappStil(), '-ml-3 shrink-0')}>
        <ChevronLeft className="size-5" aria-hidden />
      </TillbakaLank>
      {tur ? (
        <div className="min-w-0 flex-1">
          {/* Långa ord avstavas på svenska (lang="sv") i stället för att brytas mitt i. */}
          <h1 className="line-clamp-3 text-xl leading-6 break-words hyphens-auto">{tur.namn}</h1>
          <p className="text-sm leading-[1.125rem] text-muted-foreground">{datumIntervall(tur.avresa, tur.hemkomst)}</p>
        </div>
      ) : (
        <Skelett className="h-6 w-32" />
      )}
    </div>,
    sidhuvud,
  )
}
