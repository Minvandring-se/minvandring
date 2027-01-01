import { ExternalLink, House, Ship, Tent, TentTree } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { textlankStil } from '@/components/ui/knappStil'
import { cn } from '@/lib/utils'
import { kmText } from '@/moduler/turer/logik/etapper'
import { viktigast, type Etapplista, type Kalla, type Listrad } from '@/moduler/turer/logik/ledetapper'
import type { Ledstalle } from '@/moduler/turer/logik/ledplan'

const IKON = { ande: House, stuga: House, annat: House, talt: Tent, vindskydd: TentTree, fri: Tent } as const
const SORT = { ande: '', stuga: 'Stuga', annat: 'Boende', talt: 'Tältplats', vindskydd: 'Vindskydd', fri: '' } as const
/** Så många etapper syns innan man trycker på Visa alla. */
const FORST = 6

/** Ledens etapper, eller vårt förslag, med stugorna, tältplatserna och vindskydden på vägen. */
export function Ledetapper({ lista, vald, onVald }: { lista: Etapplista; vald: number | null; onVald: ((dag: number) => void) | null }) {
  const [alla, setAlla] = useState(false)
  const { sort, rader, stopp, kalla, finns } = lista
  const visade = alla || rader.length <= FORST + 1 ? rader : rader.slice(0, FORST)
  return (
    <section aria-labelledby="ledens-etapper" className="mt-8 space-y-3">
      {rader.length > 0 && (
        <>
          <div>
            <h3 id="ledens-etapper" className="text-xl">
              {sort === 'ledens' ? 'Ledens etapper' : 'Vårt förslag på dagar'}
            </h3>
            {sort === 'forslag' && <p className="text-muted-foreground">Uträknat efter var det går att sova. Ni kan ändra allt när turen är skapad.</p>}
          </div>
          <ol className="divide-y divide-border">
            {visade.map((r, i) => (
              <li key={r.nr}>
                <Rad rad={r} vald={vald === i + 1} onVald={onVald && (() => onVald(i + 1))} />
              </li>
            ))}
          </ol>
          {visade.length < rader.length && (
            <Button type="button" variant="outline" onClick={() => setAlla(true)}>
              Visa alla {rader.length} {sort === 'ledens' ? 'etapper' : 'dagar'}
            </Button>
          )}
        </>
      )}
      {stopp.length > 0 && (
        <div className={cn('space-y-2', rader.length > 0 && 'pt-4')}>
          <h3 id={rader.length > 0 ? undefined : 'ledens-etapper'} className="text-xl">
            Sova längs leden
          </h3>
          <Stopplista stopp={stopp} max={FORST} />
        </div>
      )}
      {finns && (
        <p id={rader.length === 0 && stopp.length === 0 ? 'ledens-etapper' : undefined} className="text-muted-foreground">
          Leden har {finns.antal ? `${finns.antal} egna etapper` : 'egna etapper'} som vi inte har lagt in än. <Lank kalla={finns}>Se dem hos {finns.namn}</Lank>
        </p>
      )}
      {kalla && (
        <p className="text-sm text-muted-foreground">
          Etapperna kommer från <Lank kalla={kalla}>{kalla.namn}</Lank>
        </p>
      )}
    </section>
  )
}

function Lank({ kalla, children }: { kalla: Kalla; children: React.ReactNode }) {
  return (
    <a href={kalla.adress} target="_blank" rel="noopener noreferrer" className={textlankStil}>
      {children}
      <ExternalLink className="size-4 shrink-0" aria-hidden />
      <span className="sr-only">(öppnas i ny flik)</span>
    </a>
  )
}

function Rad({ rad, vald, onVald }: { rad: Listrad; vald: boolean; onVald: (() => void) | null }) {
  const innehall = (
    <>
      <span className={cn('flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full px-1 text-sm font-semibold transition-colors', vald ? 'bg-primary text-primary-foreground' : 'bg-primary-soft text-primary')} aria-hidden>
        {rad.nr}
      </span>
      <span className="min-w-0 flex-1 space-y-1">
        <span className="flex items-baseline justify-between gap-3">
          <b className="min-w-0 break-words">{rad.namn}</b>
          <span className="shrink-0 font-semibold tabular-nums">{kmText(rad.km)}</span>
        </span>
        <Stopplista stopp={rad.stopp} max={3} />
        {rad.hinder.map((h) => (
          <span key={h} className="flex items-start gap-1.5 text-sm text-muted-foreground">
            <Ship className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span className="min-w-0">{h}</span>
          </span>
        ))}
      </span>
    </>
  )
  const stil = 'flex min-h-14 w-full items-start gap-3 py-3 text-left'
  if (!onVald) return <div className={stil}>{innehall}</div>
  return (
    <button type="button" aria-pressed={vald} onClick={onVald} className={cn(stil, 'rounded-knapp transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring')}>
      {innehall}
    </button>
  )
}

/** Sorten står bara när namnet inte redan säger den. */
function stopptext(s: Ledstalle): string {
  const sort = SORT[s.sort]
  return !sort || new RegExp(`${sort}|stug|camping|vandrarhem|fjällstation|turiststation|pensionat|hotell|wärdshus|koja`, 'i').test(s.namn) ? s.namn : `${sort} ${s.namn}`
}

function Stopplista({ stopp, max }: { stopp: readonly Ledstalle[]; max: number }) {
  if (stopp.length === 0) return null
  const visade = viktigast(stopp, max)
  return (
    <span className="block space-y-1 text-sm text-muted-foreground">
      {visade.map((s) => {
        const Ikon = IKON[s.sort]
        return (
          <span key={s.id} className="flex items-start gap-1.5">
            <Ikon className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span className="min-w-0 break-words">{stopptext(s)}</span>
          </span>
        )
      })}
      {visade.length < stopp.length && <span className="block pl-5.5">och {stopp.length - visade.length} till</span>}
    </span>
  )
}
