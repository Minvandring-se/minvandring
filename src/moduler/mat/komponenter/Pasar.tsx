import { ChevronDown, PackagePlus, Star } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { Kostfilterval } from '@/moduler/mat/komponenter/Kostfilterval'
import { LaggISkafferi } from '@/moduler/mat/komponenter/LaggISkafferi'
import { PasNamn } from '@/moduler/mat/komponenter/PasNamn'
import { Button } from '@/components/ui/button'
import { SokFalt } from '@/components/ui/sokfalt'
import { useMatkatalog } from '@/moduler/mat/hookar/useMatplan'
import { egnaBehov, filterForGruppen, passarFilter, TOMT_FILTER, varningar, type Behov, type Kostfilter } from '@/moduler/mat/logik/kost'
import { filterknappText, formateraKcal, kcalPer100g, namnUnder, PASAR_TILL, pasdetaljer, paseMatchar, pasnamn, svensktNamn } from '@/moduler/mat/logik/mat'
import type { Tillagt } from '@/moduler/mat/hookar/useSkafferi'
import { bokadText, skafferietForst, type Utgang } from '@/moduler/mat/logik/skafferi'
import type { Maltid, Matprodukt } from '@/lib/typer'
import { formateraVikt } from '@/lib/viktformat'
import { cn } from '@/lib/utils'

// Påsarna i katalogen med sökning och kostfilter, för sidan Skafferi. Typerna för ens eget skafferi används också av Lägg till.

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/** Ens egna favoriter, påsarna man har hemma och de man använt senast, som visas innan man söker. Andras skafferier hämtas aldrig. */
export interface EgetSkafferi {
  favoriter: ReadonlySet<string>
  /** Lediga påsar hemma: utan påsar vars bäst-före har passerat och utan dem som går till turer före den här. */
  hemma: ReadonlyMap<string, number>
  /** Påsar hemma som går till turer före den här. */
  bokade: ReadonlyMap<string, number>
  /** Påsarna man använt senast, den här turens först. */
  senast: readonly string[]
  /** Påsar hemma som har gått ut eller går ut före turens första dag. De går att välja, men märks. */
  utgang?: ReadonlyMap<string, Utgang>
}

/** Lägger påsar i ens skafferi och svarar med vad man har hemma efteråt, eller null när det inte gick. */
export type LaggISkafferiFn = (pase: Matprodukt, antal: number, bastFore: string | null) => Promise<Tillagt | null>


/**
 * Påsarna i katalogen. Sökfältet står först. Innan man söker visas bara det man har hemma, favoriterna och de påsar
 * man använt senast. Sökningen filtreras efter gruppens kostbehov och måltiden, och filtren är hopfällda.
 */
