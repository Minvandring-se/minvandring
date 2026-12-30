import { Plus, TriangleAlert } from 'lucide-react'
import { Ikon } from '@/components/ikoner/Ikon'
import { Atare, Barare } from '@/moduler/mat/komponenter/AtareOchBarare'
import { Rattnamn } from '@/moduler/mat/komponenter/Rattnamn'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import type { ReactNode } from 'react'
import { MALTIDSIKON } from '@/moduler/mat/komponenter/maltidsikon'
import { bararText, HUVUDMALTIDER, MALTIDER, maltidsord, maltidsrutaId, type Matdag } from '@/moduler/mat/logik/mat'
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
 * till höger, och en rad om någon saknar mat. Med en eller två rätter får namnet två rader, med fler en. Hovring visar hela listan. Tom: streckad, i
 * rost för frukost, lunch och middag. Med en vald person i personfiltret står rätterna personen äter först, de andra är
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
  /** Plusset i hörnet: lägg till i måltiden direkt, utan att öppna dagen. Bara för den som får ändra, och inte i en tom ruta. */
  onSnabbLagg?: () => void
}) {
  const { maltider, atare, uppslag, behov, personer, farger, korta, visa } = data
  const ids = personer.map((p) => p.id)
  const alla = maltider.filter((m) => m.dag === dag.dag && m.maltid === maltid && uppslag.ratter.has(m.ratt_id))
  const namnen = MALTIDER.find((m) => m.nyckel === maltid)!.etikett
  const vad = `${maltidsord(maltid)} ${dag.namn.toLowerCase()}`
  const saknar = saknarMat(maltid, alla, atare, ids).filter((p) => !visa || p === visa)
  // En tom frukost, lunch eller middag är rost när dagen är påbörjad. En dag utan någon rätt är neutral och lägre, så att
  // en lång tur inte blir en vägg av rost.
  const tomDagen = tomDag(dag, data)
  const viktig = HUVUDMALTIDER.includes(maltid) && !dag.reserv && !tomTur(data) && !tomDagen
  const namnFor = (id: string) => personer.find((p: Person) => p.id === id)?.namn ?? 'En tidigare deltagare'
  const ram = cn(
    'flex h-full w-full rounded-ruta border p-3 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    medMaltid ? 'min-h-20 items-center gap-3' : cn('flex-col gap-1.5', tomDagen ? 'min-h-16 justify-center' : 'min-h-24'),
    vald && 'border-transparent bg-primary-soft ring-2 ring-primary',
  )
  const plus = data.kanAndra && onSnabbLagg
  // Rutan och plusset bredvid varandra: plusset är en egen knapp i nedre högra hörnet. I en ruta med mat är det diskret
  // grått och blir tydligare vid hovring och fokus. Det gula plusset står bara i tomma rutor. Tryckytan är 44 px.
  const medPlus = (knapp: ReactNode) =>
    plus ? (
      <div className="group/ruta relative h-full">
        {knapp}
        <IkonKnapp etikett={`Lägg till i ${vad}`} onClick={onSnabbLagg} className="group/plus absolute right-1 bottom-1">
          <span className="flex size-8 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors group-hover/ruta:border-muted-foreground group-hover/plus:bg-primary-soft group-hover/plus:text-primary group-focus-visible/plus:bg-primary-soft group-focus-visible/plus:text-primary">
            <Plus className="size-4" strokeWidth={2.25} aria-hidden />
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

  // En tom ruta lägger till direkt, som plusset, utan att öppna dagen.
  if (alla.length === 0)
    return (
      <button
        type="button"
        id={maltidsrutaId(dag.dag, maltid)}
        onClick={plus ? onSnabbLagg : onOppna}
        aria-pressed={plus ? undefined : vald}
        aria-label={data.kanAndra ? `Lägg till ${vad}` : `${namnen} ${dag.namn.toLowerCase()}, tom`}
        className={cn(ram, !vald && 'border-dashed', !vald && (viktig ? 'border-accent' : dag.reserv ? 'border-reserv-linje bg-reserv-soft' : tomDagen && HUVUDMALTIDER.includes(maltid) ? 'border-muted-foreground/40' : 'border-border'))}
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

  const ruta = rutinnehall(alla, uppslag, atare, ids, { korta, visa })
  const minaBehov = visa ? behov.filter((b) => b.deltagare_id === visa) : behov
  const saknarText = saknar.length > 0 ? `${uppraknade(saknar.map(namnFor))} saknar ${maltidsord(maltid)}` : null
  // Vilka som äter står till vänster, när turen har fler än en person.
  const visaAtare = personer.length > 1
  // Med en eller två rätter får namnet två rader, med tre eller fyra en.
  const fa = ruta.rader.length + ruta.fler <= 2
  return medPlus(
    <button
      type="button"
      id={maltidsrutaId(dag.dag, maltid)}
      onClick={onOppna}
      aria-pressed={vald}
      title={ruta.alla.join('\n')}
      className={cn(ramMedPlus, dag.reserv ? 'border-dashed border-reserv-linje bg-reserv-soft' : 'border-border bg-card')}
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
            // I mobil (medMaltid) står namnet i hela bredden överst och ätarna och bäraren under.
            const atarna = visaAtare && (
              <span className={cn('flex min-h-[18px] shrink-0 items-center', r.nedtonad && 'grayscale')}>
                <Atare visning={r.visning} namnFor={namnFor} farger={farger} />
              </span>
            )
            const bararen = !r.annanstans && (
              <span className={cn('flex min-h-[18px] shrink-0 items-center', r.nedtonad && 'grayscale')}>
                <Barare barare={r.barare} utanBarare={r.utanBarare} namnFor={namnFor} farger={farger} />
              </span>
            )
            return (
              <span key={r.rattId} className={cn('flex min-w-0 gap-1.5 py-1.5 first:pt-0 last:pb-0', medMaltid ? 'flex-col' : 'items-start', r.nedtonad && 'text-muted-foreground')}>
                {!medMaltid && atarna}
                <span className="min-w-0 flex-1">
                  <Rattnamn namn={r.text} className={cn('block font-medium', fa || medMaltid ? 'line-clamp-2' : 'truncate')} />
                  {r.marke && <span className="block truncate text-xs text-muted-foreground">{r.marke}</span>}
                  {kost && (
                    // En reservdag visar inget i rost, så kosten står dämpad där.
                    <span className={cn('flex items-start gap-1 text-xs font-medium', dag.reserv ? 'text-muted-foreground' : 'text-accent-strong')}>
                      <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
                      <span className="line-clamp-2 wrap-anywhere">{kost}</span>
                    </span>
                  )}
                </span>
                {medMaltid ? (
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
    </button>,
  )
}
