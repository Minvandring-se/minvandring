import { SlidersHorizontal, X } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { FlikAntal } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { Hojdkurvor } from '@/components/ui/hojdkurvor'
import { SokFalt } from '@/components/ui/sokfalt'
import { cn } from '@/lib/utils'

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/**
 * Sökrutan, samma i hela appen (Matkatalogen, Utrustningskatalogen och Mitt förråd): en mörkblå ruta med svaga
 * höjdkurvor, en kort rad under (till exempel hur mycket man söker bland) och sökfältet med en
 * förklarande exempeltext. Rubriken är sidans h1, eller h2 när sidan redan har en rubrik.
 */
export function Sokruta({
  rubrik,
  rad,
  sok,
  onSok,
  placeholder,
  etikett = 'Sök',
  rubrikniva = 1,
  className,
}: {
  rubrik: string
  /** Den korta raden under rubriken. Tom medan den räknas, men raden tar plats så att rutan inte hoppar. */
  rad?: string | null
  sok: string
  onSok: (s: string) => void
  placeholder: string
  etikett?: string
  rubrikniva?: 1 | 2
  className?: string
}) {
  const id = useId()
  const Rubrik = rubrikniva === 1 ? 'h1' : 'h2'
  return (
    <section aria-labelledby={id} className={cn('relative overflow-hidden rounded-yta bg-yta-stark text-yta-stark-foreground', className)}>
      <Hojdkurvor variant="sok" />
      <div className="relative flex flex-col gap-4 px-3 pt-6 pb-5 sm:px-6">
        <div className="space-y-1.5">
          <Rubrik id={id} className="px-1 text-[1.875rem] leading-tight text-yta-stark-foreground lg:text-[2.25rem]">
            {rubrik}
          </Rubrik>
          <p className="min-h-6 px-1 text-yta-stark-muted">{rad}</p>
        </div>
        <SokFalt etikett={etikett} doldEtikett varde={sok} onAndra={onSok} placeholder={placeholder} className="max-w-2xl" />
      </div>
    </section>
  )
}

/** Knappen Filter med antalet aktiva filter. Öppnar filterpanelen. Kompakt: bara ikonen i mobil, ordet för skärmläsare. */
export function Filterknapp({ antal, onOppna, kompakt = false, className }: { antal: number; onOppna: () => void; kompakt?: boolean; className?: string }) {
  return (
    <Button variant="outline" aria-haspopup="dialog" onClick={onOppna} className={cn('shrink-0 gap-2 px-3', className)}>
      <SlidersHorizontal className="size-4" aria-hidden />
      <span className={cn(kompakt && 'max-sm:sr-only')}>Filter</span>
      {antal > 0 && (
        <>
          <FlikAntal antal={antal} />
          <span className="sr-only">aktiva</span>
        </>
      )}
    </Button>
  )
}

/**
 * Raden under sökrutan: flikarna för vad man söker i till vänster (om sidan har några) och Filter till höger. Utan
 * onFilter visas ingen Filter-knapp. Kompakt: Filter är bara en ikon i mobil, så att fler flikar får plats.
 */
export function Sokrad({ flikar, antalFilter, onFilter, kompakt = false }: { flikar?: ReactNode; antalFilter: number; onFilter?: () => void; kompakt?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      {/* overflow-hidden: en flikrad som går att svepa stannar till vänster om Filter. */}
      <div className="min-w-0 flex-1 overflow-hidden">{flikar}</div>
      {onFilter && <Filterknapp antal={antalFilter} onOppna={onFilter} kompakt={kompakt} />}
    </div>
  )
}

export interface AktivtFilter {
  nyckel: string
  text: string
  onTaBort: () => void
}

/** De aktiva filtren som små etiketter med kryss, och Rensa allt. Visas inte utan filter. */
export function AktivaFilter({ filter, onRensaAllt }: { filter: readonly AktivtFilter[]; onRensaAllt: () => void }) {
  if (filter.length === 0) return null
  return (
    <div role="group" aria-label="Aktiva filter" className="flex flex-wrap items-center gap-2">
      {filter.map((f) => (
        <button
          key={f.nyckel}
          type="button"
          onClick={f.onTaBort}
          className={cn('inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary-soft py-1 pr-2.5 pl-3.5 text-sm font-medium text-primary hover:bg-muted', fokus)}
        >
          {f.text}
          <X className="size-4" aria-hidden />
          <span className="sr-only">, ta bort filtret</span>
        </button>
      ))}
      <button type="button" onClick={onRensaAllt} className={cn('inline-flex min-h-11 items-center px-2 text-sm font-medium text-primary underline underline-offset-4 transition-colors hover:text-primary-hover', fokus)}>
        Rensa allt
      </button>
    </div>
  )
}

/**
 * Filtren i en panel, i samma skal som de andra panelerna. Visa stänger panelen och kan säga hur många träffar det
 * blir, till exempel "Visa 412 livsmedel". Rensa, en länk bredvid, tar bort alla filter i panelen.
 */
export function Filterpanel({ visa, rubrik = 'Filter', onStang, onRensaAllt, harFilter, children }: { visa: string; /** När panelen har mer än filter. */ rubrik?: string; onStang: () => void; onRensaAllt: () => void; harFilter: boolean; children: ReactNode }) {
  return (
    <Panel
      etikett={rubrik}
      onStang={onStang}
      rubrik={<h2 className="text-2xl text-primary">{rubrik}</h2>}
      fot={
        <div className="flex flex-wrap items-center gap-2">
          <Button className="flex-1 sm:flex-none" onClick={onStang}>
            {/* Antalet ändras medan man väljer, och läses upp lugnt. */}
            <span aria-live="polite">{visa}</span>
          </Button>
          {harFilter && (
            <button type="button" onClick={onRensaAllt} className={cn('inline-flex min-h-11 items-center px-3 text-sm font-medium text-primary underline underline-offset-4 transition-colors hover:text-primary-hover', fokus)}>
              Rensa
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-6">{children}</div>
    </Panel>
  )
}
