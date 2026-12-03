import { ArrowLeft, BookmarkPlus, Pencil, Plus, Star } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { SokFalt } from '@/components/ui/sokfalt'
import { EgenRattFormular } from '@/moduler/mat/komponenter/EgenRattFormular'
import { FleraDagar } from '@/moduler/mat/komponenter/FleraDagar'
import { PasNamn } from '@/moduler/mat/komponenter/PasNamn'
import type { EgetSkafferi } from '@/moduler/mat/komponenter/Pasar'
import { Receptbrickor } from '@/moduler/mat/komponenter/Receptbrickor'
import { VemAterOchBar, type Person } from '@/moduler/mat/komponenter/VemAterOchBar'
import { useMatkatalog } from '@/moduler/mat/hookar/useMatplan'
import type { Receptlage } from '@/moduler/mat/hookar/useRecept'
import { useReceptkatalog } from '@/moduler/mat/hookar/useReceptkatalog'
import type { Behov } from '@/moduler/mat/logik/kost'
import { forslag, forslagUtanSok, passarInteText, portionstext, type Forslag } from '@/moduler/mat/logik/laggtill'
import { formateraKcal, namnUnder, naringForRader, portionText, svensktNamn, type Matdag, type Naring, type TolkadIngrediens } from '@/moduler/mat/logik/mat'
import { rattTillRader, receptMedNamn, receptTillRader } from '@/moduler/mat/logik/recept'
import { receptPerPortion } from '@/moduler/mat/logik/receptkatalog'
import { bokadText, datumrad } from '@/moduler/mat/logik/skafferi'
import { portionertext } from '@/moduler/mat/logik/skafferiratter'
import type { Ingrediens, Maltid, Ratt, Skafferiratt, Vara } from '@/lib/typer'
import { formateraVikt } from '@/lib/viktformat'
import { cn } from '@/lib/utils'

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
/** Så många förslag visas först när man har skrivit något. Visa fler ger lika många till. */
const SIDA = 12

/** Vem som äter och bär den nya raden. Tom lista med ätare: alla äter. */
export interface Vem {
  barsAv: string | null
  atare: string[]
}

type Vy = { typ: 'sok' } | { typ: 'vem'; val: Forslag } | { typ: 'ingredienser'; namn: string } | { typ: 'andra'; ratt: Ratt }

/** Det valda förslagets namn, som det står överst i steg 2. */
function valnamn(f: Forslag): string {
  switch (f.typ) {
    case 'fritext':
      return f.namn
    case 'pase':
      return svensktNamn(f.pase)
    case 'hemma':
    case 'egen':
      return f.ratt.namn
    case 'recept':
    case 'katalogrecept':
      return f.recept.namn
  }
}

/** Vad det valda är, under namnet i steg 2. */
function valtyp(f: Forslag): string {
  switch (f.typ) {
    case 'fritext':
      return 'Egen rätt, utan ingredienser'
    case 'hemma':
      return 'Egen rätt hemma i ditt skafferi'
    case 'egen':
      return 'Egen rätt i turen'
    case 'pase':
      return `${f.pase.marke}, påse`
    case 'recept':
      return 'Ditt recept. Det kopieras till turen.'
    case 'katalogrecept':
      return 'MinVandrings recept. Det kopieras till turen.'
  }
}

/**
 * Lägg till i en måltid. Steg 1: fältet "Vad blir det?" med förslag under, och det man har skrivit alltid först som en
 * egen rätt. Steg 2: vem som äter (alla förvalda), vem som bär (man själv förvald), samma på fler dagar och, för en ny
 * egen rätt, ingredienser för inköpslistan. Den som visar panelen sparar.
 */
