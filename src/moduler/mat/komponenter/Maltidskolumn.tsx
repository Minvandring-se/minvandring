import { Check, Plus } from 'lucide-react'
import { Bricka } from '@/components/ui/bricka'
import { useState, type FormEvent } from 'react'
import { Ikon } from '@/components/ikoner/Ikon'
import { MALTIDSIKON } from '@/moduler/mat/komponenter/maltidsikon'
import type { Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { Rattrad } from '@/moduler/mat/komponenter/Rattrad'
import { Button } from '@/components/ui/button'
import { SokFalt } from '@/components/ui/sokfalt'
import { atareFor, bararval, grupperaMaltid, MALTIDER, maltidsord, type Matdag, type Naring } from '@/moduler/mat/logik/mat'
import { kolumnstatus, kortnamn, utfallningsnyckel } from '@/moduler/mat/logik/matsedel'
import type { Maltid, Maltidsrad } from '@/lib/typer'
import { cn } from '@/lib/utils'

export interface Maltidsatgarder {
  /** Öppnar Lägg till, med det man har skrivit när man har skrivit något. */
  onLaggTill: (dag: Matdag, maltid: Maltid, sok?: string) => void
  onTaBort: (rad: Maltidsrad) => void
  /** Öppnar valet av vem som äter och bär raderna. */
  onVem: (rader: readonly Maltidsrad[]) => void
  /** Öppnar en egen rätt för att lägga till ingredienser eller ändra den. */
  onAndraRatt?: (rader: readonly Maltidsrad[]) => void
}

/**
 * En måltid i dagvyn: rubriken med ikonen och en kort status, rätterna som kompakta rader och Lägg till längst ner. I
 * mobilens blad (utanRubrik) står rubriken i bladet, och en tom måltid visar sökfältet direkt. Med en vald person i
 * personfiltret står rätterna personen äter först och de andra är nedtonade.
 */
export function Maltidskolumn({
  dag,
  maltid,
  data,
  perPortion,
  ingredienser,
  atgarder,
  utfalld,
  markerad = null,
  onUtfall,
  vald = false,
  utanRubrik = false,
}: {
  dag: Matdag
  maltid: Maltid
  data: Matsedelsdata
  perPortion: ReadonlyMap<string, Naring>
  ingredienser: ReadonlyMap<string, readonly string[]>
  atgarder: Maltidsatgarder
  /** Nycklarna för de utfällda rätterna i dagvyn (utfallningsnyckel). */
  utfalld: ReadonlySet<string>
  /** Nyckeln för rätten som statusraden ledde till. */
  markerad?: string | null
  /** Fäller ut eller ihop en rätt. */
  onUtfall: (nyckel: string) => void
  /** Måltiden man öppnade dagen från. Den markeras. */
  vald?: boolean
  utanRubrik?: boolean
}) {
  const { maltider, atare, uppslag, personer, kanAndra, visa } = data
  const ids = personer.map((p) => p.id)
  const alla = maltider.filter((m) => m.dag === dag.dag && m.maltid === maltid && uppslag.ratter.has(m.ratt_id))
  const etikett = MALTIDER.find((m) => m.nyckel === maltid)!.etikett
  // Något att göra (en tom huvudmåltid, någon saknar mat, en rätt som inte passar) står i rost med en rost kant.
  const status = kolumnstatus(dag, maltid, visa, data)
  const problem = status.ton === 'problem'
  const etikett2 = (
    <Bricka ton={status.ton === 'klar' ? 'gron' : problem ? 'rost' : 'gra'}>
      {status.ton === 'klar' && <Check className="size-3.5" aria-hidden />}
      {status.text}
    </Bricka>
  )
  const vad = `${maltidsord(maltid)} ${dag.namn.toLowerCase()}`
  const nyckel = (r: Maltidsrad) =>
    `${bararval(r) ?? ''}|${atareFor(r.id, atare, ids)
      .slice()
      .sort()
      .join(',')}`
  // Den valda personens rätter först. sort är stabil, så ordningen i övrigt står kvar.
  const nedtonad = (r: Maltidsrad) => !!visa && !atareFor(r.id, atare, ids).includes(visa)
  const grupper = grupperaMaltid(alla, nyckel).sort((a, b) => Number(nedtonad(a.rader[0])) - Number(nedtonad(b.rader[0])))
  // Namnen som står på flera rader, till exempel två påsar som båda heter Kyckling tikka masala. De får märket under.
  const namn = (rattId: string) => {
    const r = uppslag.ratter.get(rattId)
    return r ? kortnamn(r, uppslag.pasar).toLowerCase() : ''
  }
  const rattIds = [...new Set(grupper.map((g) => g.rattId))]
  const dubbla = new Set(rattIds.map(namn).filter((n, i, alla) => alla.indexOf(n) !== i))
  return (
    <section
      aria-labelledby={utanRubrik ? undefined : `kolumn-${dag.dag}-${maltid}`}
      aria-current={vald && !utanRubrik ? 'true' : undefined}
      className={cn(
        'flex min-w-0 flex-col gap-2 rounded-ruta',
        !utanRubrik && (dag.reserv ? 'border border-dashed border-reserv-linje bg-reserv-soft p-2.5' : 'border border-border bg-muted/50 p-2.5'),
        !utanRubrik && problem && 'border-t-4 border-t-accent',
        vald && !utanRubrik && 'ring-2 ring-primary',
      )}>
      {!utanRubrik && (
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-1 pt-0.5">
          <h3 id={`kolumn-${dag.dag}-${maltid}`} className="flex items-center gap-2 text-lg lg:text-xl">
            <Ikon namn={MALTIDSIKON[maltid]} className="text-primary" />
            {etikett}
          </h3>
          {etikett2}
        </div>
      )}
      {utanRubrik && alla.length > 0 && (
        <div>{etikett2}</div>
      )}
      {alla.length > 0 && (
        <ul className="space-y-2">
          {grupper.map((g) => {
            const n = utfallningsnyckel(dag.dag, maltid, g.rattId)
            return (
              <Rattrad
                key={g.rader[0].id}
                rader={g.rader}
                nedtonad={nedtonad(g.rader[0])}
                visaMarke={dubbla.has(namn(g.rattId))}
                tvaRader={utanRubrik}
                data={data}
                portion={perPortion.get(g.rattId)}
                ingredienser={ingredienser.get(g.rattId) ?? []}
                vad={vad}
                utfalld={utfalld.has(n)}
                markerad={markerad === n}
                onVaxla={() => onUtfall(n)}
                onVem={atgarder.onVem}
                onAndraRatt={atgarder.onAndraRatt}
                onTaBort={atgarder.onTaBort}
              />
            )
          })}
        </ul>
      )}
      {kanAndra && (
        <div>
          {utanRubrik && alla.length === 0 ? (
            <LaggTillFalt maltid={maltid} onLaggTill={(sok) => atgarder.onLaggTill(dag, maltid, sok)} />
          ) : (
            <Button variant="ghost" className="-ml-1 px-2 text-primary" onClick={() => atgarder.onLaggTill(dag, maltid)}>
              <Plus className="size-4 text-hjortron-ikon" aria-hidden />
              Lägg till
              <span className="sr-only"> {vad}</span>
            </Button>
          )}
        </div>
      )}
      {!kanAndra && alla.length === 0 && utanRubrik && <p className="px-1 text-sm text-muted-foreground">Tom</p>}
    </section>
  )
}

/** Fältet Lägg till i en tom måltid i mobilens blad: det man skriver står i fältet Vad blir det? i Lägg till. */
function LaggTillFalt({ maltid, onLaggTill }: { maltid: Maltid; onLaggTill: (sok: string) => void }) {
  const [sok, setSok] = useState('')
  function skicka(e: FormEvent) {
    e.preventDefault()
    onLaggTill(sok.trim())
  }
  return (
    <form onSubmit={skicka} className="space-y-2">
      <SokFalt etikett="Vad blir det?" varde={sok} onAndra={setSok} placeholder="Sök påse, rätt eller recept" />
      <Button type="submit">
        <Plus className="size-4 text-hjortron-ikon" aria-hidden />
        Fortsätt
        <span className="sr-only"> med {maltidsord(maltid)}</span>
      </Button>
    </form>
  )
}
