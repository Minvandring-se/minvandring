import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Sektion } from '@/components/ui/sektion'

/** Kortet som frågar hur turen gick, på Hem och överst i turens översikt. knapp öppnar de tre frågorna. */
export function EfterTurenKort({ namn, knapp, onInteNu }: { namn: string; knapp: ReactNode; onInteNu: () => void }) {
  return (
    <Sektion rubrik={`Hur gick det på ${namn}?`} variant="hjortron">
      <p className="max-w-prose">Tre korta frågor medan du minns. Svaren visas när du packar och planerar maten till nästa tur. Bara du ser dem.</p>
      <div className="flex flex-wrap gap-2">
        {knapp}
        <Button variant="ghost" onClick={onInteNu}>
          Inte nu
        </Button>
      </div>
    </Sektion>
  )
}
