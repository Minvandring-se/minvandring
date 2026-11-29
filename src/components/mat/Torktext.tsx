import { ExternalLink } from 'lucide-react'
import { textdelar } from '@/lib/torkasjalv'
import { cn } from '@/lib/utils'

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/** Text med fetstil och länkar. Länkarna går till källorna och öppnas i en ny flik. */
export function Torktext({ text }: { text: string }) {
  return (
    <>
      {textdelar(text).map((d, i) =>
        d.typ === 'fet' ? (
          <strong key={i}>{d.text}</strong>
        ) : d.typ === 'lank' ? (
          <a key={i} href={d.url} target="_blank" rel="noopener noreferrer" className={cn('text-primary underline underline-offset-4', fokus)}>
            {d.text}
            <ExternalLink className="ml-0.5 inline size-3.5 align-[-0.125em]" aria-hidden />
            <span className="sr-only"> (öppnas i ny flik)</span>
          </a>
        ) : (
          <span key={i}>{d.text}</span>
        ),
      )}
    </>
  )
}
