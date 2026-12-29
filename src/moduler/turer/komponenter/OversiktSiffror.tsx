import { Link } from 'react-router'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { Framsteg } from '@/components/ui/framsteg'
import { knappStil, textlankStil } from '@/components/ui/knappStil'
import { Nyckeltal } from '@/components/ui/nyckeltal'
import { Sektion } from '@/components/ui/sektion'
import { formateraVikt, kategoriFor } from '@/moduler/utrustning'
import { vikterSaknas, viktMedLuckor } from '@/moduler/packning'
import { HUVUDMALTIDER, inkopsadress, MALTIDER, type Dagssumma } from '@/moduler/mat'
import { iBitar, type Deltagarvikt, type GemensamSak } from '@/moduler/turer/logik/oversikt'
import { packningsAdress, turdelAdress } from '@/moduler/turer/logik/turdelar'
import { cn } from '@/lib/utils'

// Översiktens delar med turens riktiga siffror: din vikt, vikten per person, den gemensamma utrustningen och maten
// per dag. Siffrorna räknas i src/moduler/turer/logik/oversikt.ts med samma funktioner som packlistan och matplanen.

type Props = { className?: string }
type Lage<T> = { lage: 'laddar' } | { lage: 'fel'; laddaOm: () => void } | { lage: 'klar'; data: T }

/** Färgerna i stapeln för de tyngsta kategorierna. Resten slås ihop till Övrigt i den sista färgen. */
const FARGER = ['bg-primary', 'bg-illustration', 'bg-illustration/70', 'bg-illustration/40', 'bg-illustration/20'] as const

const lankKlass = cn(textlankStil, 'text-sm')

function Hamtar({ text }: { text: string }) {
  return (
    <Laddar text={text} className="space-y-3">
      <Skelett className="h-8 w-32" />
      <Skelett className="h-20 rounded-lg" />
    </Laddar>
  )
}

/** De tyngsta kategorierna och Övrigt, så att stapeln har högst fem delar. */
function stapeldelar(kategorier: readonly { kategori: string; vikt: number }[]) {
  const forsta = kategorier.slice(0, FARGER.length - 1).map((k) => ({ namn: kategoriFor(k.kategori).etikett, vikt: k.vikt }))
  const resten = kategorier.slice(FARGER.length - 1).reduce((s, k) => s + k.vikt, 0)
  return resten > 0 ? [...forsta, { namn: 'Övrigt', vikt: resten }] : forsta
}

/** Din startvikt överst, basvikten per kategori som en stapel och basvikt, förbrukning och mat som nyckeltal. */
export function DinVikt({ turId, lage, matnot, className }: Props & { turId: string; lage: Lage<Deltagarvikt | null>; matnot: string | null }) {
  return (
    <Sektion rubrik="Din vikt" atgard={<Link to={packningsAdress(turId, 'planera')} className={lankKlass}>Packlistan</Link>} className={className}>
      {lage.lage === 'laddar' && <Hamtar text="Hämtar din vikt" />}
      {lage.lage === 'fel' && <Laddfel vad="packlistan" onForsokIgen={lage.laddaOm} />}
      {lage.lage === 'klar' && (lage.data === null || (lage.data.vikt.start === 0 && lage.data.vikt.saknas === 0) ? (
        <TomtLage kompakt text="Du bär inget i packlistan än. Lägg till det du tar med, så räknas din vikt här." />
      ) : lage.data.vikt.start === 0 && !matnot ? (
        <TomtLage kompakt text="Din vikt räknas när du har valt dina egna saker. Börja med det som brukar väga mest." />
      ) : (
        <DinViktInnehall vikt={lage.data} matnot={matnot} />
      ))}
    </Sektion>
  )
}

