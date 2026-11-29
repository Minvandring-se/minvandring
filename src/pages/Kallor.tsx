import { ExternalLink } from 'lucide-react'
import type { ReactNode } from 'react'
import receptCsv from '../../supabase/katalog/recept/recept.csv?raw'
import { useSidtitel } from '@/hooks/useSidtitel'
import { receptkallor, sajter, torkkallor, type Kallsajt } from '@/lib/kallor'

const lank = 'inline-flex min-h-11 items-center gap-1 font-medium text-primary underline underline-offset-2 hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

function Avsnitt({ rubrik, children }: { rubrik: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-xl">{rubrik}</h2>
      {children}
    </section>
  )
}

function Extern({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={lank}>
      {children}
      <ExternalLink className="size-3.5 shrink-0" aria-hidden />
      <span className="sr-only">(öppnas i ny flik)</span>
    </a>
  )
}

function Sajtlista({ sajter }: { sajter: readonly Kallsajt[] }) {
  return (
    <ul className="space-y-0.5">
      {sajter.map((s) => (
        <li key={s.webbplats}>
          <Extern href={s.url}>{s.namn}</Extern>
        </li>
      ))}
    </ul>
  )
}

/**
 * Källor: det matdelen bygger på. Vyerna i matdelen visar inga källor eller länkar bort, så de samlas här:
 * Livsmedelsverkets livsmedelsdatabas, som licensen kräver att vi anger, och sajterna som gett inspiration till
 * MinVandrings recept och Torka själv. Listorna hämtas ur datan, så de följer med när recept läggs till.
 */
export function Kallor() {
  useSidtitel('Källor')
  const recept = sajter(receptkallor(receptCsv))
  const torka = sajter(torkkallor())
  return (
    <article className="mx-auto max-w-2xl space-y-8 py-4 leading-relaxed">
      <header className="space-y-2">
        <h1 className="text-3xl">Källor</h1>
        <p className="text-muted-foreground">Det här bygger matdelen i MinVandring på.</p>
      </header>

      <Avsnitt rubrik="Näringsvärden för livsmedel">
        <p>
          Näringsvärden för livsmedel kommer från Livsmedelsverkets livsmedelsdatabas och används under licensen CC BY 4.0.
        </p>
        <ul className="space-y-0.5">
          <li>
            <Extern href="https://soknaringsinnehall.livsmedelsverket.se/">Livsmedelsverkets livsmedelsdatabas</Extern>
          </li>
          <li>
            <Extern href="https://creativecommons.org/licenses/by/4.0/deed.sv">Licensen CC BY 4.0</Extern>
          </li>
        </ul>
      </Avsnitt>

      <Avsnitt rubrik="MinVandrings recept">
        <p>Recepten är inspirerade av de här sajterna.</p>
        <Sajtlista sajter={recept} />
      </Avsnitt>

      <Avsnitt rubrik="Torka själv">
        <p>Recepten, råvarorna och råden i Torka själv bygger på de här sajterna.</p>
        <Sajtlista sajter={torka} />
      </Avsnitt>
    </article>
  )
}
