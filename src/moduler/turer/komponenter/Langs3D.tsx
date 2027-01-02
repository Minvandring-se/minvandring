import { useState } from 'react'
import { Ikon } from '@/components/ikoner/Ikon'
import { cn } from '@/lib/utils'
import type { passerarPaDagen, Passersort } from '@/moduler/turer/logik/kart3d'

/** Det dagen går förbi. Ett tryck på till exempel "3 broar" listar dem i den ordning man går, och ett till visar en på kartan. */
export function Langs3D({ langs, onVisa }: { langs: ReturnType<typeof passerarPaDagen>; onVisa: (andel: number) => void }) {
  const [oppen, setOppen] = useState<Passersort | null>(null)
  const [vald, setVald] = useState<number | null>(null)
  if (langs.length === 0) return null
  const visad = langs.find((l) => l.sort === oppen)
  return (
    <div className="mt-1">
      <ul aria-label="Det kartan visar längs dagen" className="-mx-1.5 flex flex-wrap text-sm text-muted-foreground">
        {langs.map(({ sort, ikon, text }) => (
          <li key={sort}>
            <button
              type="button"
              aria-expanded={oppen === sort}
              onClick={() => {
                setOppen(oppen === sort ? null : sort)
                setVald(null)
              }}
              className={cn('flex min-h-11 items-center gap-1.5 rounded-knapp px-1.5 underline decoration-border underline-offset-4 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring', oppen === sort && 'bg-primary-soft text-primary no-underline')}
            >
              <Ikon namn={ikon} storlek={18} className="text-primary" />
              {text}
            </button>
          </li>
        ))}
      </ul>
      {visad && (
        <>
          <ol className="mt-1">
            {visad.passager.map((p, i) => (
              <li key={p.km} className="border-t border-border">
                <button
                  type="button"
                  aria-pressed={vald === i}
                  onClick={() => {
                    setVald(i)
                    onVisa(p.andel)
                  }}
                  className={cn('flex min-h-11 w-full items-baseline justify-between gap-3 px-1 py-2.5 text-left transition-colors hover:bg-primary-soft/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring', vald === i && 'bg-primary-soft')}
                >
                  <span className="font-semibold">{visad.namn}</span>
                  <span className="text-sm text-muted-foreground">{p.km.toLocaleString('sv-SE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km från start</span>
                </button>
              </li>
            ))}
          </ol>
          <p className="border-t border-border pt-2 text-sm text-pretty text-muted-foreground">Platserna kommer från OpenStreetMap. Vi vet inte hur det ser ut där just nu.</p>
        </>
      )}
    </div>
  )
}