export function Pasar({
  maltid = null,
  forstaSok = '',
  behov,
  skafferi,
  valjer,
  laggISkafferi,
  onValj,
}: {
  /** Måltiden som påsarna filtreras på. null: alla måltider, till exempel i Skafferi. */
  maltid?: Maltid | null
  /** Det som står i sökfältet från början. */
  forstaSok?: string
  laggISkafferi?: LaggISkafferiFn
  behov: readonly Behov[]
  skafferi: EgetSkafferi
  valjer: boolean
  onValj: (p: Matprodukt) => void
}) {
  const id = useId()
  const { katalog, forsokIgen } = useMatkatalog()
  const [sok, setSok] = useState(forstaSok)
  const [filter, setFilter] = useState<Kostfilter>(() => filterForGruppen(behov))
  const [allaMaltider, setAllaMaltider] = useState(false)
  const [visaFilter, setVisaFilter] = useState(false)
  const s = sok.trim().toLowerCase()

  // Filtret och måltiden gäller både sökningen och listorna innan man söker (Hemma, Favoriter och Senast använda).
  const passar = useMemo(
    () => (p: Matprodukt) => (allaMaltider || maltid === null || PASAR_TILL[maltid].includes(p.maltid)) && passarFilter(p, filter),
    [allaMaltider, maltid, filter],
  )
  const traffar = useMemo(() => {
    if (!Array.isArray(katalog) || !s) return []
    return skafferietForst(
      katalog.filter((p) => passar(p) && paseMatchar(p, s)),
      skafferi.favoriter,
      skafferi.hemma,
    )
  }, [katalog, s, passar, skafferi])

  const egna = useMemo(() => (Array.isArray(katalog) ? egnaListor(katalog.filter(passar), skafferi) : []), [katalog, passar, skafferi])
  const allaEgna = useMemo(() => (Array.isArray(katalog) ? egnaListor(katalog, skafferi) : []), [katalog, skafferi])
  // Påsar som passar sökningen, eller står i de egna listorna, men döljs av filtret eller måltiden, så att listan kan säga det.
  const dolda = !Array.isArray(katalog)
    ? 0
    : s
      ? katalog.filter((p) => paseMatchar(p, s)).length - traffar.length
      : antalPasar(allaEgna) - antalPasar(egna)
  const visaAlla = (
    <Button
      variant="outline"
      onClick={() => {
        setFilter(TOMT_FILTER)
        setAllaMaltider(true)
      }}
    >
      Visa alla
    </Button>
  )

  if (katalog === null) return <Listladdar text="Hämtar katalogen" />
  if (katalog === 'fel') return <Laddfel vad="katalogen" onForsokIgen={forsokIgen} />
  if (katalog.length === 0) return <TomtLage kompakt text="Det finns inga påsar i katalogen än. Lägg till en egen rätt i stället." />

  const rad = (p: Matprodukt) => (
    <Pasrad
      key={p.id}
      pase={p}
      behov={behov}
      favorit={skafferi.favoriter.has(p.id)}
      hemma={skafferi.hemma.get(p.id) ?? 0}
      bokat={skafferi.bokade.get(p.id) ?? 0}
      utgang={skafferi.utgang?.get(p.id) ?? null}
      valjer={valjer}
      laggISkafferi={laggISkafferi}
      onValj={() => onValj(p)}
    />
  )

  return (
    <div className="space-y-4">
      <SokFalt etikett="Sök bland påsarna" varde={sok} onAndra={setSok} placeholder="Märke eller namn" />

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <button
          type="button"
          aria-expanded={visaFilter}
          aria-controls={`${id}-filter`}
          onClick={() => setVisaFilter((v) => !v)}
          className={cn('inline-flex min-h-11 min-w-0 items-center gap-1.5 text-left text-sm font-medium text-primary transition-colors hover:text-primary-hover hover:underline underline-offset-4', fokus)}
        >
          <span className="min-w-0 break-words">{filterknappText(maltid, allaMaltider, filter)}</span>
          <ChevronDown className={cn('size-4 shrink-0 transition-transform', visaFilter && 'rotate-180')} aria-hidden />
        </button>
        <Link to="/matplanering/katalog" className={cn('inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4 transition-colors hover:text-primary-hover', fokus)}>
          Utforska Matkatalogen
        </Link>
      </div>

      <div id={`${id}-filter`} hidden={!visaFilter} className="space-y-3 rounded-ruta bg-muted/60 p-3">
        <Kostfilterval filter={filter} onAndra={setFilter} />
        {behov.length > 0 && <p className="text-sm text-muted-foreground">Filtret följer gruppens kostbehov. Okänt räknas inte som att påsen passar.</p>}
        {egnaBehov(behov) && <p className="text-sm text-muted-foreground">{egnaBehov(behov)}</p>}
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" checked={allaMaltider} onChange={(e) => setAllaMaltider(e.target.checked)} className="size-5 accent-primary" />
          Visa påsar för alla måltider
        </label>
      </div>

      {s ? (
        <>
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {traffar.length === 0 ? 'Ingen påse passar sökningen och filtret.' : traffar.length === 1 ? 'En påse' : `${traffar.length} påsar`}
            {dolda > 0 && `${traffar.length === 0 ? ' ' : '. '}${dolda === 1 ? 'En påse' : `${dolda} påsar`}${traffar.length === 0 ? '' : ' till'} döljs av filtret.`}
          </p>
          {dolda > 0 && visaAlla}
          <ul className="divide-y divide-border">{traffar.map(rad)}</ul>
        </>
      ) : (
        <>
          {egna.length === 0 && dolda === 0 && (
            <p className="text-sm text-muted-foreground">Sök på märke eller namn. Påsar du har hemma, dina favoriter och påsar du använt i dina turer visas här.</p>
          )}
          {egna.map((lista, i) => (
            <section key={lista.rubrik} aria-labelledby={`${id}-lista-${i}`} className="space-y-1">
              <h3 id={`${id}-lista-${i}`} className="font-sans text-sm font-semibold">
                {lista.rubrik}
              </h3>
              <ul className="divide-y divide-border">{lista.pasar.map(rad)}</ul>
            </section>
          ))}
          {dolda > 0 && (
            <>
              <p aria-live="polite" className="text-sm text-muted-foreground">
                {dolda === 1 ? 'En av dina påsar' : `${dolda} av dina påsar`} döljs av filtret.
              </p>
              {visaAlla}
            </>
          )}
        </>
      )}
    </div>
  )
}

function antalPasar(listor: readonly { pasar: readonly Matprodukt[] }[]): number {
  return listor.reduce((n, l) => n + l.pasar.length, 0)
}

