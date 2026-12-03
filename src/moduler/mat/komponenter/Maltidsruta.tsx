import { Plus, TriangleAlert } from 'lucide-react'
import { Ikon } from '@/components/ikoner/Ikon'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import type { ReactNode } from 'react'
import { Initial } from '@/moduler/mat/komponenter/Initial'
import { MALTIDSIKON } from '@/moduler/mat/komponenter/maltidsikon'
import { HUVUDMALTIDER, MALTIDER, maltidsord, maltidsrutaId, type Matdag } from '@/moduler/mat/logik/mat'
import { baraMinMat, korttext, rutinnehall, saknarMat, type Person, type Underlag } from '@/moduler/mat/logik/matsedel'
import type { Maltid, Maltidsrad } from '@/lib/typer'
import { uppraknade } from '@/lib/texter'
import { cn } from '@/lib/utils'

/** Det rutorna, dagvyn och panelen behöver veta om matsedeln. */
export interface Matsedelsdata extends Underlag {
  farger: ReadonlyMap<string, string>
  kanAndra: boolean
  /** Den inloggades rad i turen när bara den egna maten visas, annars null. */
  baraMin: string | null
}

/** Vem som bär ens egen portion, med Bara min mat: "Du bär din portion", "Du och Adde bär din portion" eller att ingen gör det. */
function minBarare(rader: readonly Maltidsrad[], jag: string, namnFor: (id: string) => string): string {
  const barare = [...new Set(rader.map((r) => r.bars_av ?? null))]
  if (barare.length === 1 && barare[0] === jag) return 'Du bär din portion'
  if (barare.every((b) => b === null)) return 'Ingen bär din portion än'
  // Du först, sedan de andra.
  const namn = barare
    .filter((b): b is string => b !== null)
    .sort((a, b) => Number(b === jag) - Number(a === jag))
    .map((b) => (b === jag ? 'du' : namnFor(b)))
  const text = `${uppraknade(namn)} bär din portion`
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/**
 * En måltid i matsedeln, som en enda knapp som öppnar den: högst två rader med rätterna, bärarnas initialer med hur
 * många som äter, och en kort rad om någon saknar mat eller om en rätt säkert inte passar någon. Tom: streckad, i rost
 * för frukost, lunch och middag. Med Bara min mat visas bara det man själv äter, och en måltid där man inte äter något
 * säger "Du äter inte här". Med medMaltid står måltidens ikon och namn till vänster, för dagvyn i mobil.
 */
export function Maltidsruta({
  dag,
  maltid,
  data,
  vald = false,
  medMaltid = false,
  onOppna,
  onSnabbLagg,
}: {
  dag: Matdag
  maltid: Maltid
  data: Matsedelsdata
  vald?: boolean
  medMaltid?: boolean
  onOppna: () => void
  /** Plusset i hörnet: lägg till i måltiden direkt, utan att öppna dagen. Bara för den som får ändra, och inte i en tom ruta. */
  onSnabbLagg?: () => void
}) {
  const { maltider, atare, uppslag, behov, personer, farger, baraMin } = data
  const ids = personer.map((p) => p.id)
  const alla = maltider.filter((m) => m.dag === dag.dag && m.maltid === maltid && uppslag.ratter.has(m.ratt_id))
  const rader = baraMin ? baraMinMat(alla, atare, ids, baraMin) : alla
  const namnen = MALTIDER.find((m) => m.nyckel === maltid)!.etikett
  const vad = `${maltidsord(maltid)} ${dag.namn.toLowerCase()}`
  const saknar = baraMin ? [] : saknarMat(maltid, alla, atare, ids)
  const viktig = HUVUDMALTIDER.includes(maltid) && !dag.reserv
  const namnFor = (id: string) => personer.find((p: Person) => p.id === id)?.namn ?? 'Inte längre med i turen'
  const ram = cn(
    'flex h-full w-full rounded-ruta border p-3 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    medMaltid ? 'min-h-20 items-center gap-3' : 'min-h-28 flex-col gap-1.5',
    vald && 'border-transparent bg-primary-soft ring-2 ring-primary',
  )
  const plus = data.kanAndra && onSnabbLagg
  // Rutan och plusset bredvid varandra: plusset är en egen knapp i hörnet uppe till höger, alltid synlig.
  const medPlus = (knapp: ReactNode) =>
    plus ? (
      <div className="relative h-full">
        {knapp}
        {/* En gul cirkel med mörkt plus, så att plusset syns också på den vita rutan. Tryckytan är 44 px. */}
        <IkonKnapp etikett={`Lägg till i ${vad}`} onClick={onSnabbLagg} className="group/plus absolute top-1 right-1">
          <span className="flex size-8 items-center justify-center rounded-full bg-hjortron text-yta-stark transition-transform group-hover/plus:scale-110">
            <Plus className="size-5" strokeWidth={2.5} aria-hidden />
          </span>
        </IkonKnapp>
      </div>
    ) : (
      knapp
    )
  const ramMedPlus = cn(ram, 'hover:bg-muted', plus && 'pr-12')
  const ikon = medMaltid && (
    <span className="flex w-20 shrink-0 flex-col gap-1 text-sm text-muted-foreground">
      <Ikon namn={MALTIDSIKON[maltid]} className="text-primary" />
      {namnen}
    </span>
  )

  if (alla.length === 0)
    return (
      <button
        type="button"
        id={maltidsrutaId(dag.dag, maltid)}
        onClick={onOppna}
        aria-pressed={vald}
        aria-label={data.kanAndra ? `Lägg till ${vad}` : `${namnen} ${dag.namn.toLowerCase()}, inget planerat`}
        className={cn(ram, !vald && 'border-dashed', !vald && (viktig ? 'border-accent' : 'border-border'))}
      >
        {ikon}
        {data.kanAndra ? (
          <span className="flex items-center gap-1.5 text-sm">
            <Plus className="size-4 shrink-0 text-hjortron" aria-hidden />
            Lägg till {maltidsord(maltid)}
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">Inget planerat</span>
        )}
      </button>
    )

  // Med Bara min mat: en måltid där man inte äter något säger bara det.
  if (baraMin !== null && rader.length === 0)
    return medPlus(
      <button type="button" id={maltidsrutaId(dag.dag, maltid)} onClick={onOppna} aria-pressed={vald} className={cn(ramMedPlus, !vald && 'border-border bg-transparent')}>
        <span className="sr-only">
          {namnen} {dag.namn.toLowerCase()}:
        </span>
        {ikon}
        <span className="text-sm text-muted-foreground">Du äter inte här</span>
      </button>,
    )
  const ruta = rutinnehall(rader, uppslag, atare, ids)
  const kost = korttext(rader, { uppslag, atare, personer, behov: baraMin ? behov.filter((b) => b.deltagare_id === baraMin) : behov })
  const saknarText = saknar.length > 0 ? `${uppraknade(saknar.map(namnFor))} saknar ${maltidsord(maltid)}` : null
  // Med en grupp står antalet bredvid initialerna, så att namnet får hela bredden. Med två hör det till varsitt namn.
  const visaAntal = personer.length > 1 && !baraMin
  const enGrupp = ruta.rader.length === 1
  const antal = (n: number) => (
    <>
      <span aria-hidden className="shrink-0 text-sm tabular-nums">
        × {n}
      </span>
      <span className="sr-only">{n} portioner.</span>
    </>
  )
  const barareText = baraMin && <span className="text-xs wrap-anywhere text-muted-foreground">{minBarare(rader, baraMin, namnFor)}</span>
  return medPlus(
    <button
      type="button"
      id={maltidsrutaId(dag.dag, maltid)}
      onClick={onOppna}
      aria-pressed={vald}
      className={cn(ramMedPlus, 'border-border bg-card')}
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
        {medMaltid && barareText}
        {saknarText && <span className="text-xs font-medium wrap-anywhere text-accent-strong">{saknarText}</span>}
        {kost && (
          <span className="flex items-center gap-1 text-xs font-medium text-accent-strong">
            <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
            {kost}
          </span>
        )}
      </span>
      {!medMaltid && barareText}
      {!baraMin && (
        <span className="flex shrink-0 flex-wrap items-center gap-1">
          {ruta.barare.map((id) => (
            <Initial key={id} namn={namnFor(id)} farg={farger.get(id)} className="size-[26px] text-xs lg:size-6" />
          ))}
          {ruta.utanBarare && (
            <span aria-hidden className="flex size-[26px] items-center justify-center rounded-full border border-dashed border-muted-foreground text-xs text-muted-foreground lg:size-6">
              ?
            </span>
          )}
          <span className="sr-only">
            {ruta.barare.length > 0 && `${uppraknade(ruta.barare.map(namnFor))} bär. `}
            {ruta.utanBarare && 'Någon rätt är utan bärare.'}
          </span>
          {visaAntal && enGrupp && <span className="ml-1 text-muted-foreground">{antal(ruta.rader[0].antal)}</span>}
        </span>
      )}
    </button>,
  )
}
