import { X } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { Hojdkurvor } from '@/components/ui/hojdkurvor'
import { IkonKnapp } from '@/components/ui/ikonKnapp'

/**
 * Kortet som frågar hur turen gick, på Hem (lika högt som Rostruta ovanför) och överst i turens översikt. Ljusblått, så
 * att den rostfärgade rutan är ensam om rosten. knapp öppnar frågorna, och krysset tar bort kortet för den turen.
 */
export function EfterTurenKort({ namn, knapp, onInteNu }: { namn: string; knapp: ReactNode; onInteNu: () => void }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="@container relative isolate overflow-hidden rounded-[1.375rem] bg-primary-soft text-foreground">
      <Hojdkurvor variant="band" sken={false} linje="stroke-primary opacity-20" className="-z-10" />
      <div className="flex h-full flex-col justify-center gap-2.5 px-5.5 py-4 @2xl:flex-row @2xl:items-center @2xl:justify-between @2xl:gap-8 @2xl:py-5 @2xl:pr-18 @2xl:pl-8">
        <div className="min-w-0">
          <h2 id={id} className="pr-8 text-2xl leading-[1.1] tracking-[-0.028em] break-words hyphens-auto @2xl:pr-0 @2xl:text-4xl">
            Hur gick det på {namn}?
          </h2>
          <p className="mt-1.5 max-w-[56ch] @max-2xl:hidden">Sex korta frågor medan du minns. Svaren visas när du planerar nästa tur. Bara du ser dem.</p>
        </div>
        <div className="shrink-0">{knapp}</div>
      </div>
      <IkonKnapp etikett={`Ta bort frågan om ${namn}, jag vill inte svara`} onClick={onInteNu} className="absolute top-2 right-2 text-foreground hover:bg-background/60 @2xl:top-1/2 @2xl:right-4 @2xl:-translate-y-1/2">
        <X className="size-5" aria-hidden />
      </IkonKnapp>
    </section>
  )
}