/** Listorna innan man söker: Hemma, Favoriter och Senast använda. Varje påse står i den första lista den hör till. */
function egnaListor(katalog: readonly Matprodukt[], skafferi: EgetSkafferi): { rubrik: string; pasar: Matprodukt[] }[] {
  const perId = new Map(katalog.map((p) => [p.id, p]))
  const namn = (i: string) => (perId.has(i) ? pasnamn(perId.get(i)!) : '')
  const visade = new Set<string>()
  const lista = (rubrik: string, ids: Iterable<string>) => {
    const pasar = [...ids].filter((i) => !visade.has(i) && perId.has(i)).map((i) => perId.get(i)!)
    for (const p of pasar) visade.add(p.id)
    return { rubrik, pasar }
  }
  const iNamnordning = (ids: Iterable<string>) => [...ids].sort((a, b) => namn(a).localeCompare(namn(b), 'sv'))
  return [lista('Hemma', iNamnordning(skafferi.hemma.keys())), lista('Favoriter', iNamnordning(skafferi.favoriter)), lista('Senast använda', skafferi.senast)].filter(
    (l) => l.pasar.length > 0,
  )
}

function Pasrad({
  pase,
  behov,
  favorit,
  hemma,
  bokat,
  utgang,
  valjer,
  laggISkafferi,
  onValj,
}: {
  pase: Matprodukt
  behov: readonly Behov[]
  favorit: boolean
  /** Lediga påsar hemma, utan dem som går till turer före den här. */
  hemma: number
  /** Påsar hemma som går till turer före den här. */
  bokat: number
  /** Påsen hemma har gått ut eller går ut före turen. */
  utgang: Utgang | null
  valjer: boolean
  laggISkafferi?: LaggISkafferiFn
  onValj: () => void
}) {
  const [skafferiOppet, setSkafferiOppet] = useState(false)
  const bokatText = bokadText(bokat)
  const lista = varningar(pase, behov)
  const per100 = kcalPer100g(pase.kcal, pase.vikt_torr_g)
  return (
    <li className="space-y-2 py-1">
      <div className="flex items-start gap-1">
        <button type="button" disabled={valjer} onClick={onValj} className={cn('min-w-0 flex-1 space-y-1 rounded-md px-2 py-2.5 text-left hover:bg-muted disabled:opacity-60', fokus)}>
          <span className="flex items-start gap-2">
            <PasNamn marke={pase.marke} namn={svensktNamn(pase)} ettAnnat={namnUnder(pase)} className="flex-1" namnKlass="font-medium" />
            {favorit && <Star className="mt-0.5 size-4 shrink-0 fill-primary text-primary" aria-label="Favorit" role="img" />}
          </span>
          {hemma > 0 && <span className="block text-sm font-medium text-primary">Du har {hemma} hemma</span>}
          {utgang && <span className="block text-sm font-medium text-accent-strong">{utgang === 'gatt_ut' ? 'Har gått ut' : 'Går ut före turen'}</span>}
          {bokatText && <span className="block text-sm text-muted-foreground">{bokatText}</span>}
          <span className="block text-sm tabular-nums">
            {formateraVikt(pase.vikt_torr_g)}, {formateraKcal(pase.kcal)}
            {per100 !== null && `, ${per100} kcal per 100 g`}
            {pase.portioner > 1 && `, ${pase.portioner} portioner`}
          </span>
          <span className="block text-sm text-muted-foreground">{pasdetaljer(pase).join('. ')}</span>
          {lista.map((v) => (
            <span key={v.text} className={cn('block text-sm', v.okand ? 'text-muted-foreground' : 'font-medium text-accent-strong')}>
              {v.text}
            </span>
          ))}
        </button>
        {laggISkafferi && (
          <Button
            variant="ghost"
            size="ikon"
            id={`lagg-i-skafferiet-${pase.id}`}
            aria-expanded={skafferiOppet}
            aria-label={`Lägg ${pasnamn(pase)} i skafferiet`}
            onClick={() => setSkafferiOppet((o) => !o)}
          >
            <PackagePlus className="size-5" aria-hidden />
          </Button>
        )}
      </div>
      {laggISkafferi && skafferiOppet && (
        <LaggISkafferi namn={pasnamn(pase)} hemma={hemma} onSpara={(antal, bastFore) => laggISkafferi(pase, antal, bastFore)} onKlar={() => {
            setSkafferiOppet(false)
            document.getElementById(`lagg-i-skafferiet-${pase.id}`)?.focus()
          }} />
      )}
    </li>
  )
}

/** Laddläget för en lista i panelen: några rader i listans form. */
function Listladdar({ text }: { text: string }) {
  return (
    <Laddar text={text} className="space-y-3">
      <Skelett className="h-14 rounded-lg" />
      <Skelett className="h-14 rounded-lg" />
      <Skelett className="h-14 rounded-lg" />
    </Laddar>
  )
}
