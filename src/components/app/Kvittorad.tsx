import { X } from 'lucide-react'
import { fastRad } from '@/components/app/fastRad'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { cn } from '@/lib/utils'

/** Raden längst ner som säger vad som nyss hände, när det inte går att ångra. Står kvar tills man stänger den. */
export function Kvittorad({ text, onStang }: { text: string; onStang: () => void }) {
  return (
    <div className={cn(fastRad, 'flex-nowrap')}>
      <p role="status" className="min-w-0 flex-1 text-sm font-medium break-words">
        {text}
      </p>
      <IkonKnapp etikett="Stäng" onClick={onStang}>
        <X className="size-4" aria-hidden />
      </IkonKnapp>
    </div>
  )
}
