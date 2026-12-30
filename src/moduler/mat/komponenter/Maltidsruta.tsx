import { Plus, TriangleAlert } from 'lucide-react'
import { Ikon } from '@/components/ikoner/Ikon'
import { Atare, Barare } from '@/moduler/mat/komponenter/AtareOchBarare'
import { Rattnamn } from '@/moduler/mat/komponenter/Rattnamn'
import { MALTIDSIKON } from '@/moduler/mat/komponenter/maltidsikon'
import { ALLA_DELAR, bararText, HUVUDMALTIDER, MALTIDER, maltidsord, maltidsrutaId, type Matdag } from '@/moduler/mat/logik/mat'
import { atesAv, korttext, rutinnehall, saknarMat, tomDag, tomTur, type Person, type Underlag } from '@/moduler/mat/logik/matsedel'
import type { Maltid } from '@/lib/typer'
import { uppraknade } from '@/lib/texter'
import { cn } from '@/lib/utils'

/** Det rutorna, dagvyn och panelen behöver veta om matsedeln. */
export interface Matsedelsdata extends Underlag {
  farger: ReadonlyMap<string, string>
  /** Personernas korta namn i högerkanten ("O", eller "Ad" och "An"), se kortaNamn. */
  korta: ReadonlyMap<string, string>
  kanAndra: boolean
  /** Personen som är vald i personfiltret, eller null för Hela gruppen. */
  visa: string | null
}

