import { ChevronDown, ChevronRight, Plus, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Initial } from '@/moduler/mat/komponenter/Initial'
import type { Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { PasNamn } from '@/moduler/mat/komponenter/PasNamn'
import { Bricka } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { SokFalt } from '@/components/ui/sokfalt'
import { atareFor, formateraKcal, grupperaMaltid, HUVUDMALTIDER, kcalPer100g, maltidsord, orimligPortion, type Matdag, type Naring } from '@/moduler/mat/logik/mat'
import { baraMinMat, saknarMat, varningarForRad } from '@/moduler/mat/logik/matsedel'
import { kategoribildKlass, PASBILD, RECEPTBILD } from '@/lib/kategoribilder'
import type { Maltid, Maltidsrad } from '@/lib/typer'
import { uppraknade } from '@/lib/texter'
import { cn } from '@/lib/utils'
import { formateraVikt } from '@/lib/viktformat'

export interface Maltidsatgarder {
  /** Öppnar Välj rätt, med sökordet från fältet Lägg till. */
  onLaggTill: (dag: Matdag, maltid: Maltid, sok?: string) => void
  onTaBort: (rad: Maltidsrad) => void
  /** Öppnar valet av vem som bär och äter raderna. */
  onVem: (rader: readonly Maltidsrad[]) => void
}

/**
 * Den öppnade måltiden: om alla har mat, rätterna med vem som äter och bär, kostvarningarna för dem som äter, och Lägg
 * till. En tom måltid visar fältet Lägg till direkt. Energi, vikt och ingredienser ligger ihopfällda i varje rätt. Läsare
 * ser utan att ändra. Rätten som statusraden ledde till (markerad) rullas fram och markeras.
 */
export function Maltidsinnehall({
  dag,
  maltid,
  data,
  perPortion,
  ingredienser,
  atgarder,
  markerad = null,
  autofokus = true,
}: {
  dag: Matdag
  maltid: Maltid
  data: Matsedelsdata
  perPortion: ReadonlyMap<string, Naring>
  /** Namnen på varorna i varje egen rätt. */
  ingredienser: ReadonlyMap<string, readonly string[]>
  atgarder: Maltidsatgarder
  markerad?: { rattId: string; n: number } | null
  /** Fältet Lägg till i en tom måltid får fokus. Av i hela dagen, där flera måltider kan vara tomma. */
  autofokus?: boolean
}) {
  const { maltider, atare, uppslag, personer, kanAndra, baraMin } = data
  const ids = personer.map((p) => p.id)
  const alla = maltider.filter((m) => m.dag === dag.dag && m.maltid === maltid && uppslag.ratter.has(m.ratt_id))
  const rader = baraMin ? baraMinMat(alla, atare, ids, baraMin) : alla
  const saknar = saknarMat(maltid, alla, atare, ids).map((id) => personer.find((p) => p.id === id)!.namn)
  const nyckel = (r: Maltidsrad) =>
    atareFor(r.id, atare, ids)
      .slice()
      .sort()
      .join(',')
  return (
    <div className="space-y-3">
      {alla.length === 0 ? (
        <p className="text-sm text-muted-foreground">{dag.reserv ? 'Inget planerat.' : HUVUDMALTIDER.includes(maltid) ? 'Inget planerat än.' : 'Inget planerat. Mellanmål är frivilliga.'}</p>
      ) : saknar.length > 0 ? (
        <p className="text-sm font-medium text-accent-strong">
          {uppraknade(saknar)} saknar {maltidsord(maltid)}
        </p>
      ) : (
        !dag.reserv && HUVUDMALTIDER.includes(maltid) && personer.length > 1 && <p className="text-sm font-medium text-primary">Alla {personer.length} har mat</p>
      )}
      {baraMin && rader.length < alla.length && <p className="text-sm text-muted-foreground">Visar bara din mat.</p>}
      {rader.length > 0 && (
        <ul className="space-y-2.5">
          {grupperaMaltid(rader, nyckel).map((g) => (
            <Rattkort
              key={g.rader[0].id}
              rader={g.rader}
              data={data}
              portion={perPortion.get(g.rattId)}
              ingredienser={ingredienser.get(g.rattId) ?? []}
              vad={`${maltidsord(maltid)} ${dag.namn.toLowerCase()}`}
              atgarder={atgarder}
              markerad={markerad?.rattId === g.rattId ? markerad.n : null}
            />
          ))}
        </ul>
      )}
      {kanAndra &&
        (alla.length === 0 ? (
          <LaggTillFalt maltid={maltid} autofokus={autofokus} onLaggTill={(sok) => atgarder.onLaggTill(dag, maltid, sok)} />
        ) : (
          <Button variant="outline" onClick={() => atgarder.onLaggTill(dag, maltid)}>
            <Plus className="size-4 text-hjortron" aria-hidden />
            Lägg till en rätt
          </Button>
        ))}
    </div>
  )
}

/** Fältet Lägg till i en tom måltid: det man skriver blir sökordet i Välj rätt, och utan sökord öppnas listan som den är. */
function LaggTillFalt({ maltid, autofokus, onLaggTill }: { maltid: Maltid; autofokus: boolean; onLaggTill: (sok: string) => void }) {
  const [sok, setSok] = useState('')
  function skicka(e: FormEvent) {
    e.preventDefault()
    onLaggTill(sok.trim())
  }
  return (
    <form onSubmit={skicka} className="space-y-2">
      <SokFalt etikett={`Sök rätt till ${maltidsord(maltid)}`} varde={sok} onAndra={setSok} placeholder="Sök påse, rätt eller recept" autofokus={autofokus} />
      <Button type="submit">
        <Plus className="size-4 text-hjortron-ikon" aria-hidden />
        {sok.trim() ? 'Sök' : 'Välj rätt'}
      </Button>
    </form>
  )
}

/** En rad i rättens kort: etiketten, vem, och Ändra för den som får ändra. Hela raden är knappen. */
function Vemrad({ etikett, varde, initial, onAndra, andraEtikett }: { etikett: string; varde: string; initial?: ReactNode; onAndra?: () => void; andraEtikett: string }) {
  // Utan aria-label, så att det synliga ("Äter", vem och "Ändra") är knappens namn. Resten står för skärmläsare.
  const innehall = (
    <>
      <span className="w-10 shrink-0 text-muted-foreground">{etikett}</span>
      {initial}
      <span className="min-w-0 flex-1 wrap-anywhere">{varde}</span>
    </>
  )
  if (!onAndra) return <p className="flex min-h-9 items-center gap-2 text-sm">{innehall}</p>
  return (
    <button
      type="button"
      onClick={onAndra}
      className="-mx-1.5 flex min-h-11 w-[calc(100%+0.75rem)] items-center gap-2 rounded-knapp px-1.5 text-left text-sm transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {innehall}
      <span className="flex shrink-0 items-center gap-0.5 font-medium text-primary">
        Ändra
        <span className="sr-only"> {andraEtikett}</span>
        <ChevronRight className="size-4" aria-hidden />
      </span>
    </button>
  )
}

/** En rätt i den öppnade måltiden. Ligger den flera gånger med samma bärare och ätare visas den en gång med antalet. */
function Rattkort({
  rader,
  data,
  portion,
  ingredienser,
  vad,
  atgarder,
  markerad,
}: {
  rader: readonly Maltidsrad[]
  data: Matsedelsdata
  portion: Naring | undefined
  ingredienser: readonly string[]
  vad: string
  atgarder: Maltidsatgarder
  /** Räknaren från statusraden när kortet ska rullas fram och markeras, annars null. */
  markerad: number | null
}) {
  const { uppslag, personer, farger, atare, behov, kanAndra } = data
  const ref = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (markerad === null) return
    // Två bildrutor senare, när panelen har fått sin höjd.
    let ram = requestAnimationFrame(() => {
      ram = requestAnimationFrame(() => {
        const kort = ref.current
        // Bara panelens egen yta rullar, inte sidan, så att rutnätet bakom står kvar.
        let yta = kort?.parentElement ?? null
        while (yta && !(/(auto|scroll)/.test(getComputedStyle(yta).overflowY) && yta.scrollHeight > yta.clientHeight)) yta = yta.parentElement
        if (!kort || !yta) return
        const k = kort.getBoundingClientRect()
        const y = yta.getBoundingClientRect()
        // Den del av panelen som syns: panelen kan börja en bit ner på sidan och fortsätta under fönstrets kant.
        const topp = Math.max(y.top, 0)
        const botten = Math.min(y.bottom, window.innerHeight)
        const minska = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        if (k.top < topp || k.bottom > botten) yta.scrollBy({ top: k.top - topp - 12, behavior: minska ? 'auto' : 'smooth' })
      })
    })
    return () => cancelAnimationFrame(ram)
  }, [markerad])
  const ids = personer.map((p) => p.id)
  const [rad] = rader
  const ratt = uppslag.ratter.get(rad.ratt_id)
  if (!ratt) return null
  const pase = ratt.matprodukt_id ? uppslag.pasar.get(ratt.matprodukt_id) : undefined
  const vilka = atareFor(rad.id, atare, ids)
  const aterText = vilka.length === ids.length ? (ids.length > 1 ? `Alla ${ids.length}` : personer[0]?.namn ?? 'Alla') : uppraknade(personer.filter((p) => vilka.includes(p.id)).map((p) => p.namn))
  const barare = rad.bars_av ? (personer.find((p) => p.id === rad.bars_av)?.namn ?? 'Inte längre med i turen') : null
  const varningar = varningarForRad(rad, uppslag, behov, atare, ids)
  const per100 = portion ? kcalPer100g(portion.kcal, portion.gram) : null
  const bild = pase ? PASBILD : RECEPTBILD
  const andra = kanAndra ? () => atgarder.onVem(rader) : undefined
  return (
    <li ref={ref} className={cn('scroll-my-3 space-y-1.5 rounded-ruta bg-muted/60 p-3', markerad !== null && 'ring-2 ring-accent')}>
      <div className="flex items-start gap-2.5">
        {bild && <img src={`/katalog/${bild}-480.webp`} alt="" loading="lazy" className={cn('size-10 shrink-0 rounded-knapp object-cover', kategoribildKlass(bild))} />}
        <p className="min-w-0 flex-1 self-center text-xs text-muted-foreground">
          {pase ? pase.marke : 'Egen rätt'}
          {rader.length > 1 && <Bricka className="ml-2 tabular-nums">{rader.length} st</Bricka>}
        </p>
        {kanAndra && (
          <IkonKnapp etikett={rader.length > 1 ? `Ta bort en av ${rader.length} ${ratt.namn} från ${vad}` : `Ta bort ${ratt.namn} från ${vad}`} onClick={() => atgarder.onTaBort(rader.at(-1)!)} className="-mt-1.5 -mr-1.5">
            <X className="size-4" aria-hidden />
          </IkonKnapp>
        )}
      </div>
      {markerad !== null && <p className="sr-only">Markerad från statusraden.</p>}
      <p className="leading-snug font-medium break-words">{pase ? <PasNamn marke="" namn={pase.namn} /> : ratt.namn}</p>
      {varningar.length > 0 && (
        <ul className="space-y-0.5 text-sm">
          {varningar.map((v) => (
            <li key={v.text} className={v.okand ? 'text-muted-foreground' : 'font-medium text-accent-strong'}>
              {v.text}
            </li>
          ))}
        </ul>
      )}
      {portion && orimligPortion(portion) && <p className="text-sm font-medium text-accent-strong">Ovanligt stor portion. Kontrollera mängderna.</p>}
      <div>
        <Vemrad etikett="Äter" varde={aterText} onAndra={andra} andraEtikett={`vem som äter ${ratt.namn}`} />
        <Vemrad
          etikett="Bär"
          varde={barare ?? 'Ingen än'}
          initial={
            barare ? (
              <Initial namn={barare} farg={farger.get(rad.bars_av!)} className="size-[26px] text-xs lg:size-6" />
            ) : (
              <span aria-hidden className="size-[26px] shrink-0 rounded-full border-2 border-dashed border-muted-foreground/50 lg:size-6" />
            )
          }
          onAndra={andra}
          andraEtikett={`vem som bär ${ratt.namn}`}
        />
      </div>
      <details className="group text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-knapp text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
          <ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
          Detaljer
          <span className="sr-only"> om {ratt.namn}</span>
        </summary>
        <div className="space-y-1 pb-1 text-muted-foreground tabular-nums">
          <p>{portion && portion.kcal > 0 ? `${portion.ofullstandig ? 'minst ' : ''}${formateraKcal(portion.kcal)} per portion` : 'Energi saknas'}</p>
          <p>{portion && portion.gram > 0 ? `${formateraVikt(portion.gram)} per portion` : 'Vikt saknas'}</p>
          {per100 !== null && <p>{per100} kcal per 100 g</p>}
          {ingredienser.length > 0 && <p className="break-words">Ingredienser: {ingredienser.join(', ')}</p>}
        </div>
      </details>
    </li>
  )
}
