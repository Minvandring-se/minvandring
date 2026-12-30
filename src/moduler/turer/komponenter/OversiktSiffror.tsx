import { Link } from 'react-router'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { Framsteg } from '@/components/ui/framsteg'
import { textlankStil } from '@/components/ui/knappStil'
import { Nyckeltal } from '@/components/ui/nyckeltal'
import { useSyns } from '@/hooks/useSyns'
import { Sektion } from '@/components/ui/sektion'
import { formateraVikt, kategoriFor } from '@/moduler/utrustning'
import { granstext, overGrans, vikterSaknas, viktMedLuckor } from '@/moduler/packning'
import { type Deltagarvikt, type GemensamSak } from '@/moduler/turer/logik/oversikt'
import { packningsAdress } from '@/moduler/turer/logik/turdelar'
import { cn } from '@/lib/utils'

// Översiktens delar med turens riktiga siffror: din vikt, vikten per person och den gemensamma utrustningen. Maten
// står i MatIKorthet. Siffrorna räknas i src/moduler/turer/logik/oversikt.ts med samma funktioner som packlistan.

type Props = { className?: string }
export type Lage<T> = { lage: 'laddar' } | { lage: 'fel'; laddaOm: () => void } | { lage: 'klar'; data: T }

/** Färgerna i stapeln för de tyngsta kategorierna. Resten slås ihop till Övrigt i den sista färgen. */
const FARGER = ['bg-primary', 'bg-illustration', 'bg-illustration/70', 'bg-illustration/40', 'bg-illustration/20'] as const

const lankKlass = cn(textlankStil, 'text-sm')

export function Hamtar({ text }: { text: string }) {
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
export function DinVikt({ turId, lage, gransKg, matnot, className }: Props & { turId: string; lage: Lage<Deltagarvikt | null>; gransKg: number | null; matnot: string | null }) {
  return (
    <Sektion rubrik="Din vikt" atgard={<Link to={packningsAdress(turId, 'planera')} className={lankKlass}>Packlistan</Link>} className={className}>
      {lage.lage === 'laddar' && <Hamtar text="Hämtar din vikt" />}
      {lage.lage === 'fel' && <Laddfel vad="packlistan" onForsokIgen={lage.laddaOm} />}
      {lage.lage === 'klar' && (lage.data === null || (lage.data.vikt.start === 0 && lage.data.vikt.saknas === 0) ? (
        <TomtLage kompakt text="Du bär inget i packlistan än. Lägg till det du tar med, så räknas din vikt här." />
      ) : lage.data.vikt.start === 0 && !matnot ? (
        <TomtLage kompakt text="Din vikt räknas när du har valt dina egna saker. Börja med det som brukar väga mest." />
      ) : (
        <DinViktInnehall turId={turId} vikt={lage.data} gransKg={gransKg} matnot={matnot} />
      ))}
    </Sektion>
  )
}

function DinViktInnehall({ turId, vikt, gransKg, matnot }: { turId: string; vikt: Deltagarvikt; gransKg: number | null; matnot: string | null }) {
  const delar = stapeldelar(vikt.kategorier)
  const bas = delar.reduce((s, d) => s + d.vikt, 0)
  const [stapel, syns] = useSyns<HTMLDivElement>()
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-muted-foreground">{vikt.vikt.saknas > 0 || matnot ? 'Total startvikt (minst)' : 'Total startvikt'}</p>
        <p className="font-heading text-4xl font-bold tracking-tight tabular-nums">{formateraVikt(vikt.vikt.start)}</p>
        {vikt.vikt.saknas > 0 && <p className="text-sm font-medium text-accent-strong">{vikterSaknas(vikt.vikt.saknas)}</p>}
        {matnot && <p className="text-sm font-medium text-accent-strong">{matnot}</p>}
        {vikt.vikt.matAndel > 0 && <p className="text-sm text-muted-foreground">Varav din del av maten som ingen bär än, {formateraVikt(vikt.vikt.matAndel)}</p>}
        {gransKg === null ? (
          <Link to={packningsAdress(turId, 'planera')} className={cn(lankKlass, 'inline-flex min-h-11 items-center')}>
            Sätt din maxvikt
          </Link>
        ) : (
          <p className={cn('text-sm first-letter:uppercase', overGrans(vikt.vikt.start, gransKg) > 0 ? 'font-medium text-accent-strong' : 'text-muted-foreground')}>
            {granstext(vikt.vikt.start, gransKg, 'din', vikt.vikt.saknas > 0 || matnot !== null)}
          </p>
        )}
      </div>
      {bas > 0 && (
        <>
          <div ref={stapel} className={cn('flex h-3 gap-0.5 overflow-hidden rounded-full transition-[clip-path] duration-700 ease-out motion-reduce:transition-none', syns ? '[clip-path:inset(0)]' : '[clip-path:inset(0_100%_0_0)]')} aria-hidden>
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
  /** Hens egen gräns för startvikten i kilo. */
  gransKg?: number | null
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
  const [staplar, syns] = useSyns<HTMLDivElement>()
  return (
    <div ref={staplar} className="space-y-3.5">
      {personer.map((p, i) => (
        <div key={p.id} className="space-y-1.5">
          <div className="flex justify-between gap-3 text-sm">
            <span className="min-w-0 break-words">{p.namn}</span>
            <span className="shrink-0 text-right font-semibold tabular-nums">{p.startG === 0 && p.saknas > 0 ? vikterSaknas(p.saknas) : viktMedLuckor(p.startG, p.saknas, formateraVikt)}</span>
          </div>
          <Framsteg varde={syns && tyngst > 0 ? p.startG / tyngst : 0} etikett={`Startvikt för ${p.namn}`} fargKlass={['bg-primary', 'bg-illustration', 'bg-illustration/50'][Math.min(i, 2)]} />
          {p.gransKg != null && overGrans(p.startG, p.gransKg) > 0 && (
            <p className="text-sm font-medium text-accent-strong">
              {matnot || p.saknas > 0 ? 'Minst ' : ''}
              {formateraVikt(overGrans(p.startG, p.gransKg))} över maxvikten på {formateraVikt(p.gransKg * 1000)}
            </p>
          )}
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
