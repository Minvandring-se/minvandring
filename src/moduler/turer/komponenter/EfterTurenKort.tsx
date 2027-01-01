import { useId, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Hojdkurvor } from '@/components/ui/hojdkurvor'

/** Kortet som frågar hur turen gick, på Hem och överst i turens översikt. Lika högt som turkortet på dator. knapp öppnar frågorna. */
export function EfterTurenKort({ namn, knapp, onInteNu }: { namn: string; knapp: ReactNode; onInteNu: () => void }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="@container relative isolate overflow-hidden rounded-[1.375rem] bg-hjortron-soft text-foreground">
      <Hojdkurvor variant="band" sken={false} linje="stroke-accent opacity-30" className="-z-10" />
      <div className="flex flex-col justify-center gap-3.5 px-5 py-6 @2xl:min-h-[18.125rem] @2xl:p-8">
        <h2 id={id} className="max-w-[48rem] text-3xl leading-tight break-words hyphens-auto text-hjortron-strong lg:text-4xl xl:text-5xl xl:leading-[1.05]">
          Hur gick det på {namn}?
        </h2>
        <p className="max-w-[56ch] lg:text-lg">Fem korta frågor medan du minns. Svaren visas när du planerar nästa tur. Bara du ser dem.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {knapp}
          <Button variant="ghost" onClick={onInteNu}>
            Inte nu
          </Button>
        </div>
      </div>
    </section>
  )
}