/**
 * En måltid i matsedeln, som en knapp som öppnar dagen: en rad per rätt, upp till fyra (vid fem eller fler tre och "och 2
 * till"), med vilka som äter till vänster (initialerna eller 3 av 4, inget när alla äter), namnet och kostvarningen, och bäraren
 * till höger, och en rad om någon saknar mat. Med en eller två rätter får namnet två rader, med fler en. Hovring visar hela listan. Tom: ett
 * plus, och Lägg till i rost för frukost, lunch och middag i en påbörjad dag. Med en vald person i personfiltret står rätterna personen äter först, de andra är
 * nedtonade, och bara personens saknade mat och kost står i rost. Med medMaltid står måltidens ikon och namn till
 * vänster, för dagvyn i mobil.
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
  /** En tom ruta lägger till i måltiden direkt, utan att öppna dagen. Bara för den som får ändra. */
  onSnabbLagg?: () => void
}) {
  const { maltider, atare, uppslag, behov, personer, farger, korta, visa } = data
  const ids = personer.map((p) => p.id)
  const alla = maltider.filter((m) => m.dag === dag.dag && m.maltid === maltid && uppslag.ratter.has(m.ratt_id))
  const namnen = MALTIDER.find((m) => m.nyckel === maltid)!.etikett
  const vad = `${maltidsord(maltid)} ${dag.namn.toLowerCase()}`
  const saknar = saknarMat(maltid, alla, atare, ids).filter((p) => !visa || p === visa)
  // En tom frukost, lunch eller middag är rost när dagen är påbörjad. En dag utan någon rätt är neutral, så att en lång
  // tur inte blir en vägg av rost.
  const viktig = HUVUDMALTIDER.includes(maltid) && !dag.reserv && !tomTur(data) && !tomDag(dag, data)
  const namnFor = (id: string) => personer.find((p: Person) => p.id === id)?.namn ?? 'En tidigare deltagare'
  // Rutan har ingen egen ram: linjerna mellan dagarna och måltiderna ritas av rutnätet och Mobildag.
  const ram = cn(
    'flex h-full w-full rounded-ruta p-3 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    medMaltid ? 'min-h-16 items-center gap-3' : 'min-h-14 flex-col justify-center gap-1.5',
    vald && 'bg-primary-soft ring-2 ring-primary',
  )
  const laggTill = data.kanAndra && onSnabbLagg
  const ikon = medMaltid && (
    <span className="flex w-20 shrink-0 flex-col gap-1 text-sm text-muted-foreground">
      <Ikon namn={MALTIDSIKON[maltid]} className="text-primary" />
      {namnen}
    </span>
  )

  // En tom ruta lägger till direkt, utan att öppna dagen.
  if (alla.length === 0)
    return (
      <button
        type="button"
        id={maltidsrutaId(dag.dag, maltid)}
        onClick={laggTill ? onSnabbLagg : onOppna}
        aria-pressed={laggTill ? undefined : vald}
        aria-label={data.kanAndra ? `Lägg till ${vad}` : `${namnen} ${dag.namn.toLowerCase()}, tom`}
        className={ram}
      >
        {ikon}
        {data.kanAndra ? (
          // Orden står bara där något saknas i en påbörjad dag. Annars räcker plusset, så att matsedeln blir lugn.
          <span className={cn('flex items-center gap-1.5 text-sm', viktig ? 'font-medium text-accent-strong' : 'text-muted-foreground')}>
            <Plus className="size-4 shrink-0" aria-hidden />
            {viktig && 'Lägg till'}
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">Tom</span>
        )}
      </button>
    )

  const ruta = rutinnehall(alla, uppslag, atare, ids, { korta, visa })
  const minaBehov = visa ? behov.filter((b) => b.deltagare_id === visa) : behov
  const saknarText = saknar.length > 0 ? `${uppraknade(saknar.map(namnFor))} saknar ${maltidsord(maltid)}` : null
  // Vilka som äter står till vänster, när turen har fler än en person.
  const visaAtare = personer.length > 1
  // Med en eller två rätter får namnet två rader, med tre eller fyra en.
  const fa = ruta.rader.length + ruta.fler <= 2
  return (
    <button
      type="button"
      id={maltidsrutaId(dag.dag, maltid)}
      onClick={onOppna}
      aria-pressed={vald}
      title={ruta.alla.join('\n')}
      className={ram}
    >
      <span className="sr-only">
        {namnen} {dag.namn.toLowerCase()}:
      </span>
      {ikon}
      <span className={cn('flex min-w-0 flex-col justify-center gap-1 text-sm leading-snug', medMaltid ? 'flex-1' : 'w-full')}>
        {/* En rad per rätt: bärarens initial i personfärgen (streckad ring när ingen bär), namnet, antalet och kostvarningen. */}
        <span className="flex flex-col divide-y divide-border">
          {ruta.rader.map((r) => {
            const kost = korttext(r.maltider, { uppslag, atare, personer, behov: minaBehov })
            // I mobil (medMaltid) står namnet i hela bredden överst och ätarna och bäraren under.
            const atarna = visaAtare && (r.visning.typ !== 'alla' || r.visning.per) && (
              <span className={cn('flex min-h-[18px] shrink-0 items-center', r.nedtonad && 'grayscale')}>
                <Atare visning={r.visning} namnFor={namnFor} farger={farger} />
              </span>
            )
            // Att alla delar är det vanliga och står inte i rutan, bara en bärare eller att ingen bär än.
            const bararen = !r.annanstans && (r.utanBarare || r.barare.some((b) => b !== ALLA_DELAR)) && (
              <span className={cn('flex min-h-[18px] shrink-0 items-center', r.nedtonad && 'grayscale')}>
                <Barare barare={r.barare} utanBarare={r.utanBarare} namnFor={namnFor} farger={farger} />
              </span>
            )
            return (
              <span key={r.rattId} className={cn('flex min-w-0 gap-1.5 py-1.5 first:pt-0 last:pb-0', medMaltid ? 'flex-col' : 'items-start', r.nedtonad && 'text-muted-foreground')}>
                {!medMaltid && atarna}
                <span className="min-w-0 flex-1">
                  <Rattnamn namn={r.text} className={cn('block', r.annanstans ? 'text-muted-foreground' : 'font-medium', fa || medMaltid ? 'line-clamp-2' : 'truncate')} />
                  {r.marke && <span className="block truncate text-xs text-muted-foreground">{r.marke}</span>}
                  {kost && (
                    // En reservdag visar inget i rost, så kosten står dämpad där.
                    <span className={cn('flex items-start gap-1 text-xs font-medium', dag.reserv ? 'text-muted-foreground' : 'text-accent-strong')}>
                      <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
                      <span className="line-clamp-2 wrap-anywhere">{kost}</span>
                    </span>
                  )}
                </span>
                {medMaltid ? (atarna || bararen) && (
                  <span className="flex items-center justify-between gap-2">
                    {atarna || <span />}
                    {bararen}
                  </span>
                ) : (
                  bararen
                )}
                <span className="sr-only">
                  {visaAtare && `, ${atesAv(r.atareIds, ids, namnFor)}`}
                  {r.nedtonad && visa && `, äts inte av ${namnFor(visa)}`}
                  {!r.annanstans && `, ${bararText(r.barare, namnFor) ?? 'ingen bär än'}`}.
                </span>
              </span>
            )
          })}
          {ruta.fler > 0 && <span className="py-1.5 pb-0 pl-3.5 text-muted-foreground">och {ruta.fler} {ruta.fler === 1 ? 'rätt' : 'rätter'} till</span>}
        </span>
        {saknarText && <span className="text-xs font-medium wrap-anywhere text-accent-strong">{saknarText}</span>}
      </span>
    </button>
  )
}