function DinViktInnehall({ vikt, matnot }: { vikt: Deltagarvikt; matnot: string | null }) {
  const delar = stapeldelar(vikt.kategorier)
  const bas = delar.reduce((s, d) => s + d.vikt, 0)
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-muted-foreground">{vikt.vikt.saknas > 0 || matnot ? 'Total startvikt (minst)' : 'Total startvikt'}</p>
        <p className="font-heading text-4xl font-bold tracking-tight tabular-nums">{formateraVikt(vikt.vikt.start)}</p>
        {vikt.vikt.saknas > 0 && <p className="text-sm font-medium text-accent-strong">{vikterSaknas(vikt.vikt.saknas)}</p>}
        {matnot && <p className="text-sm font-medium text-accent-strong">{matnot}</p>}
        {vikt.vikt.matAndel > 0 && <p className="text-sm text-muted-foreground">Varav din del av maten som ingen bär än, {formateraVikt(vikt.vikt.matAndel)}</p>}
      </div>
      {bas > 0 && (
        <>
          <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
            {delar.map((d, i) => (
              <span key={d.namn} className={FARGER[i]} style={{ width: `${(d.vikt / bas) * 100}%` }} />
            ))}
          </div>
          <ul aria-label="Basvikten per kategori" className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
            {delar.map((d, i) => (
              <li key={d.namn} className="flex min-w-0 items-center gap-1.5">
                <span aria-hidden className={cn('size-2.5 shrink-0 rounded-sm', FARGER[i])} />
                <span className="min-w-0 break-words">
                  {d.namn} {formateraVikt(d.vikt)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <Nyckeltal
        varden={[
          { etikett: 'Basvikt', varde: formateraVikt(vikt.vikt.bas) },
          { etikett: 'Förbrukas', varde: formateraVikt(vikt.vikt.forbrukas) },
          { etikett: 'Mat', varde: formateraVikt(vikt.vikt.mat) },
        ]}
        ram={false}
        className="border-t border-border"
      />
    </div>
  )
}

interface Personstapel {
  id: string
  namn: string
  startG: number
  saknas: number
  /** Delen av maten som ingen bär än. */
  andelG: number
}

/** Startvikten för var och en, med en stapel mot den som bär mest. */
export function ViktPerPerson({ lage, matnot, className }: Props & { lage: Lage<readonly Personstapel[]>; matnot: string | null }) {
  return (
    <Sektion rubrik="Vikt per person" className={className}>
      {lage.lage === 'laddar' && <Hamtar text="Hämtar vikten per person" />}
      {lage.lage === 'fel' && <Laddfel vad="packlistan" onForsokIgen={lage.laddaOm} />}
      {lage.lage === 'klar' &&
        (lage.data.every((p) => p.startG === 0 && p.saknas === 0) ? (
          <TomtLage kompakt text="Ingen bär något i packlistan än." />
        ) : (
          <PersonStaplar personer={lage.data} matnot={matnot} />
        ))}
    </Sektion>
  )
}

function PersonStaplar({ personer, matnot }: { personer: readonly Personstapel[]; matnot: string | null }) {
  const tyngst = Math.max(...personer.map((p) => p.startG))
  return (
    <div className="space-y-3.5">
      {personer.map((p, i) => (
        <div key={p.id} className="space-y-1.5">
          <div className="flex justify-between gap-3 text-sm">
            <span className="min-w-0 break-words">{p.namn}</span>
            <span className="shrink-0 text-right font-semibold tabular-nums">{p.startG === 0 && p.saknas > 0 ? vikterSaknas(p.saknas) : viktMedLuckor(p.startG, p.saknas, formateraVikt)}</span>
          </div>
          <Framsteg varde={tyngst > 0 ? p.startG / tyngst : 0} etikett={`Startvikt för ${p.namn}`} fargKlass={['bg-primary', 'bg-illustration', 'bg-illustration/50'][Math.min(i, 2)]} />
        </div>
      ))}
      <p className="text-sm text-muted-foreground">{matnot ?? `Startvikten med den gemensamma utrustningen och maten man bär${personer.some((p) => p.andelG > 0) ? ', och en del av maten som ingen bär än' : ''}.`}</p>
    </div>
  )
}

/** Det gruppen delar på, vem som bär det och vad det väger. Det som ingen bär än står i rost. */
export function GemensamUtrustning({
  turId,
  lage,
  namnFor,
  className,
}: Props & { turId: string; lage: Lage<readonly GemensamSak[]>; namnFor: (id: string) => string | undefined }) {
  return (
    <Sektion rubrik="Gemensam utrustning" atgard={<Link to={packningsAdress(turId, 'planera')} className={lankKlass}>Fördela i packlistan</Link>} className={className}>
      {lage.lage === 'laddar' && <Hamtar text="Hämtar den gemensamma utrustningen" />}
      {lage.lage === 'fel' && <Laddfel vad="packlistan" onForsokIgen={lage.laddaOm} />}
      {lage.lage === 'klar' &&
        (lage.data.length === 0 ? (
          <TomtLage kompakt text="Inget gemensamt i packlistan än, till exempel tält, kök eller första hjälpen." />
        ) : (
          <ul className="divide-y divide-border">
            {lage.data.map((g) => {
              const barare = g.barsAv ? namnFor(g.barsAv) : undefined
              return (
                <li key={g.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 py-3">
                  <span className="min-w-0 font-medium break-words">{g.namn}</span>
                  <span className={cn('text-sm', barare ? 'text-muted-foreground' : 'font-medium text-accent-strong')}>{barare ?? 'Ingen bär än'}</span>
                  <span className="text-right whitespace-nowrap tabular-nums">{g.viktG === null ? 'Ingen vikt' : formateraVikt(g.viktG)}</span>
                </li>
              )
            })}
          </ul>
        ))}
    </Sektion>
  )
}

/**
 * Matplanen dag för dag: frukost, lunch och middag som rutor, där det som saknas har ett plus i rost, och energin per
 * person och dag. Dagarna står i veckor om sju, så att rutnätet inte blir bredare än skärmen.
 */
export function MatPerDag({ turId, lage, className }: Props & { turId: string; lage: Lage<readonly Dagssumma[]> }) {
  const mat = turdelAdress(turId, 'mat')
  return (
    <Sektion rubrik="Mat per dag" atgard={<Link to={mat} className={lankKlass}>Matplanen</Link>} className={className}>
      {lage.lage === 'laddar' && <Hamtar text="Hämtar matplanen" />}
      {lage.lage === 'fel' && <Laddfel vad="matplanen" onForsokIgen={lage.laddaOm} />}
      {lage.lage === 'klar' &&
        (lage.data.length === 0 ? (
          <TomtLage kompakt text="Ange antalet vandringsdagar, så kan ni planera maten dag för dag." />
        ) : (
          <div className="space-y-4">
            {iBitar(lage.data, 7).map((vecka) => (
              <Vecka key={vecka[0].dag.namn} dagar={vecka} />
            ))}
            <p className="text-sm text-muted-foreground">
              Energin är snittet per person och dag, efter vem som äter vad.
              {lage.data.some((d) => d.naring.ofullstandig) && (
                <span className="font-medium text-accent-strong"> Uppgifter saknas för någon rätt, så dagar med * kan ha mer energi än det står.</span>
              )}
            </p>
            <Link to={inkopsadress(turId)} className={knappStil({ variant: 'outline' })}>
              Inköpslista
            </Link>
          </div>
        ))}
    </Sektion>
  )
}

function Vecka({ dagar }: { dagar: readonly Dagssumma[] }) {
  const kolumner = { gridTemplateColumns: `var(--etikett) repeat(${dagar.length}, minmax(0, 1fr))` }
  return (
    <div style={kolumner} className="grid gap-1 text-xs [--etikett:3.75rem] sm:gap-1.5 sm:text-sm sm:[--etikett:5rem]">
      <span />
      {dagar.map((d) => (
        <span key={d.dag.namn} className="text-center text-muted-foreground">
          <span className="max-sm:hidden">{d.dag.reserv ? d.dag.namn.replace('Reservdag', 'Reserv') : d.dag.namn}</span>
          <span className="sm:hidden">{d.dag.reserv ? `R${d.dag.namn.replace(/\D/g, '')}` : d.dag.dag}</span>
        </span>
      ))}
      {HUVUDMALTIDER.map((maltid) => (
        <Maltidsrad key={maltid} etikett={MALTIDER.find((m) => m.nyckel === maltid)!.etikett} dagar={dagar} saknas={(d) => d.saknas.includes(maltid)} />
      ))}
      {/* I mobil ryms inte fyrsiffriga tal, så där står energin i tusen kcal. */}
      <span className="self-center leading-tight">
        <span className="max-sm:hidden">Kcal</span>
        <span className="sm:hidden">Tusen kcal</span>
      </span>
      {dagar.map((d) => {
        const kcal = Math.round(d.naring.kcal)
        return (
          <span key={d.dag.namn} className="self-center text-center font-semibold tabular-nums">
            {kcal === 0 ? (
              <>
                <span aria-hidden>–</span>
                <span className="sr-only">Ingen energi</span>
              </>
            ) : (
              <>
                {d.naring.ofullstandig && <span className="sr-only">minst </span>}
                <span className="max-sm:hidden">{kcal.toLocaleString('sv-SE')}</span>
                <span className="sm:hidden">{(kcal / 1000).toLocaleString('sv-SE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</span>
                {d.naring.ofullstandig && <span aria-hidden className="text-accent-strong">*</span>}
              </>
            )}
          </span>
        )
      })}
    </div>
  )
}

function Maltidsrad({ etikett, dagar, saknas }: { etikett: string; dagar: readonly Dagssumma[]; saknas: (d: Dagssumma) => boolean }) {
  return (
    <>
      <span className="self-center">{etikett}</span>
      {dagar.map((d) =>
        // Reservdagen räknas inte som saknad, så den är bara tom.
        saknas(d) && d.dag.reserv ? (
          <span key={d.dag.namn} className="h-8 rounded-md border border-dashed border-border">
            <span className="sr-only">
              {etikett} inte planerad {d.dag.namn.toLowerCase()}
            </span>
          </span>
        ) : saknas(d) ? (
          <span key={d.dag.namn} className="flex h-8 items-center justify-center rounded-md border-2 border-dashed border-accent font-bold text-accent-strong">
            <span aria-hidden>+</span>
            <span className="sr-only">
              {etikett} saknas {d.dag.namn.toLowerCase()}
            </span>
          </span>
        ) : (
          <span key={d.dag.namn} className="h-8 rounded-md bg-primary-soft">
            <span className="sr-only">
              {etikett} planerad {d.dag.namn.toLowerCase()}
            </span>
          </span>
        ),
      )}
    </>
  )
}
