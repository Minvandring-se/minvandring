import { BookmarkPlus, ChevronDown, PackagePlus, Pencil, Star } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { EgenRattFormular } from '@/moduler/mat/komponenter/EgenRattFormular'
import { Kostfilterval } from '@/moduler/mat/komponenter/Kostfilterval'
import { LaggISkafferi } from '@/moduler/mat/komponenter/LaggISkafferi'
import { PasNamn } from '@/moduler/mat/komponenter/PasNamn'
import { FleraDagar } from '@/moduler/mat/komponenter/FleraDagar'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { useMatkatalog } from '@/moduler/mat/hookar/useMatplan'
import type { Receptlage } from '@/moduler/mat/hookar/useRecept'
import { useReceptkatalog } from '@/moduler/mat/hookar/useReceptkatalog'
import { Receptbrickor } from '@/moduler/mat/komponenter/Receptbrickor'
import { receptPerPortion, type Katalogrecept } from '@/moduler/mat/logik/receptkatalog'
import { formateraVikt } from '@/lib/viktformat'
import { filterForGruppen, passarFilter, TOMT_FILTER, varningar, type Behov, type Kostfilter } from '@/moduler/mat/logik/kost'
import { filterknappText, formateraKcal, namnUnder, svensktNamn, kcalPer100g, naringForRader, PASAR_TILL, pasdetaljer, paseMatchar, pasnamn, portionText, type Matdag, type Naring, type TolkadIngrediens } from '@/moduler/mat/logik/mat'
import { rattTillRader, receptMedNamn, receptTillRader } from '@/moduler/mat/logik/recept'
import { bokadText, datumrad, skafferietForst, type Utgang } from '@/moduler/mat/logik/skafferi'
import { portionertext } from '@/moduler/mat/logik/skafferiratter'
import type { Ingrediens, Maltid, Matprodukt, Ratt, Recept, Skafferiratt, Vara } from '@/lib/typer'
import { SokFalt } from '@/components/ui/sokfalt'
import { cn } from '@/lib/utils'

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

/** Lägger påsar i ens skafferi och svarar med raden som den blev, eller null när det inte gick. */
export type LaggISkafferiFn = (pase: Matprodukt, antal: number, bastFore: string | null) => Promise<{ antal: number; bast_fore: string | null } | null>

const TOMT_SKAFFERI: EgetSkafferi = { favoriter: new Set(), hemma: new Map(), bokade: new Map(), senast: [] }

type Vy = { typ: 'lista' } | { typ: 'ny' } | { typ: 'andra'; ratt: Ratt }

type Flik = 'pasar' | 'egna' | 'recept'

const FLIKAR: readonly (readonly [Flik, string])[] = [
  ['pasar', 'Påsar'],
  ['egna', 'Egna rätter'],
  ['recept', 'Recept'],
]

/**
 * Panelen där man väljer en rätt till en måltid: en påse ur matkatalogen, en av turens egna rätter eller ett av
 * ens recept, som kopieras till turen. Påsarna är förfiltrerade efter gruppens kostbehov, och filtret går att ändra.
 */
