import { Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { fastRad } from '@/components/app/fastRad'

/** Raden längst ner efter något som går att ångra: vad som hände och Ångra, som går att trycka på tills tiden har gått. */
export function Angrarad({ text, sekunder, onAngra }: { text: string; sekunder: number; onAngra: () => void }) {
  return (
    <div className={fastRad}>
      {/* Bara texten läses upp, inte nedräkningen varje sekund. */}
      <p role="status" className="mr-auto min-w-0 flex-1 text-sm font-medium break-words">
        {text}
      </p>
      <Button variant="outline" className="shrink-0" onClick={onAngra}>
        <Undo2 className="size-4" aria-hidden />
        Ångra <span aria-hidden>({sekunder})</span>
      </Button>
    </div>
  )
}
