import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Ikon } from '@/components/ikoner/Ikon'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Angra } from '@/moduler/mat/komponenter/Dagvy'
import { Initial } from '@/moduler/mat/komponenter/Initial'
import type { Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { turmangd } from '@/moduler/mat/logik/helaTuren'
import { atareFor } from '@/moduler/mat/logik/mat'
import { atartext, kortnamn } from '@/moduler/mat/logik/matsedel'
import type { Ingrediens, Turmatrad } from '@/lib/typer'
import { cn } from '@/lib/utils'

/** Det som togs bort senast, för Ångra. */
interface Borttagen {
  rad: Turmatrad
  atare: string[]
  namn: string
}

/**
 * Hela turen i matsedeln: snacks, fika och basvaror som inte hör till en måltid. Varje sak visar bäraren, namnet, mängden
 * och vilka som äter. Ägare och redigerare lägger till, väljer bärare, ätare och mängd, ändrar och tar bort. Hela turen
 * räknas inte på någon dag och har ingen täckning, så den varnar aldrig för att något saknas.
 */
export function HelaTuren({
  turmat,
  ingredienser,
  data,
  utanRubrik = false,
  onLaggTill,
  onVem,
  onAndra,
  onTaBort,
  onAterstall,
}: {
  turmat: readonly Turmatrad[]
  ingredienser: readonly Ingrediens[]
  data: Matsedelsdata
  /** I mobil står rubriken redan ovanför, som dagens namn. */
  utanRubrik?: boolean
  onLaggTill: () => void
  onVem: (rad: Turmatrad) => void
  onAndra: (rad: Turmatrad) => void
  onTaBort: (rad: Turmatrad) => Promise<boolean>
  onAterstall: (rad: Turmatrad, atare: readonly string[]) => Promise<boolean>
}) {
  const [borttagen, setBorttagen] = useState<Borttagen | null>(null)
  const [aterstaller, setAterstaller] = useState(false)
  const personIds = data.personer.map((p) => p.id)
  const rader = [...turmat].filter((m) => data.uppslag.ratter.has(m.ratt_id)).sort((a, b) => a.sortering - b.sortering)
  const namnFor = (rad: Turmatrad) => kortnamn(data.uppslag.ratter.get(rad.ratt_id)!, data.uppslag.pasar)

  async function taBort(rad: Turmatrad) {
    const atare = data.atare.filter((a) => a.maltid_id === rad.id).map((a) => a.deltagare_id)
    if (!(await onTaBort(rad))) return
    setBorttagen({ rad, atare, namn: namnFor(rad) })
    // Knappen Ta bort försvinner med raden, så fokus går till Ångra.
    requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-angra-turen] button')?.focus())
  }

  async function angra() {
    if (!borttagen) return
    setAterstaller(true)
    const ok = await onAterstall(borttagen.rad, borttagen.atare)
    setAterstaller(false)
    if (ok) setBorttagen(null)
  }

  return (
    <section aria-labelledby={utanRubrik ? undefined : 'hela-turen'} aria-label={utanRubrik ? 'Hela turen' : undefined} className="rounded-ruta border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          {!utanRubrik && <Ikon namn="mellanmal" className="shrink-0 text-primary" />}
          <div className="min-w-0">
            {!utanRubrik && (
              <h2 id="hela-turen" className="text-lg">
                Hela turen
              </h2>
            )}
            <p className="text-sm text-muted-foreground">Snacks, fika och basvaror. Räknas inte på någon dag.</p>
          </div>
        </div>
        {data.kanAndra && (
          <Button variant="outline" onClick={onLaggTill}>
            <Plus className="size-4 text-hjortron-ikon" aria-hidden />
            Lägg till
          </Button>
        )}
      </div>

      {rader.length === 0 ? (
        <p className="border-t border-border px-4 py-3 text-sm text-muted-foreground">
          {data.kanAndra ? 'Inget än. Lägg till det som ska räcka hela turen, till exempel choklad, nötter och kaffe.' : 'Inget än.'}
        </p>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {rader.map((rad) => {
            const namn = namnFor(rad)
            const barare = rad.bars_av ? data.personer.find((p) => p.id === rad.bars_av) : undefined
            const atare = atartext(atareFor(rad.id, data.atare, personIds), personIds, data.korta)
            const mangd = turmangd(rad.ratt_id, rad.delas, { ingredienser })
            const vilka = atare === 'Alla' ? 'alla äter' : atare === 'Ingen' ? 'ingen äter' : `äts av ${atare}`
            const under = [mangd, vilka].filter(Boolean).join(', ')
            const innehall = (
              <>
                {barare ? (
                  <Initial namn={barare.namn} farg={data.farger.get(barare.id)} title={`${barare.namn} bär`} className="size-8 text-sm" />
                ) : (
                  <span aria-hidden className="size-8 shrink-0 rounded-full border border-dashed border-accent" />
                )}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-medium wrap-anywhere">{namn}</span>
                  <span className="text-sm text-muted-foreground first-letter:uppercase">{under}</span>
                  <span className={cn('text-sm', barare ? 'sr-only' : 'text-accent-strong')}>{barare ? `${barare.namn} bär` : 'Ingen bär än'}</span>
                </span>
              </>
            )
            return (
              <li key={rad.id} className="flex items-center gap-2 pr-2">
                {data.kanAndra ? (
                  <button
                    type="button"
                    onClick={() => onVem(rad)}
                    className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                  >
                    {innehall}
                    <span className="sr-only">. Välj vem som bär och äter</span>
                  </button>
                ) : (
                  <div className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-4 py-2">{innehall}</div>
                )}
                {data.kanAndra && (
                  <>
                    <IkonKnapp etikett={`Ändra ${namn}`} onClick={() => onAndra(rad)}>
                      <Pencil className="size-4" aria-hidden />
                    </IkonKnapp>
                    <IkonKnapp etikett={`Ta bort ${namn}`} onClick={() => void taBort(rad)}>
                      <Trash2 className="size-4" aria-hidden />
                    </IkonKnapp>
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {borttagen && (
        <div data-angra-turen role="status" className="border-t border-border p-3">
          <Angra namn={borttagen.namn} onAngra={angra} sparar={aterstaller} />
        </div>
      )}
    </section>
  )
}
