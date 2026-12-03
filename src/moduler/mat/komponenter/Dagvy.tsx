import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { Maltidskolumn, type Maltidsatgarder } from '@/moduler/mat/komponenter/Maltidskolumn'
import type { Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { Dagsstatus } from '@/moduler/mat/komponenter/Matrutnat'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { MALTIDER, type Matdag, type Naring } from '@/moduler/mat/logik/mat'
import { RESERVTEXT } from '@/moduler/mat/logik/matsedel'
import { etapprubrik, kmFran, kmText, nattText, useEtapper, useTur } from '@/moduler/turer'
import { arstidFor, arstidsbild } from '@/lib/arstid'
import type { Maltid } from '@/lib/typer'

/** Det som står på knappen för en annan dag: veckodagen när turen har datum, annars dagens namn. */
function dagknapp(dag: Matdag, datum: string | null): string {
  if (!datum) return dag.namn
  const veckodag = datum.split(' ')[0]
  return veckodag.charAt(0).toUpperCase() + veckodag.slice(1)
}

/** Piltangenterna byter dag, men inte när man skriver i ett fält eller när en annan dialog ligger ovanpå. */
function usePiltangenter(fore: (() => void) | null, efter: (() => void) | null) {
  const senaste = useRef({ fore, efter })
  useEffect(() => {
    senaste.current = { fore, efter }
  })
  useEffect(() => {
    function tangent(e: KeyboardEvent) {
      // Alt+pil är bakåt och framåt i webbläsaren, och de andra tangenterna gör annat. De ska vara som de är.
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return
      const mal = e.target as HTMLElement
      if (mal.closest('input, textarea, select, [contenteditable="true"]') || document.querySelectorAll('dialog[open]').length > 1) return
      const gor = e.key === 'ArrowLeft' ? senaste.current.fore : senaste.current.efter
      if (!gor) return
      e.preventDefault()
      gor()
    }
    document.addEventListener('keydown', tangent)
    return () => document.removeEventListener('keydown', tangent)
  }, [])
}

/**
 * Hela dagen i en ruta mitt på skärmen: ett smalt band med årstidsbilden, dagen och etappen på en rad, knappar och
 * piltangenter för föregående och nästa dag, och de fyra måltiderna i var sin kolumn med kompakta rader. En vanlig dag
 * ryms utan att rulla vid 1280 × 800. Öppnas med ?dagen=2, och med ?dagen=2-lunch är lunchen markerad.
 */
export function Dagvy({
  dagar,
  dag,
  maltid,
  data,
  datum,
  perPortion,
  ingredienser,
  atgarder,
  utfalld,
  markerad,
  onUtfall,
  fot,
  meddelande = '',
  aterfokus,
  onByt,
  onStang,
}: {
  dagar: readonly Matdag[]
  dag: Matdag
  /** Måltiden man öppnade dagen från, eller null. */
  maltid: Maltid | null
  data: Matsedelsdata
  datum: (dag: Matdag) => string | null
  perPortion: ReadonlyMap<string, Naring>
  ingredienser: ReadonlyMap<string, readonly string[]>
  atgarder: Maltidsatgarder
  utfalld: string | null
  markerad: string | null
  onUtfall: (nyckel: string | null) => void
  /** Ångra efter Ta bort. */
  fot?: ReactNode
  /** Läses upp av skärmläsare, till exempel att en rätt togs bort. */
  meddelande?: string
  aterfokus: () => HTMLElement | null
  onByt: (dag: Matdag) => void
  onStang: () => void
}) {
  const { tur } = useTur()
  const { lage } = useEtapper(tur.id)
  const i = dagar.findIndex((d) => d.dag === dag.dag)
  const fore = i > 0 ? dagar[i - 1] : null
  const efter = i < dagar.length - 1 ? dagar[i + 1] : null
  usePiltangenter(fore && (() => onByt(fore)), efter && (() => onByt(efter)))
  const etapp = !dag.reserv && lage.lage === 'klar' ? (lage.etapper.find((e) => e.dag === dag.dag) ?? null) : null
  const etappdelar = [etapprubrik(etapp), kmFran(etapp?.km) !== null ? kmText(kmFran(etapp?.km)!) : null, nattText(etapp)].filter((d): d is string => !!d)
  const text = datum(dag)
  const rubrik = text ? `${dag.namn}, ${text}` : dag.namn
  // Knappen finns alltid, också vid turens första och sista dag, så att fokus inte försvinner när man bläddrar dit.
  const pilknapp = (d: Matdag | null, riktning: 'fore' | 'efter') => (
    <Button variant="outline" disabled={!d} onClick={() => d && onByt(d)} className="shrink-0 disabled:opacity-40">
      {riktning === 'fore' && <ChevronLeft className="size-4" aria-hidden />}
      {d ? (
        <>
          <span className="sr-only">{riktning === 'fore' ? 'Föregående dag: ' : 'Nästa dag: '}</span>
          {dagknapp(d, datum(d))}
        </>
      ) : riktning === 'fore' ? (
        'Första dagen'
      ) : (
        'Sista dagen'
      )}
      {riktning === 'efter' && <ChevronRight className="size-4" aria-hidden />}
    </Button>
  )
  return (
    <Panel
      mitten
      stor
      etikett={rubrik}
      aterfokus={aterfokus}
      onStang={onStang}
      fot={fot}
      rubrik={
        <div className="space-y-3">
          <div aria-hidden className="relative h-12 overflow-hidden rounded-ruta">
            <img {...arstidsbild(arstidFor(tur.avresa))} sizes="80rem" alt="" className="absolute inset-0 size-full object-cover" />
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {pilknapp(fore, 'fore')}
            <div className="min-w-0 flex-1 text-center">
              <h2 aria-live="polite" className="text-xl first-letter:uppercase lg:text-2xl">
                {rubrik}
              </h2>
              {etappdelar.length > 0 && (
                <ul className="mt-0.5 flex flex-wrap justify-center text-sm text-muted-foreground">
                  {etappdelar.map((d, n) => (
                    <li key={d} className={n > 0 ? 'border-l border-border pl-2.5 ml-2.5' : undefined}>
                      {d}
                    </li>
                  ))}
                </ul>
              )}
              {dag.reserv && <p className="mt-0.5 text-sm text-muted-foreground">{RESERVTEXT}</p>}
              <div className="mt-1 flex justify-center">
                <Dagsstatus dag={dag} data={data} />
              </div>
            </div>
            {pilknapp(efter, 'efter')}
          </div>
        </div>
      }
    >
      <p role="status" className="sr-only">
        {meddelande}
      </p>
      <div className="grid items-start gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {MALTIDER.map(({ nyckel }) => (
          <Maltidskolumn
            key={nyckel}
            dag={dag}
            maltid={nyckel}
            data={data}
            perPortion={perPortion}
            ingredienser={ingredienser}
            atgarder={atgarder}
            utfalld={utfalld}
            markerad={markerad}
            onUtfall={onUtfall}
            vald={maltid === nyckel}
          />
        ))}
      </div>
    </Panel>
  )
}

/** Raden efter Ta bort: vad som togs bort och Ångra. */
export function Angra({ namn, onAngra, sparar }: { namn: string; onAngra: () => void; sparar: boolean }) {
  return (
    <p className="flex flex-wrap items-center justify-between gap-x-3 text-sm">
      <span className="min-w-0 wrap-anywhere">{namn} togs bort.</span>
      <Button variant="outline" disabled={sparar} onClick={onAngra}>
        {sparar ? 'Lägger tillbaka …' : 'Ångra'}
      </Button>
    </p>
  )
}
