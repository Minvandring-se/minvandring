import { ExternalLink } from 'lucide-react'
import type { ReactNode } from 'react'
import { useSidtitel } from '@/hooks/useSidtitel'

const lank = 'inline-flex min-h-11 items-center gap-1 font-medium text-primary underline underline-offset-2 hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

function Extern({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={lank}>
      {children}
      <ExternalLink className="size-3.5 shrink-0" aria-hidden />
      <span className="sr-only">(öppnas i ny flik)</span>
    </a>
  )
}

/**
 * Källor: Livsmedelsverkets livsmedelsdatabas, som licensen CC BY 4.0 kräver att vi anger. Vyerna för livsmedel visar
 * ingen källa, så den står här. Påsarna visar sin källa i vyn.
 */
export function Kallor() {
  useSidtitel('Källor')
  return (
    <article className="mx-auto max-w-2xl space-y-8 py-4 leading-relaxed">
      <header className="space-y-2">
        <h1 className="text-3xl">Källor</h1>
      </header>

      <section className="space-y-2">
        <h2 className="text-xl">Näringsvärden för livsmedel</h2>
        <p>Näringsvärden för livsmedel kommer från Livsmedelsverkets livsmedelsdatabas och används under licensen CC BY 4.0.</p>
        <ul className="space-y-0.5">
          <li>
            <Extern href="https://soknaringsinnehall.livsmedelsverket.se/">Livsmedelsverkets livsmedelsdatabas</Extern>
          </li>
          <li>
            <Extern href="https://creativecommons.org/licenses/by/4.0/deed.sv">Licensen CC BY 4.0</Extern>
          </li>
        </ul>
      </section>
    </article>
  )
}
