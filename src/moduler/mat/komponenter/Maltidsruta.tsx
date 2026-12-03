import { Plus, TriangleAlert } from 'lucide-react'
import { Ikon } from '@/components/ikoner/Ikon'
import { Initial } from '@/moduler/mat/komponenter/Initial'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import type { ReactNode } from 'react'
import { MALTIDSIKON } from '@/moduler/mat/komponenter/maltidsikon'
import { HUVUDMALTIDER, MALTIDER, maltidsord, maltidsrutaId, type Matdag } from '@/moduler/mat/logik/mat'
import { baraMinMat, korttext, rutinnehall, saknarMat, tomTur, type Person, type Underlag } from '@/moduler/mat/logik/matsedel'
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

/** Vem som bär ens egen portion, med Bara min mat: "Du bär din portion", "Du och Adde bär" eller att ingen gör det. */
function minBarare(rader: readonly Maltidsrad[], jag: string, namnFor: (id: string) => string): string {
  const barare = [...new Set(rader.map((r) => r.bars_av ?? null))]
  if (barare.length === 1 && barare[0] === jag) return 'Du bär din portion'
  if (barare.every((b) => b === null)) return 'Ingen bär din portion än'
  // Du först, sedan de andra.
  const namn = barare
    .filter((b): b is string => b !== null)
    .sort((a, b) => Number(b === jag) - Number(a === jag))
    .map((b) => (b === jag ? 'du' : namnFor(b)))
  const text = `${uppraknade(namn)} bär`
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/**
 * En måltid i matsedeln, som en knapp som öppnar dagen: en rad per rätt, upp till fyra (vid fem eller fler tre och "och 2
 * till"), med en prick i bärarens färg, namnet, antalet och rättens kostvarning, och en rad om någon saknar mat. Hovring
 * visar hela listan. Tom: streckad, i rost för frukost, lunch och middag. Med Bara min mat visas bara det man själv
 * äter, utan antal, och en måltid där man inte äter något säger "Du äter inte här". Med medMaltid står måltidens ikon
 * och namn till vänster, för dagvyn i mobil.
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
  // En tom frukost, lunch eller middag är rost, utom när turen inte har någon rätt alls än.
  const viktig = HUVUDMALTIDER.includes(maltid) && !dag.reserv && !tomTur(data)
  const namnFor = (id: string) => personer.find((p: Person) => p.id === id)?.namn ?? 'En tidigare deltagare'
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
        {/* En gul cirkel med mörkt plus i nedre högra hörnet, så att plusset syns också på den vita rutan. Tryckytan är 44 px. */}
        <IkonKnapp etikett={`Lägg till i ${vad}`} onClick={onSnabbLagg} className="group/plus absolute right-1 bottom-1">
          <span className="flex size-8 items-center justify-center rounded-full bg-hjortron text-yta-stark transition-transform group-hover/plus:scale-110">
            <Plus className="size-5" strokeWidth={2.5} aria-hidden />
          </span>
        </IkonKnapp>
      </div>
    ) : (
      knapp
    )
  // Plusset sitter i nedre högra hörnet. I rutnätet får rätterna hela bredden och plusset en egen rad i botten.
  const ramMedPlus = cn(ram, 'hover:bg-muted', plus && (medMaltid ? 'pr-12' : 'pb-11'))
  const ikon = medMaltid && (
    <span className="flex w-20 shrink-0 flex-col gap-1 text-sm text-muted-foreground">
      <Ikon namn={MALTIDSIKON[maltid]} className="text-primary" />
      {namnen}
    </span>
  )

  // En tom ruta lägger till direkt, som plusset: Välj rätt och sedan Vem äter och bär, utan att öppna dagen.
  if (alla.length === 0)
    return (
      <button
        type="button"
        id={maltidsrutaId(dag.dag, maltid)}
        onClick={plus ? onSnabbLagg : onOppna}
        aria-pressed={plus ? undefined : vald}
        aria-label={data.kanAndra ? `Lägg till ${vad}` : `${namnen} ${dag.namn.toLowerCase()}, tom`}
        className={cn(ram, !vald && 'border-dashed', !vald && (viktig ? 'border-accent' : 'border-border'))}
      >
        {ikon}
        {data.kanAndra ? (
          <span className="flex items-center gap-1.5 text-sm">
            <Plus className="size-4 shrink-0 text-hjortron-ikon" aria-hidden />
            Lägg till {maltidsord(maltid)}
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">Tom</span>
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
  const minaBehov = baraMin ? behov.filter((b) => b.deltagare_id === baraMin) : behov
  const saknarText = saknar.length > 0 ? `${uppraknade(saknar.map(namnFor))} saknar ${maltidsord(maltid)}` : null
  // Antalet står efter varje rätt. Med Bara min mat är det ens egen portion, så det behövs inte.
  const visaAntal = personer.length > 1 && !baraMin
  const barareText = baraMin && <span className="text-xs wrap-anywhere text-muted-foreground">{minBarare(rader, baraMin, namnFor)}</span>
  return medPlus(
    <button
      type="button"
      id={maltidsrutaId(dag.dag, maltid)}
      onClick={onOppna}
      aria-pressed={vald}
      title={ruta.alla.join('\n')}
      className={cn(ramMedPlus, 'border-border bg-card')}
    >
      <span className="sr-only">
        {namnen} {dag.namn.toLowerCase()}:
      </span>
      {ikon}
      <span className="flex min-w-0 flex-1 flex-col gap-1 self-stretch text-sm leading-snug">
        {/* En rad per rätt: bärarens initial i personfärgen (streckad ring när ingen bär), namnet, antalet och kostvarningen. */}
        <span className="flex flex-col divide-y divide-border">
          {ruta.rader.map((r) => {
            const kost = korttext(r.maltider, { uppslag, atare, personer, behov: minaBehov })
            return (
              <span key={r.rattId} className="flex min-w-0 items-start gap-1.5 py-1.5 first:pt-0 last:pb-0">
                <span aria-hidden className="flex shrink-0 gap-0.5">
                  {r.barare.slice(0, 2).map((id) => (
                    <Initial key={id} namn={namnFor(id)} farg={farger.get(id)} className="size-[18px] text-[10px]" />
                  ))}
                  {(r.barare.length === 0 || r.utanBarare) && (
                    <span className="flex size-[18px] items-center justify-center rounded-full border border-dashed border-muted-foreground text-[10px] text-muted-foreground">?</span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{r.text}</span>
                  {kost && (
                    <span className="flex items-start gap-1 text-xs font-medium text-accent-strong">
                      <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
                      <span className="line-clamp-2 wrap-anywhere">{kost}</span>
                    </span>
                  )}
                </span>
                {visaAntal && (
                  <span aria-hidden className="shrink-0 text-muted-foreground tabular-nums">
                    {r.antal}
                  </span>
                )}
                <span className="sr-only">
                  {visaAntal && `, ${r.portioner} ${r.portioner === 1 ? 'portion' : 'portioner'}`}
                  {r.barare.length > 0 ? `, ${uppraknade(r.barare.map(namnFor))} bär` : ', ingen bär än'}.
                </span>
              </span>
            )
          })}
          {ruta.fler > 0 && <span className="py-1.5 pb-0 pl-3.5 text-muted-foreground">och {ruta.fler} {ruta.fler === 1 ? 'rätt' : 'rätter'} till</span>}
        </span>
        {barareText}
        {saknarText && <span className="text-xs font-medium wrap-anywhere text-accent-strong">{saknarText}</span>}
      </span>
    </button>,
  )
}
