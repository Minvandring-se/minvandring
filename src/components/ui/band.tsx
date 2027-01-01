import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Luften i sidled. Samma som på sidorna utan band, så att kanterna stämmer överens. */
export const BANDLUFT = 'px-4 sm:px-6 lg:px-10 2xl:px-14 3xl:px-16'

/**
 * En del av en sida som går från kant till kant. Delarna skiljs åt med varannan bakgrund (tonad) och en tunn linje, i
 * stället för med ramar och kort. Sidan runt om har data-hel-bredd på sitt yttersta element, så att ramen (AppSkal)
 * släpper sin egen luft: `<div data-hel-bredd><Band>…</Band><Band tonad>…</Band></div>`.
 */
export function Band({ tonad = false, rubrikId, className, children }: { tonad?: boolean; /** Id på delens rubrik. */ rubrikId?: string; className?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={rubrikId} className={cn('overflow-hidden py-11 lg:py-18', BANDLUFT, tonad && 'border-y border-border bg-band', className)}>
      <div className="mx-auto w-full max-w-[75rem]">{children}</div>
    </section>
  )
}

/** Rubriken på ett band, 35 px i mobil och 44 på dator, med en kort dämpad text under. */
export function Bandrubrik({ id, children, text }: { id: string; children: ReactNode; text?: ReactNode }) {
  return (
    <div className="space-y-2.5">
      <h2 id={id} className="max-w-[16ch] text-[2.1875rem] leading-[1.03] tracking-[-0.03em] text-balance lg:text-[2.75rem]">
        {children}
      </h2>
      {text && <p className="max-w-[46ch] text-muted-foreground">{text}</p>}
    </div>
  )
}