export function LaggTill({
  maltid,
  maltidsnamn,
  plats,
  forstaSok = '',
  ratter,
  perPortion,
  ingredienser,
  varor,
  behov,
  skafferi,
  recept,
  ratterHemma,
  jamforMed,
  dagar,
  startdag,
  personer,
  farger,
  jag,
  finnsRedan,
  onLaggTill,
  onSparaRatt,
  onTaBortRatt,
  onSparaSomRecept,
  onStang,
}: {
  maltid: Maltid
  /** "lunch", för rubriken Lägg till lunch. */
  maltidsnamn: string
  /** "Dag 2, lördag 5 dec". */
  plats: string
  forstaSok?: string
  ratter: readonly Ratt[]
  perPortion: ReadonlyMap<string, Naring>
  ingredienser: readonly Ingrediens[]
  varor: readonly Vara[]
  /** Gruppens kostbehov, med namn. */
  behov: readonly Behov[]
  skafferi: EgetSkafferi
  recept: Receptlage
  ratterHemma: readonly Skafferiratt[]
  /** Datumet som bäst före jämförs med. */
  jamforMed: string
  dagar: readonly Matdag[]
  /** Dagen man öppnade från (dagnyckel). Den är alltid vald. */
  startdag: number
  personer: readonly Person[]
  farger: ReadonlyMap<string, string>
  /** Den inloggades rad i turen, förvald som bärare. */
  jag: string | null
  /** "Finns redan på frukost dag 2. Lägg till ändå?" när det valda redan ligger i måltiden någon av dagarna. */
  finnsRedan: (val: Forslag, dagar: readonly number[]) => string | null
  /** Lägger det valda i måltiden. rader är ingredienserna för en ny egen rätt. Svarar om det gick. */
  onLaggTill: (val: Forslag, vem: Vem, dagar: readonly number[], rader: TolkadIngrediens[]) => Promise<boolean>
  /** Sparar en ändrad egen rätt. */
  onSparaRatt: (rattId: string, namn: string, rader: TolkadIngrediens[]) => Promise<boolean>
  onTaBortRatt: (rattId: string) => Promise<boolean>
  onSparaSomRecept?: (namn: string, rader: TolkadIngrediens[]) => Promise<boolean>
  onStang: () => void
}) {
  const id = useId()
  const { katalog, forsokIgen } = useMatkatalog()
  const receptkatalog = useReceptkatalog()
  const [vy, setVy] = useState<Vy>({ typ: 'sok' })
  const [sok, setSok] = useState(forstaSok)
  const [antal, setAntal] = useState(SIDA)
  // Knappen som öppnade panelen. Fokus går dit när panelen stängs.
  const [oppnare] = useState(() => (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement ? document.activeElement : null))
  const aterfokus = () => (oppnare && !oppnare.isConnected && oppnare.id ? document.getElementById(oppnare.id) : oppnare)

  // Steg 2.
  const [atare, setAtare] = useState<Set<string>>(() => new Set(personer.map((p) => p.id)))
  const [barare, setBarare] = useState<string | null>(jag)
  const [valda, setValda] = useState<number[]>([startdag])
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState<string | null>(null)
  const [fraga, setFraga] = useState<string | null>(null)
  const rubrikRef = useRef<HTMLHeadingElement>(null)

  const kallor = useMemo(
    () => ({
      pasar: Array.isArray(katalog) ? katalog : [],
      ratter,
      recept: Array.isArray(recept) ? recept : [],
      katalogrecept: Array.isArray(receptkatalog) ? receptkatalog : [],
      ratterHemma,
      hemma: skafferi.hemma,
      favoriter: skafferi.favoriter,
      senast: skafferi.senast,
      behov,
      maltid,
    }),
    [katalog, ratter, recept, receptkatalog, ratterHemma, skafferi, behov, maltid],
  )
  const traffar = useMemo(() => forslag(sok, kallor), [sok, kallor])
  const grupper = useMemo(() => forslagUtanSok(kallor), [kallor])

  // Steg 2 får fokus på rubriken, så att skärmläsare hör vad som valdes.
  useEffect(() => {
    if (vy.typ === 'vem') rubrikRef.current?.focus()
  }, [vy.typ])

  function valj(f: Forslag) {
    setFel(null)
    setFraga(null)
    setVy({ typ: 'vem', val: f })
  }

  async function laggTill(val: Forslag, rader: TolkadIngrediens[] = [], fragat = false): Promise<boolean> {
    if (atare.size === 0) {
      setFel('Välj minst en som äter.')
      return false
    }
    const text = fragat ? null : finnsRedan(val, valda)
    if (text) {
      setFraga(text)
      return false
    }
    setFraga(null)
    setFel(null)
    setSparar(true)
    const alla = personer.every((p) => atare.has(p.id))
    const ok = await onLaggTill(val, { barsAv: barare, atare: alla ? [] : personer.filter((p) => atare.has(p.id)).map((p) => p.id) }, valda, rader)
    setSparar(false)
    if (!ok) setFel('Det gick inte att lägga till. Kontrollera uppkopplingen och försök igen.')
    return ok
  }

  // Formuläret för en egen rätt: ingredienser till en ny rätt, eller en rätt i turen som ändras.
  if (vy.typ === 'ingredienser' || vy.typ === 'andra') {
    const ratt = vy.typ === 'andra' ? vy.ratt : null
    const forsta = ratt ? { namn: ratt.namn, rader: rattTillRader(ratt.id, ingredienser, varor) } : { namn: vy.typ === 'ingredienser' ? vy.namn : '', rader: [] }
    const tillbaka = () => setVy(ratt ? { typ: 'sok' } : { typ: 'vem', val: { typ: 'fritext', nyckel: 'fritext', namn: forsta.namn } })
    return (
      <EgenRattFormular
        ram={(falt, knappar) => (
          <Panel
            etikett={ratt ? `Ändra ${ratt.namn}` : `Ingredienser till ${forsta.namn}`}
            aterfokus={aterfokus}
            onStang={tillbaka}
            rubrik={
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">{plats}</p>
                <h2 className="text-2xl break-words">{ratt ? 'Ändra rätten' : forsta.namn}</h2>
              </div>
            }
            fot={knappar}
          >
            {ratt && forsta.rader.length > 0 && onSparaSomRecept && (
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
        onAvbryt={tillbaka}
        onTaBort={
          ratt
            ? async () => {
                const ok = await onTaBortRatt(ratt.id)
                if (ok) setVy({ typ: 'sok' })
                return ok
              }
            : undefined
        }
        onSpara={async (namn, rader) => {
          if (ratt) {
            const ok = await onSparaRatt(ratt.id, namn, rader)
            if (ok) setVy({ typ: 'sok' })
            return ok
          }
          return laggTill({ typ: 'fritext', nyckel: 'fritext', namn }, rader, true)
        }}
      />
    )
  }

  // Steg 2: vem som äter och bär, och vilka dagar.
  if (vy.typ === 'vem') {
    const val = vy.val
    const nyEgen = val.typ === 'fritext'
    const valdaAtare = personer.filter((p) => atare.has(p.id)).map((p) => p.id)
    return (
      <Panel
        etikett={`Lägg till ${valnamn(val)}`}
        aterfokus={aterfokus}
        onStang={onStang}
        rubrik={
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">
              {plats}, {maltidsnamn}
            </p>
            {/* Får bara fokus från koden när steg 2 öppnas, för skärmläsare, och nås inte med Tab. */}
            <h2 ref={rubrikRef} tabIndex={-1} className="text-2xl break-words outline-none">
              {valnamn(val)}
            </h2>
            <p className="text-sm text-muted-foreground">{valtyp(val)}</p>
          </div>
        }
        fot={
          <div className="space-y-2">
            {fraga && (
              <p id={`${id}-fraga`} role="status" className="text-sm font-medium">
                {fraga}
              </p>
            )}
            {fel && (
              <p role="alert" className="text-sm text-destructive">
                {fel}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button disabled={sparar} aria-describedby={fraga ? `${id}-fraga` : undefined} onClick={() => laggTill(val, [], !!fraga)}>
                {sparar ? 'Lägger till …' : fraga ? 'Lägg till ändå' : 'Lägg till'}
              </Button>
              <Button variant="outline" onClick={() => setVy({ typ: 'sok' })}>
                <ArrowLeft className="size-4" aria-hidden />
                Tillbaka
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-6">
          <VemAterOchBar
            personer={personer}
            farger={farger}
            atare={atare}
            onAtare={setAtare}
            barare={barare}
            onBarare={setBarare}
            aterHjalp={personer.length > 1 ? portionstext(valdaAtare, personer) : undefined}
          />
          <FleraDagar dagar={dagar} maltid={maltid} startdag={startdag} valda={valda} onAndra={setValda} />
          {nyEgen && (
            <div className="space-y-2">
              <Button variant="outline" onClick={() => setVy({ typ: 'ingredienser', namn: val.namn })}>
                <Plus className="size-4 text-hjortron-ikon" aria-hidden />
                Lägg till ingredienser för inköpslistan
              </Button>
              <p className="text-sm text-muted-foreground">Utan ingredienser hamnar rätten inte i inköpslistan, och vikt och energi saknas.</p>
            </div>
          )}
        </div>
      </Panel>
    )
  }

  // Steg 1: fältet och förslagen.
  const rad = (f: Forslag) => (
    <Forslagsrad
      key={f.nyckel}
      forslag={f}
      perPortion={perPortion}
      skafferi={skafferi}
      jamforMed={jamforMed}
      onValj={() => valj(f)}
      onAndra={f.typ === 'egen' ? () => setVy({ typ: 'andra', ratt: f.ratt }) : undefined}
    />
  )
  const s = sok.trim()
  return (
    <Panel
      etikett={`Lägg till ${maltidsnamn}`}
      aterfokus={aterfokus}
      onStang={onStang}
      rubrik={
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">{plats}</p>
          <h2 className="text-2xl">Lägg till {maltidsnamn}</h2>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Enter väljer det första förslaget. Ett formulär, så att det inte händer när fältet tappar fokus. */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (traffar[0]) valj(traffar[0])
          }}
        >
          <SokFalt
            etikett="Vad blir det?"
            varde={sok}
            onAndra={(t) => {
              setSok(t)
              setAntal(SIDA)
            }}
            placeholder="Till exempel pannkakor, en påse eller ett recept"
            autofokus
          />
        </form>
        {katalog === 'fel' && <Laddfel vad="matkatalogen" onForsokIgen={forsokIgen} />}
        {s ? (
          <>
            <p aria-live="polite" className="sr-only">
              {traffar.length - 1 === 0 ? 'Inga förslag. Lägg till som en egen rätt.' : `${traffar.length - 1} förslag`}
            </p>
            <ul className="divide-y divide-border">{traffar.slice(0, antal).map(rad)}</ul>
            {katalog === null && <Listladdar text="Hämtar katalogen" />}
            {traffar.length > antal && (
              <Button variant="outline" onClick={() => setAntal((n) => n + SIDA)}>
                Visa fler ({traffar.length - antal})
              </Button>
            )}
          </>
        ) : grupper.length === 0 ? (
          <p className="text-sm text-muted-foreground">Skriv vad det blir. Påsar ur katalogen, turens egna rätter och recept föreslås medan du skriver.</p>
        ) : (
          grupper.map((g, i) => (
            <section key={g.rubrik} aria-labelledby={`${id}-grupp-${i}`} className="space-y-1">
              <h3 id={`${id}-grupp-${i}`} className="font-sans text-sm font-semibold">
                {g.rubrik}
              </h3>
              <ul className="divide-y divide-border">{g.forslag.map(rad)}</ul>
            </section>
          ))
        )}
      </div>
    </Panel>
  )
}

/** En rad bland förslagen: hela raden väljer, och en egen rätt i turen har en knapp för att ändra den. */
export function Forslagsrad({
  forslag: f,
  perPortion,
  skafferi,
  jamforMed,
  onValj,
  onAndra,
}: {
  forslag: Forslag
  perPortion: ReadonlyMap<string, Naring>
  skafferi: EgetSkafferi
  jamforMed: string
  onValj: () => void
  onAndra?: () => void
}) {
  const knapp = cn('min-h-11 min-w-0 flex-1 space-y-0.5 rounded-md px-2 py-2.5 text-left hover:bg-muted', fokus)
  const liten = 'block text-sm text-muted-foreground tabular-nums'
  let innehall
  switch (f.typ) {
    case 'fritext':
      innehall = (
        <>
          <span className="flex items-center gap-1.5 font-medium break-words">
            <Plus className="size-4 shrink-0 text-hjortron-ikon" aria-hidden />
            Lägg till ”{f.namn}”
          </span>
          <span className={liten}>Egen rätt, utan ingredienser</span>
        </>
      )
      break
    case 'hemma': {
      const datum = datumrad(f.ratt.bast_fore, jamforMed)
      innehall = (
        <>
          <span className="block font-medium break-words">{f.ratt.namn}</span>
          <span className={liten}>{[`Hemma: ${portionertext(f.ratt.portioner)}`, datum?.text].filter(Boolean).join(', ')}</span>
        </>
      )
      break
    }
    case 'egen': {
      const portion = perPortion.get(f.ratt.id)
      innehall = (
        <>
          <span className="block font-medium break-words">{f.ratt.namn}</span>
          <span className={liten}>{['Egen rätt i turen', portion && portion.gram > 0 && portionText(portion)].filter(Boolean).join(', ')}</span>
        </>
      )
      break
    }
    case 'pase': {
      const p = f.pase
      const utgang = skafferi.utgang?.get(p.id)
      const bokat = bokadText(skafferi.bokade.get(p.id) ?? 0)
      const passar = passarInteText(f.passarInte)
      innehall = (
        <>
          <span className="flex items-start gap-2">
            <PasNamn marke={p.marke} namn={svensktNamn(p)} ettAnnat={namnUnder(p)} className="flex-1" namnKlass="font-medium" />
            {f.favorit && <Star className="mt-0.5 size-4 shrink-0 fill-primary text-primary" aria-label="Favorit" role="img" />}
          </span>
          {f.hemma > 0 && <span className="block text-sm font-medium text-primary">Du har {f.hemma} hemma</span>}
          {utgang && <span className="block text-sm font-medium text-accent-strong">{utgang === 'gatt_ut' ? 'Har gått ut' : 'Går ut före turen'}</span>}
          {bokat && <span className={liten}>{bokat}</span>}
          <span className={liten}>
            {formateraVikt(p.vikt_torr_g)}, {formateraKcal(p.kcal)}
            {p.portioner > 1 && `, ${p.portioner} portioner`}
          </span>
          {passar && <span className="block text-sm font-medium text-accent-strong">{passar}</span>}
        </>
      )
      break
    }
    case 'recept':
      innehall = (
        <>
          <span className="block font-medium break-words">{f.recept.namn}</span>
          <span className={liten}>Ditt recept, {portionText(naringForRader(receptTillRader(f.recept)))}</span>
        </>
      )
      break
    case 'katalogrecept':
      innehall = (
        <>
          <span className="block font-medium break-words">{f.recept.namn}</span>
          <span className={liten}>MinVandrings recept, {portionText(naringForRader(receptPerPortion(f.recept)))}</span>
          <Receptbrickor recept={f.recept} />
        </>
      )
      break
  }
  return (
    <li className="flex items-center gap-2 py-1">
      <button type="button" onClick={onValj} className={knapp}>
        {innehall}
      </button>
      {onAndra && f.typ === 'egen' && (
        <Button variant="ghost" size="ikon" aria-label={`Ändra ${f.ratt.namn}`} onClick={onAndra}>
          <Pencil className="size-4" aria-hidden />
        </Button>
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

/** Laddläget för förslagen: några rader i listans form. */
function Listladdar({ text }: { text: string }) {
  return (
    <Laddar text={text} className="space-y-3">
      <Skelett className="h-14 rounded-lg" />
      <Skelett className="h-14 rounded-lg" />
    </Laddar>
  )
}
