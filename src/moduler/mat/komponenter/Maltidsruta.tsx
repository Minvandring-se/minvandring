import { Plus, TriangleAlert } from 'lucide-react'
import { Ikon } from '@/components/ikoner/Ikon'
import { Initial } from '@/moduler/mat/komponenter/Initial'
import { MALTIDSIKON } from '@/moduler/mat/komponenter/maltidsikon'
import { HUVUDMALTIDER, MALTIDER, maltidsord, maltidsrutaId, type Matdag } from '@/moduler/mat/logik/mat'
import { baraMinMat, korttext, rutinnehall, saknarMat, type Person, type Underlag } from '@/moduler/mat/logik/matsedel'
import type { CSSProperties } from 'react'
import type { Maltid } from '@/lib/typer'
import { uppraknade } from '@/lib/texter'
import { cn } from '@/lib/utils'

/** Det rutorna, dagvyn och panelen behöver veta om matsedeln. */
export interface Matsedelsdata extends Underlag {
  farger: ReadonlyMap<string, string>
  kanAndra: boolean
  /** Den inloggades rad i turen när bara den egna maten visas, annars null. */
  baraMin: string | null
}

/**
 * En måltid i matsedeln, som en enda knapp som öppnar den: högst två rader med rätterna och hur många som äter, bärarnas
 * initialer, och en kort rad om någon saknar mat eller kosten behöver kontrolleras. Tom: streckad, och Lägg till för den
 * som får ändra. Med medMaltid står måltidens ikon och namn till vänster, för dagvyn i mobil.
 */
export function Maltidsruta({
  dag,
  maltid,
  data,
  vald = false,
  medMaltid = false,
  onOppna,
  onLaggTill,
}: {
  dag: Matdag
  maltid: Maltid
  data: Matsedelsdata
  vald?: boolean
  medMaltid?: boolean
  onOppna: () => void
  onLaggTill: () => void
}) {
  const { maltider, atare, uppslag, behov, personer, farger, kanAndra, baraMin } = data
  const ids = personer.map((p) => p.id)
  const alla = maltider.filter((m) => m.dag === dag.dag && m.maltid === maltid && uppslag.ratter.has(m.ratt_id))
  const rader = baraMin ? baraMinMat(alla, atare, ids, baraMin) : alla
  const namnen = MALTIDER.find((m) => m.nyckel === maltid)!.etikett
  const vad = `${maltidsord(maltid)} ${dag.namn.toLowerCase()}`
  const tom = rader.length === 0
  const saknar = saknarMat(maltid, alla, atare, ids).filter((id) => !baraMin || id === baraMin)
  const viktig = HUVUDMALTIDER.includes(maltid) && !dag.reserv
  const ram = cn(
    'flex h-full w-full rounded-ruta border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    medMaltid ? 'min-h-20 items-center gap-3' : 'min-h-28 flex-col gap-1.5',
    vald && 'ring-2 ring-primary',
  )
  const ikon = medMaltid && (
    <span className="flex w-20 shrink-0 flex-col gap-1 text-sm text-muted-foreground">
      <Ikon namn={MALTIDSIKON[maltid]} className="text-primary" />
      {namnen}
    </span>
  )

  if (tom && alla.length === 0) {
    const tomram = cn(ram, 'border-dashed', viktig ? 'border-accent' : 'border-border')
    if (!kanAndra)
      return (
        <div id={maltidsrutaId(dag.dag, maltid)} tabIndex={-1} className={tomram}>
          {ikon}
          <span className="text-sm text-muted-foreground">{medMaltid ? 'Inget planerat' : `Ingen ${maltidsord(maltid)} planerad`}</span>
        </div>
      )
    return (
      <button type="button" id={maltidsrutaId(dag.dag, maltid)} onClick={onLaggTill} aria-label={`Lägg till ${vad}`} className={cn(tomram, 'hover:bg-muted')}>
        {ikon}
        <span className="flex items-center gap-1.5 text-sm">
          <Plus className="size-4 shrink-0 text-hjortron" aria-hidden />
          Lägg till {maltidsord(maltid)}
        </span>
      </button>
    )
  }

  const ruta = rutinnehall(rader, uppslag, atare, ids)
  const kost = korttext(rader, { uppslag, atare, personer, behov: baraMin ? behov.filter((b) => b.deltagare_id === baraMin) : behov })
  const namnFor = (id: string) => personer.find((p: Person) => p.id === id)?.namn ?? 'Inte längre med i turen'
  const saknarText = saknar.length > 0 ? (baraMin ? `Du saknar ${maltidsord(maltid)}` : `${uppraknade(saknar.map(namnFor))} saknar ${maltidsord(maltid)}`) : null
  // Med en grupp står antalet bredvid initialerna, så att namnet får hela bredden. Med två hör det till varsitt namn.
  const visaAntal = personer.length > 1 && !baraMin
  const enGrupp = ruta.rader.length === 1
  const antal = (n: number) => (
    <>
      <span aria-hidden className="shrink-0 text-sm tabular-nums">
        × {n}
      </span>
      <span className="sr-only">till {n}.</span>
    </>
  )
  return (
    <button
      type="button"
      id={maltidsrutaId(dag.dag, maltid)}
      onClick={onOppna}
      aria-pressed={vald}
      className={cn(ram, 'border-border hover:bg-muted', baraMin && !tom ? 'bg-(--ton)' : 'bg-card')}
      style={baraMin && !tom ? ({ '--ton': `color-mix(in srgb, ${farger.get(baraMin)} 14%, var(--color-card))` } as CSSProperties) : undefined}
    >
      <span className="sr-only">
        {namnen} {dag.namn.toLowerCase()}:
      </span>
      {ikon}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 self-stretch text-sm leading-snug">
        {ruta.fler !== null ? (
          <span className="font-medium">{ruta.fler} olika rätter</span>
        ) : (
          ruta.rader.map((r, i) => (
            <span key={r.text} className={cn('flex items-end gap-1', i === 0 ? 'font-medium' : 'text-muted-foreground')}>
              <span className="line-clamp-2 min-w-0 wrap-anywhere">{r.text}</span>
              {visaAntal && !enGrupp && antal(r.antal)}
            </span>
          ))
        )}
        {saknarText && <span className="text-xs font-medium text-accent-strong">{saknarText}</span>}
        {kost && (
          <span className="flex items-center gap-1 text-xs font-medium text-accent-strong">
            <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
            {kost}
          </span>
        )}
      </span>
      {!tom && (
        <span className="flex shrink-0 flex-wrap items-center gap-1">
          {ruta.barare.map((id) => (
            <Initial key={id} namn={namnFor(id)} farg={farger.get(id)} className="size-[26px] text-xs lg:size-6" />
          ))}
          {ruta.utanBarare && (
            <span aria-hidden className="flex size-[26px] items-center justify-center rounded-full border border-dashed border-muted-foreground text-xs text-muted-foreground lg:size-6">
              ?
            </span>
          )}
          {visaAntal && enGrupp && <span className="ml-1 text-muted-foreground">{antal(ruta.rader[0].antal)}</span>}
          <span className="sr-only">
            {ruta.barare.length > 0 && `${uppraknade(ruta.barare.map(namnFor))} bär. `}
            {ruta.utanBarare && 'Någon rätt är utan bärare.'}
          </span>
        </span>
      )}
    </button>
  )
}
