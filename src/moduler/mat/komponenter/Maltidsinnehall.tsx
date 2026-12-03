import { ChevronDown, Plus, X } from 'lucide-react'
import { Initial } from '@/moduler/mat/komponenter/Initial'
import type { Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { PasNamn } from '@/moduler/mat/komponenter/PasNamn'
import { Bricka } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { formateraKcal, grupperaMaltid, HUVUDMALTIDER, kcalPer100g, maltidsord, orimligPortion, type Matdag, type Naring } from '@/moduler/mat/logik/mat'
import { baraMinMat, saknarMat, varningarForRad } from '@/moduler/mat/logik/matsedel'
import { atareFor } from '@/moduler/mat/logik/mat'
import { kategoribildKlass, PASBILD, RECEPTBILD } from '@/lib/kategoribilder'
import type { Maltid, Maltidsrad } from '@/lib/typer'
import { uppraknade } from '@/lib/texter'
import { cn } from '@/lib/utils'
import { formateraVikt } from '@/lib/viktformat'

export interface Maltidsatgarder {
  onLaggTill: (dag: Matdag, maltid: Maltid) => void
  onTaBort: (rad: Maltidsrad) => void
  /** Öppnar valet av vem som bär och äter raderna. */
  onVem: (rader: readonly Maltidsrad[]) => void
}

/**
 * Den öppnade måltiden: om alla har mat, rätterna med vem som äter och bär, kostvarningarna för dem som äter, och Lägg
 * till. Energi, vikt och ingredienser ligger ihopfällda i varje rätt. Läsare ser utan att ändra.
 */
export function Maltidsinnehall({
  dag,
  maltid,
  data,
  perPortion,
  ingredienser,
  atgarder,
}: {
  dag: Matdag
  maltid: Maltid
  data: Matsedelsdata
  perPortion: ReadonlyMap<string, Naring>
  /** Namnen på varorna i varje egen rätt. */
  ingredienser: ReadonlyMap<string, readonly string[]>
  atgarder: Maltidsatgarder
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
      {baraMin && rader.length < alla.length && <p className="text-sm text-muted-foreground">Bara din mat visas.</p>}
      {rader.length > 0 && (
        <ul className="space-y-2.5">
          {grupperaMaltid(rader, nyckel).map((g) => (
            <Rattkort key={g.rader[0].id} rader={g.rader} data={data} portion={perPortion.get(g.rattId)} ingredienser={ingredienser.get(g.rattId) ?? []} vad={`${maltidsord(maltid)} ${dag.namn.toLowerCase()}`} atgarder={atgarder} />
          ))}
        </ul>
      )}
      {kanAndra && (
        <Button variant="outline" onClick={() => atgarder.onLaggTill(dag, maltid)}>
          <Plus className="size-4 text-hjortron" aria-hidden />
          {alla.length === 0 ? `Lägg till ${maltidsord(maltid)}` : 'Lägg till en rätt'}
        </Button>
      )}
    </div>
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
}: {
  rader: readonly Maltidsrad[]
  data: Matsedelsdata
  portion: Naring | undefined
  ingredienser: readonly string[]
  vad: string
  atgarder: Maltidsatgarder
}) {
  const { uppslag, personer, farger, atare, behov, kanAndra } = data
  const ids = personer.map((p) => p.id)
  const [rad] = rader
  const ratt = uppslag.ratter.get(rad.ratt_id)
  if (!ratt) return null
  const pase = ratt.matprodukt_id ? uppslag.pasar.get(ratt.matprodukt_id) : undefined
  const vilka = atareFor(rad.id, atare, ids)
  const aterText = vilka.length === ids.length ? (ids.length > 1 ? `Äts av alla ${ids.length}` : null) : `Äts av ${uppraknade(personer.filter((p) => vilka.includes(p.id)).map((p) => p.namn))}`
  const barare = rad.bars_av ? (personer.find((p) => p.id === rad.bars_av)?.namn ?? 'Inte längre med i turen') : null
  const varningar = varningarForRad(rad, uppslag, behov, atare, ids)
  const per100 = portion ? kcalPer100g(portion.kcal, portion.gram) : null
  const bild = pase ? PASBILD : RECEPTBILD
  const barText = barare ? `${barare} bär` : 'Ingen bär än'
  return (
    <li className="space-y-2 rounded-ruta bg-muted/60 p-3">
      <div className="flex items-start gap-3">
        {bild && <img src={`/katalog/${bild}-480.webp`} alt="" loading="lazy" className={cn('size-14 shrink-0 rounded-knapp object-cover', kategoribildKlass(bild))} />}
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="flex flex-wrap items-baseline gap-x-2 leading-snug font-medium">
            {pase ? <PasNamn marke={pase.marke} namn={pase.namn} /> : <span className="min-w-0 break-words">{ratt.namn}</span>}
            {rader.length > 1 && <Bricka className="tabular-nums">{rader.length} st</Bricka>}
          </p>
          {aterText && <p className="text-sm text-muted-foreground">{aterText}</p>}
        </div>
        {kanAndra && (
          <IkonKnapp etikett={rader.length > 1 ? `Ta bort en av ${rader.length} ${ratt.namn} från ${vad}` : `Ta bort ${ratt.namn} från ${vad}`} onClick={() => atgarder.onTaBort(rader.at(-1)!)} className="-mt-1 -mr-1">
            <X className="size-4" aria-hidden />
          </IkonKnapp>
        )}
      </div>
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-2 text-sm">
          {barare ? <Initial namn={barare} farg={farger.get(rad.bars_av!)} className="size-[26px] text-xs lg:size-6" /> : <span aria-hidden className="size-[26px] shrink-0 rounded-full border-2 border-dashed border-muted-foreground/50 lg:size-6" />}
          <span className="min-w-0 wrap-anywhere">{barText}</span>
        </p>
        {kanAndra && (
          <Button variant="ghost" className="px-3 text-primary" onClick={() => atgarder.onVem(rader)} aria-label={`Ändra vem som bär och äter ${ratt.namn}`}>
            Ändra
          </Button>
        )}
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
