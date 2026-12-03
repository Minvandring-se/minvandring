import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Bricka: en kort uppgift i en rund form. Tonen säger vad den betyder (docs/design/riktning.md):
 * gra för fakta (storlek, typ, kost), rost för det man ska lägga märke till (avfärd, det som saknas),
 * hjortron för det positiva (det man har, mest energi), gron för det som är klart (alla har mat). band och reserv är för
 * fakta på dagvyns mörka band (den mörkgröna ytan och reservdagens skiffer). Den lilla är alltid 24 px hög med texten
 * centrerad, så att brickor i samma rad står på samma linje. Stor används bara i turens huvud, på turkortet och för
 * etiketten Reserv.
 */
export type Brickton = 'gra' | 'rost' | 'hjortron' | 'gron' | 'band' | 'reserv' | 'reservEtikett'

const TON: Record<Brickton, string> = {
  gra: 'bg-muted text-muted-foreground font-medium',
  rost: 'bg-accent-soft text-accent-strong font-semibold',
  hjortron: 'bg-hjortron-soft text-hjortron-strong font-medium',
  gron: 'bg-primary-soft text-primary font-semibold',
  band: 'bg-yta-stark-linje text-yta-stark-foreground font-medium',
  reserv: 'bg-reserv-chip text-reserv-foreground font-medium',
  reservEtikett: 'bg-reserv-etikett text-reserv-etikett-foreground font-semibold',
}

export function Bricka({ ton = 'gra', stor = false, className, children }: { ton?: Brickton; stor?: boolean; className?: string; children: ReactNode }) {
  return (
    <span className={cn('inline-flex w-fit items-center gap-1 rounded-full break-words', stor ? 'px-3 py-1 text-sm' : 'min-h-6 px-2.5 py-1 text-xs leading-none', TON[ton], className)}>
      {children}
    </span>
  )
}

/** Antalet i en flik, till exempel Mitt förråd 2 eller Kommande 3: en liten prick i hjortron. */
export function FlikAntal({ antal }: { antal: number }) {
  return <span className="rounded-full bg-hjortron px-1.5 text-xs font-semibold text-yta-stark tabular-nums">{antal}</span>
}