export function ValjRatt({
  rubrik,
  maltid,
  ratter,
  perPortion,
  ingredienser,
  varor,
  behov,
  skafferi = TOMT_SKAFFERI,
  recept = [],
  dagar = [],
  startdag,
  finnsRedan = () => null,
  laggISkafferi,
  ratterHemma = [],
  jamforMed,
  onValjHemma,
  onValjPase,
  onValjRecept,
  onValjKatalogrecept,
  onSparaSomRecept,
  onValjRatt,
  onSparaRatt,
  onTaBortRatt,
  onStang,
  forstaSok = '',
}: {
  /** Sökordet från fältet Lägg till i den öppnade måltiden. */
  forstaSok?: string
  /** Till exempel "Frukost, dag 2". */
  rubrik: string
  maltid: Maltid
  ratter: readonly Ratt[]
  perPortion: ReadonlyMap<string, Naring>
  ingredienser: readonly Ingrediens[]
  varor: readonly Vara[]
  behov: readonly Behov[]
  skafferi?: EgetSkafferi
  /** Ens egna recept. */
  recept?: Receptlage
  /** Turens dagar, för Samma på fler dagar. */
  dagar?: readonly Matdag[]
  /** Dagen man öppnade Välj rätt från (dagnyckel). Den är alltid vald. */
  startdag: number
  /**
   * Frågan när rätten redan ligger i samma måltid på någon av de valda dagarna, till exempel "Finns redan på frukost
   * dag 2. Lägg till ändå?" Samma rätt en annan dag ger ingen fråga.
   */
  finnsRedan?: (rattId: string, dagar: readonly number[]) => string | null
  /** Lägger en påse i ens skafferi, från raden i listan. */
  laggISkafferi?: LaggISkafferiFn
  /** Ens egna rätter hemma vars bäst före inte har passerat vid turens första dag. */
  ratterHemma?: readonly Skafferiratt[]
  /** Datumet som bäst före jämförs med, för datumraden. */
  jamforMed?: string
  /** Lägger en rätt hemma i måltiden som en egen rätt utan ingredienser, som man bär själv. */
  onValjHemma?: (r: Skafferiratt) => Promise<boolean>
  onValjPase: (p: Matprodukt, dagar: readonly number[]) => Promise<boolean>
  /** Kopierar receptet till turen, eller använder en rätt med samma ingredienser, och lägger det i måltiden. */
  onValjRecept?: (r: Recept, dagar: readonly number[]) => Promise<boolean>
  /** Kopierar ett av MinVandrings recept till turen, eller använder en rätt med samma ingredienser, och lägger det i måltiden. */
  onValjKatalogrecept?: (r: Katalogrecept, dagar: readonly number[]) => Promise<boolean>
  /** Sparar en egen rätt i turen som recept, eller uppdaterar receptet med samma namn. */
  onSparaSomRecept?: (namn: string, rader: TolkadIngrediens[]) => Promise<boolean>
  onValjRatt: (rattId: string, dagar: readonly number[]) => Promise<boolean>
  /** Sparar en ny eller ändrad egen rätt. En ny läggs också i måltiden, på de valda dagarna. */
  onSparaRatt: (rattId: string | null, namn: string, rader: TolkadIngrediens[], dagar: readonly number[]) => Promise<boolean>
  /** Tar bort en egen rätt ur turen. */
  onTaBortRatt: (rattId: string) => Promise<boolean>
  onStang: () => void
}) {
  const id = useId()
  const [flik, setFlik] = useState<Flik>('pasar')
  const [vy, setVy] = useState<Vy>({ typ: 'lista' })
  // Knappen som öppnade Välj rätt (Lägg till i måltiden). Fokus går dit när Välj rätt stängs, också efter ett formulär.
  const [oppnare] = useState(() => (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement ? document.activeElement : null))
  // Formuläret man kom tillbaka från: 'ny' eller rättens id. Knappen som öppnade det får fokus i listan.
  const [tillbakaFran, setTillbakaFran] = useState<string | null>(null)
  // Har knappen ritats om under tiden (en tom ruta som fick en rätt) hittas den nya med samma id.
  const aterfokus = () => (oppnare && !oppnare.isConnected && oppnare.id ? document.getElementById(oppnare.id) : oppnare)
  const [fel, setFel] = useState(false)
  const [valjer, setValjer] = useState(false)
  const [fraga, setFraga] = useState<{ text: string; gor: () => Promise<boolean> } | null>(null)
  // Dagarna rätten läggs på: alltid startdagen, och fler med Samma på fler dagar.
  const [valda, setValda] = useState<number[]>([startdag])

  /** Lägger till, men frågar först om rätten redan ligger i samma måltid på någon av de valda dagarna. */
  async function valj(gor: () => Promise<boolean>, rattId?: string) {
    const text = rattId ? finnsRedan(rattId, valda) : null
    if (text) setFraga({ text, gor })
    else await laggTill(gor)
  }

  async function laggTill(gor: () => Promise<boolean>) {
    setFraga(null)
    setFel(false)
    setValjer(true)
    const ok = await gor()
    setValjer(false)
    if (!ok) setFel(true)
  }

  const egna = ratter.filter((r) => !r.matprodukt_id)

  if (vy.typ !== 'lista') {
    const ratt = vy.typ === 'andra' ? vy.ratt : null
    const forsta = ratt ? { namn: ratt.namn, rader: rattTillRader(ratt.id, ingredienser, varor) } : undefined
    // Krysset, Esc och Avbryt går alla tillbaka till listan, så att Välj rätt inte stängs mitt i.
    const tillListan = () => {
      setTillbakaFran(ratt?.id ?? 'ny')
      setVy({ typ: 'lista' })
    }
    return (
        <EgenRattFormular
          ram={(falt, knappar) => (
            <Panel
              mitten
              etikett={ratt ? `Ändra ${ratt.namn}` : 'Ny egen rätt'}
              aterfokus={aterfokus}
              onStang={tillListan}
              rubrik={<h2 className="text-2xl">{ratt ? 'Ändra rätten' : 'Ny egen rätt'}</h2>}
              fot={knappar}
            >
              {ratt && forsta && forsta.rader.length > 0 && onSparaSomRecept && (
                <SparaSomRecept
                  key={ratt.id}
                  namn={forsta.namn}
                  finns={Array.isArray(recept) && !!receptMedNamn(recept, forsta.namn)}
                  onSpara={() => onSparaSomRecept(forsta.namn, forsta.rader)}
                />
              )}
              {falt}
            </Panel>
          )}
          ny={!ratt}
          forsta={forsta}
          varor={varor}
          onAvbryt={tillListan}
          onTaBort={
            ratt
              ? async () => {
                  const ok = await onTaBortRatt(ratt.id)
                  if (ok) {
                    setTillbakaFran('ny')
                    setVy({ typ: 'lista' })
                  }
                  return ok
                }
              : undefined
          }
          onSpara={async (namn, rader) => {
            const ok = await onSparaRatt(ratt?.id ?? null, namn, rader, valda)
            if (ok && ratt) tillListan()
            return ok
          }}
        />
    )
  }

  return (
    <Panel
      mitten
      fot={
        fraga && (
          <div className="space-y-2">
            <p id={`${id}-fraga`} role="status" className="text-sm font-medium">
              {fraga.text}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button autoFocus aria-describedby={`${id}-fraga`} disabled={valjer} onClick={() => laggTill(fraga.gor)}>
                Lägg till ändå
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setFraga(null)
                  // Knapparna försvinner, så fokus går tillbaka till den valda fliken.
                  document.getElementById(`${id}-flik-${flik}`)?.focus()
                }}
              >
                Avbryt
              </Button>
            </div>
          </div>
        )
      }
      etikett={`Välj rätt till ${rubrik.toLowerCase()}`}
      aterfokus={aterfokus}
      onStang={onStang}
      rubrik={
        <div className="space-y-1">
          <h2 className="text-2xl">Välj rätt</h2>
          <p className="text-sm text-muted-foreground">{rubrik}</p>
        </div>
      }
    >
      <div className="space-y-4">
        <FleraDagar dagar={dagar} maltid={maltid} startdag={startdag} valda={valda} onAndra={setValda} />
        <div role="tablist" aria-label="Typ av rätt" className="flex gap-2">
          {FLIKAR.map(([varde, text], i) => (
            <button
              key={varde}
              type="button"
              role="tab"
              id={`${id}-flik-${varde}`}
              aria-selected={flik === varde}
              aria-controls={`${id}-innehall`}
              tabIndex={flik === varde ? 0 : -1}
              onClick={() => setFlik(varde)}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
                e.preventDefault()
                const annan = FLIKAR[(i + (e.key === 'ArrowRight' ? 1 : FLIKAR.length - 1)) % FLIKAR.length][0]
                setFlik(annan)
                document.getElementById(`${id}-flik-${annan}`)?.focus()
              }}
              className={cn(
                'h-11 rounded-full border px-5 text-sm font-medium transition-colors',
                fokus,
                flik === varde ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-muted',
              )}
            >
              {text}
            </button>
          ))}
        </div>

        {fel && (
          <p role="alert" className="text-sm text-destructive">
            Det gick inte att lägga till rätten. Kontrollera uppkopplingen och försök igen.
          </p>
        )}

        <div id={`${id}-innehall`} role="tabpanel" aria-labelledby={`${id}-flik-${flik}`}>
          {flik === 'pasar' ? (
            <Pasar
              maltid={maltid}
              forstaSok={forstaSok}
              behov={behov}
              skafferi={skafferi}
              valjer={valjer}
              laggISkafferi={laggISkafferi}
              onValj={(p) => valj(() => onValjPase(p, valda), ratter.find((r) => r.matprodukt_id === p.id)?.id)}
            />
          ) : flik === 'recept' ? (
            <Receptlista
              recept={recept}
              valjer={valjer}
              onValj={(x) => onValjRecept && valj(() => onValjRecept(x, valda))}
              onValjKatalog={onValjKatalogrecept && ((x) => valj(() => onValjKatalogrecept(x, valda)))}
            />
          ) : (
            <div className="space-y-4">
              <Button variant="outline" data-autofokus={tillbakaFran === 'ny' || undefined} onClick={() => setVy({ typ: 'ny' })}>
                Ny egen rätt
              </Button>
              {onValjHemma && ratterHemma.length > 0 && (
                <div className="space-y-1">
                  <h3 className="text-sm font-medium">Hemma i ditt skafferi</h3>
                  <p className="text-sm text-muted-foreground">Du bär rätten själv, och den hamnar inte i inköpslistan.</p>
                  <ul className="divide-y divide-border">
                    {ratterHemma.map((r) => {
                      const datum = jamforMed ? datumrad(r.bast_fore, jamforMed) : null
                      return (
                        <li key={r.id} className="py-1">
                          <button type="button" disabled={valjer} onClick={() => valj(() => onValjHemma(r))} className={cn('min-h-11 w-full rounded-md px-2 py-2 text-left hover:bg-muted', fokus)}>
                            <span className="block font-medium break-words">{r.namn}</span>
                            <span className="block text-sm text-muted-foreground tabular-nums">{[`${portionertext(r.portioner)} hemma`, datum?.text].filter(Boolean).join(', ')}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                  {egna.length > 0 && <h3 className="pt-3 text-sm font-medium">Turens egna rätter</h3>}
                </div>
              )}
              {behov.length > 0 && (
                <p className="text-sm text-muted-foreground">Egna rätter kontrolleras mot kostbehoven för ingredienser som du väljer bland förslagen. En butiksvara är helt känd. Ett livsmedel ger varningar för sitt innehåll men visar aldrig att det passar. Andra ingredienser räknas som okända.</p>
              )}
              {egna.length === 0 ? (
                <p className="text-muted-foreground">Turen har inga egna rätter än.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {egna.map((r) => {
                    const portion = perPortion.get(r.id)
                    return (
                      <li key={r.id} className="flex items-center gap-2 py-1">
                        <button type="button" disabled={valjer} onClick={() => valj(() => onValjRatt(r.id, valda), r.id)} className={cn('min-h-11 min-w-0 flex-1 rounded-md px-2 py-2 text-left hover:bg-muted', fokus)}>
                          <span className="block font-medium break-words">{r.namn}</span>
                          {portion && <span className="block text-sm text-muted-foreground tabular-nums">{portionText(portion)}</span>}
                        </button>
                        <Button variant="ghost" size="ikon" aria-label={`Ändra ${r.namn}`} data-autofokus={tillbakaFran === r.id || undefined} onClick={() => setVy({ typ: 'andra', ratt: r })}>
                          <Pencil className="size-4" aria-hidden />
                        </Button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </Panel>
  )
}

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

/** Knappen som sparar en egen rätt i turen som recept på kontot. Det som är sparat i turen blir receptet. */
function SparaSomRecept({ namn, finns, onSpara }: { namn: string; finns: boolean; onSpara: () => Promise<boolean> }) {
  const [lage, setLage] = useState<'vilar' | 'sparar' | 'sparat' | 'fel'>('vilar')
  async function spara() {
    setLage('sparar')
    setLage((await onSpara()) ? 'sparat' : 'fel')
  }
  return (
    <div className="mb-5 space-y-2 rounded-md bg-muted p-3">
      <p className="text-sm">
        {finns ? `Du har redan ett recept som heter ${namn}. Det uppdateras med den här rättens ingredienser.` : 'Spara rätten som recept, så kan du lägga in den i andra turer.'}
      </p>
      <Button variant="outline" disabled={lage === 'sparar'} onClick={spara}>
        <BookmarkPlus className="size-4" aria-hidden />
        {finns ? 'Uppdatera receptet' : 'Spara som recept'}
      </Button>
      <p aria-live="polite" className="text-sm">
        {lage === 'sparat' && <span className="font-medium text-primary">Sparat i dina recept.</span>}
        {lage === 'fel' && <span className="text-destructive">Det gick inte att spara receptet. Kontrollera uppkopplingen och försök igen.</span>}
      </p>
    </div>
  )
}

/**
 * Ens recept och MinVandrings recept, med en gemensam sökning. Ett tryck kopierar receptet till turen och lägger det
 * i måltiden, på de valda dagarna.
 */
function Receptlista({
  recept,
  valjer,
  onValj,
  onValjKatalog,
}: {
  recept: Receptlage
  valjer: boolean
  onValj: (r: Recept) => void
  onValjKatalog?: (r: Katalogrecept) => void
}) {
  const id = useId()
  const [sok, setSok] = useState('')
  const katalog = useReceptkatalog()
  const s = sok.trim().toLowerCase()
  const egna = Array.isArray(recept) ? recept.filter((r) => !s || r.namn.toLowerCase().includes(s)) : []
  const minvandrings = onValjKatalog && Array.isArray(katalog) ? katalog.filter((r) => !s || r.namn.toLowerCase().includes(s)) : []
  const knapp = cn('min-h-11 w-full rounded-md px-2 py-2 text-left hover:bg-muted disabled:opacity-60', fokus)
  return (
    <div className="space-y-4">
      <SokFalt etikett="Sök bland recepten" varde={sok} onAndra={setSok} />
      <p className="text-sm text-muted-foreground">Receptet kopieras till turen. Ändras receptet senare ändras inte turen.</p>

      <section aria-labelledby={`${id}-egna`} className="space-y-1">
        <h3 id={`${id}-egna`} className="font-sans text-sm font-semibold">
          Dina recept
        </h3>
        {/* Recepten hämtas av turens mat. Panelen kan stängas och öppnas igen, så här finns ingen Försök igen. */}
        {recept === null ? (
          <Listladdar text="Hämtar dina recept" />
        ) : recept === 'fel' ? (
          <Laddfel vad="dina recept" />
        ) : recept.length === 0 ? (
          <p className="text-sm text-muted-foreground">Du har inga egna recept än. Skapa ett under Matplanering och Recept, eller spara en egen rätt som recept.</p>
        ) : egna.length === 0 ? (
          <p className="text-sm text-muted-foreground">Inget av dina recept passar sökningen.</p>
        ) : (
          <ul className="divide-y divide-border">
            {egna.map((r) => (
              <li key={r.id} className="py-1">
                <button type="button" disabled={valjer} onClick={() => onValj(r)} className={knapp}>
                  <span className="block font-medium break-words">{r.namn}</span>
                  <span className="block text-sm text-muted-foreground tabular-nums">{portionText(naringForRader(receptTillRader(r)))}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {onValjKatalog && (
        <section aria-labelledby={`${id}-minvandrings`} className="space-y-1">
          <h3 id={`${id}-minvandrings`} className="font-sans text-sm font-semibold">
            MinVandrings recept
          </h3>
          {katalog === null ? (
            <Listladdar text="Hämtar MinVandrings recept" />
          ) : katalog === 'fel' ? (
            <Laddfel vad="MinVandrings recept" />
          ) : minvandrings.length === 0 ? (
            <p className="text-sm text-muted-foreground">Inget av MinVandrings recept passar sökningen.</p>
          ) : (
            <ul className="divide-y divide-border">
              {minvandrings.map((r) => (
                <li key={r.id} className="py-1">
                  <button type="button" disabled={valjer} onClick={() => onValjKatalog(r)} className={cn(knapp, 'space-y-1.5')}>
                    <span className="block font-medium break-words">{r.namn}</span>
                    <span className="block text-sm text-muted-foreground tabular-nums">{portionText(naringForRader(receptPerPortion(r)))}</span>
                    <Receptbrickor recept={r} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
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
