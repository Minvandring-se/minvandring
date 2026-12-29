import { ChevronDown, ChevronRight, Pencil, Plus, Trash2, TriangleAlert, Users } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { Atare, Barare } from '@/moduler/mat/komponenter/AtareOchBarare'
import { Rattnamn } from '@/moduler/mat/komponenter/Rattnamn'
import { Initial } from '@/moduler/mat/komponenter/Initial'
import type { Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { knappStil } from '@/components/ui/knappStil'
import { LAS_FORPACKNINGEN } from '@/moduler/mat/logik/kost'
import { ALLA_DELAR, atareFor, formateraKcal, kcalPer100g, orimligPortion, type Naring } from '@/moduler/mat/logik/mat'
import { atarvisning, atesAv, kortnamn, radkost, varningarForRad } from '@/moduler/mat/logik/matsedel'
import type { Maltidsrad } from '@/lib/typer'
import { uppraknade } from '@/lib/texter'
import { cn } from '@/lib/utils'
import { formateraVikt } from '@/lib/viktformat'

/** En rad i en utfälld rätt: etiketten, vem, och Ändra för den som får ändra. Hela raden är knappen. */
function Vemrad({ etikett, varde, initial, onAndra, andraEtikett }: { etikett: string; varde: string; initial?: ReactNode; onAndra?: () => void; andraEtikett: string }) {
  // Utan aria-label, så att det synliga ("Äter", vem och "Ändra") är knappens namn. Resten står för skärmläsare.
  const innehall = (
    <>
      <span className="w-9 shrink-0 text-muted-foreground">{etikett}</span>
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

/**
 * En rätt i dagvyn och i mobilens blad, som en kompakt rad: vilka som äter till vänster, namnet och en kort kostrad, och
 * bäraren med en ryggsäck till höger. Nedtonad när personen i personfiltret inte äter den. Ett tryck fäller ut den på plats med Äter, Bär, varningarna, Detaljer och Ta bort. Bara en rätt är utfälld
 * åt gången, och det styrs av den som ritar raderna. Ligger samma rätt flera gånger med samma ätare och bärare visas
 * den en gång med antalet.
 */
export function Rattrad({
  rader,
  nedtonad = false,
  visaMarke = false,
  tvaRader = false,
  data,
  portion,
  ingredienser,
  vad,
  utfalld,
  markerad = false,
  onVaxla,
  onVem,
  onTaBort,
  onAndraRatt,
}: {
  rader: readonly Maltidsrad[]
  /** Personen som är vald i personfiltret äter inte rätten. */
  nedtonad?: boolean
  /** En annan rad i måltiden har samma namn, så påsens märke står under namnet. */
  visaMarke?: boolean
  /** Namnet överst i hela bredden och ätarna och bäraren under, för mobilens blad. */
  tvaRader?: boolean
  data: Matsedelsdata
  portion: Naring | undefined
  ingredienser: readonly string[]
  /** Till exempel "lunch dag 2", för skärmläsare. */
  vad: string
  utfalld: boolean
  /** Statusraden ledde hit. Raden markeras och rullas fram. */
  markerad?: boolean
  onVaxla: () => void
  onVem: (rader: readonly Maltidsrad[]) => void
  /** Öppnar en egen rätt för att lägga till ingredienser eller ändra den. */
  onAndraRatt?: (rader: readonly Maltidsrad[]) => void
  onTaBort: (rad: Maltidsrad) => void
}) {
  const { uppslag, personer, farger, visa, atare, behov, kanAndra } = data
  const ref = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (!markerad) return
    // Två bildrutor senare, när dagvyn har fått sin höjd. Bara dagvyns egen yta rullar, inte sidan.
    let ram = requestAnimationFrame(() => {
      ram = requestAnimationFrame(() => ref.current?.scrollIntoView({ block: 'nearest' }))
    })
    return () => cancelAnimationFrame(ram)
  }, [markerad])
  const ids = personer.map((p) => p.id)
  const [rad] = rader
  const ratt = uppslag.ratter.get(rad.ratt_id)
  if (!ratt) return null
  const pase = ratt.matprodukt_id ? uppslag.pasar.get(ratt.matprodukt_id) : undefined
  const vilka = atareFor(rad.id, atare, ids)
  const antal = vilka.length * rader.length
  const visning = atarvisning(vilka, ids, rader.length)
  const namnFor = (id: string) => personer.find((p) => p.id === id)?.namn ?? 'En tidigare deltagare'
  const aterText = vilka.length === ids.length ? (ids.length > 1 ? `Alla ${ids.length}` : (personer[0]?.namn ?? 'Alla')) : uppraknade(personer.filter((p) => vilka.includes(p.id)).map((p) => p.namn))
  const barare = rad.alla_delar ? 'Alla delar' : rad.bars_av ? (personer.find((p) => p.id === rad.bars_av)?.namn ?? 'En tidigare deltagare') : null
  // Med en vald person i personfiltret gäller kostvarningarna bara personen.
  const sinaBehov = visa ? behov.filter((b) => b.deltagare_id === visa) : behov
  const kost = radkost(rader, { ...data, behov: sinaBehov })
  const varningar = utfalld ? varningarForRad(rad, uppslag, sinaBehov, atare, ids) : []
  const per100 = portion ? kcalPer100g(portion.kcal, portion.gram) : null
  const initial = rad.alla_delar ? (
    <span aria-hidden title="Var och en bär sin del" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
      <Users className="size-4" />
    </span>
  ) : barare ? (
    <Initial namn={barare} farg={farger.get(rad.bars_av!)} title={`${barare} bär`} className="size-7 text-xs" />
  ) : (
    <span aria-hidden title="Ingen bär än" className="flex size-7 shrink-0 items-center justify-center rounded-full border border-dashed border-muted-foreground text-xs text-muted-foreground">
      ?
    </span>
  )
  // Delarna i raden. Med tvaRader (mobilens blad) står namnet i hela bredden överst och ätarna och bäraren under.
  const atarna = personer.length > 1 && (
    <span className={cn('flex min-h-6 shrink-0 items-center', !tvaRader && 'self-start', nedtonad && 'grayscale')}>
      <Atare visning={visning} namnFor={namnFor} farger={farger} storlek="stor" />
    </span>
  )
  const namnet = (
    <span className={cn('min-w-0 flex-1', nedtonad && 'text-muted-foreground')}>
      {utfalld ? (
        <span className="font-medium break-words">{kortnamn(ratt, uppslag.pasar)}</span>
      ) : (
        <Rattnamn namn={kortnamn(ratt, uppslag.pasar)} className="line-clamp-2 font-medium" />
      )}
      {visaMarke && pase && <span className="block text-xs text-muted-foreground">{pase.marke}</span>}
      {kost && (
        // En reservdag visar inget i rost, så kosten står dämpad där.
        <span className={cn('mt-0.5 flex items-start gap-1 text-xs font-medium', rad.dag < 0 || kost.dampad ? 'text-muted-foreground' : 'text-accent-strong')}>
          <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0 wrap-anywhere">{kost.text}</span>
        </span>
      )}
    </span>
  )
  const skarmlasare = (
    <span className="sr-only">
      {personer.length > 1 && `, ${atesAv(vilka, ids, namnFor)}, ${antal} ${antal === 1 ? 'portion' : 'portioner'}`}
      {nedtonad && visa && `, äts inte av ${namnFor(visa)}`}
      {rad.alla_delar ? ', var och en bär sin del' : barare ? `, ${barare} bär` : ', ingen bär än'}
    </span>
  )
  const bararen = (
    <span className={cn('flex shrink-0', nedtonad && 'grayscale')}>
      <Barare barare={rad.alla_delar ? [ALLA_DELAR] : rad.bars_av ? [rad.bars_av] : []} namnFor={namnFor} farger={farger} storlek="stor" />
    </span>
  )
  const pilen = <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', utfalld && 'rotate-180')} aria-hidden />
  return (
    <li ref={ref} className={cn('scroll-my-3 rounded-ruta border border-border bg-card shadow-soft', markerad && 'ring-2 ring-accent')}>
      <button
        type="button"
        aria-expanded={utfalld}
        onClick={onVaxla}
        className={cn(
          'flex min-h-13 w-full gap-2 rounded-ruta px-3 py-2.5 text-left text-base leading-snug transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          tvaRader ? 'flex-col' : 'items-center',
        )}
      >
        {!tvaRader && atarna}
        {namnet}
        {skarmlasare}
        {tvaRader ? (
          <span className="flex items-center justify-between gap-2">
            {atarna ?? <span />}
            <span className="flex items-center gap-2">
              {bararen}
              {pilen}
            </span>
          </span>
        ) : (
          <>
            {bararen}
            {pilen}
          </>
        )}
      </button>
      {utfalld && (
        <div className="space-y-2 border-t border-border px-3 pt-2 pb-2.5">
          {markerad && <p className="sr-only">Markerad från statusraden.</p>}
          {pase && <p className="text-xs text-muted-foreground">{[pase.marke, pase.svenskt_namn && pase.namn, 'påse'].filter(Boolean).join(', ')}</p>}
          {varningar.length > 0 && (
            <ul className="space-y-0.5 text-sm">
              {varningar.map((v) => (
                <li key={v.text} className={v.okand ? 'text-muted-foreground' : 'font-medium text-accent-strong'}>
                  {v.text}
                </li>
              ))}
              {varningar.some((v) => v.okand) && <li className="text-muted-foreground">{LAS_FORPACKNINGEN}</li>}
            </ul>
          )}
          {portion && orimligPortion(portion) && <p className="text-sm font-medium text-accent-strong">Ovanligt stor portion. Kontrollera mängderna.</p>}
          <Vemrad etikett="Äter" varde={aterText} onAndra={kanAndra ? () => onVem(rader) : undefined} andraEtikett={`vem som äter ${ratt.namn}`} />
          <Vemrad etikett="Bär" varde={barare ?? 'Ingen bär än'} initial={initial} onAndra={kanAndra ? () => onVem(rader) : undefined} andraEtikett={`vem som bär ${ratt.namn}`} />
          <details className="group text-sm">
            <summary className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-knapp text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
              <ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
              Detaljer
              <span className="sr-only"> om {ratt.namn}</span>
            </summary>
            <div className="space-y-1 pb-1 text-muted-foreground tabular-nums">
              {rader.length > 1 && <p>{rader.length} gånger i måltiden</p>}
              <p>{portion && portion.kcal > 0 ? `${portion.ofullstandig ? 'minst ' : ''}${formateraKcal(portion.kcal)} per portion` : 'Energi saknas'}</p>
              <p>{portion && portion.gram > 0 ? `${formateraVikt(portion.gram)} per portion` : 'Vikt saknas'}</p>
              {per100 !== null && <p>{per100} kcal per 100 g</p>}
              {ingredienser.length > 0 && <p className="break-words">Ingredienser: {ingredienser.join(', ')}</p>}
            </div>
          </details>
          {kanAndra && !pase && onAndraRatt && (
            <button type="button" onClick={() => onAndraRatt(rader)} className={cn(knappStil({ variant: 'outline' }), 'mr-2 px-3')}>
              {ingredienser.length > 0 ? <Pencil className="size-4" aria-hidden /> : <Plus className="size-4 text-hjortron-ikon" aria-hidden />}
              {ingredienser.length > 0 ? 'Ändra rätten' : 'Lägg till ingredienser'}
              <span className="sr-only"> {ingredienser.length > 0 ? ratt.namn : `till ${ratt.namn}`}</span>
            </button>
          )}
          {kanAndra && (
            <button
              type="button"
              onClick={() => onTaBort(rader.at(-1)!)}
              className={cn(knappStil({ variant: 'outline' }), 'border-accent/40 px-3 text-accent-strong hover:bg-accent-soft')}
            >
              <Trash2 className="size-4" aria-hidden />
              Ta bort
              <span className="sr-only">
                {' '}
                {rader.length > 1 ? `en av ${rader.length} ${ratt.namn}` : ratt.namn} från {vad}
              </span>
            </button>
          )}
        </div>
      )}
    </li>
  )
}
