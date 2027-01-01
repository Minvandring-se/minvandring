import { Minus, Plus } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useFoljMed } from '@/hooks/useFoljMed'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { Select } from '@/components/ui/select'
import { arPar, formateraVikt, forvaldTyp, listnamn, MAX_NAMN, Sortval, versionstext, TYPVAL, typEfterVal } from '@/moduler/utrustning'
import { behovsnamn } from '@/moduler/packning/logik/behov'
import { ALLA, INGEN, MAX_PACKANTAL, namnfel, radfaltFran, sakandring, sakandringstext, tolkaRadfalt, type Radandring, type Radfalt, type Sakandring } from '@/moduler/packning/logik/radandring'
import { tolkaVikt, visaTolkning } from '@/moduler/packning/logik/viktfalt'
import { sammaFalt } from '@/lib/foljMed'
import type { DeltagareRad, Forradssak, PackradRad, PackstatusRad } from '@/lib/typer'
import { hallIhop, uppraknade } from '@/lib/texter'

/** Etiketten när det inte är jag som tar med saken. */
const PA_KROPPEN = 'Bärs på kroppen'

/**
 * En sak i turens packlista: byt mot en annan, namn, sort, antal, vikt, var den bärs, vem som tar med den och Ta bort. Ägare och redigerare ändrar.
 * En läsare ser uppgifterna och gör sina egna val: sin modell, och att ta med eller släppa en gemensam sak.
 */
export function RadPanel({
  rad,
  min,
  mittId,
  deltagare,
  namn,
  kanAndra: farAndra,
  utanNat: saknarNat,
  sparar,
  fel,
  minSak,
  behovsInteFor,
  onBehovsInte,
  onSpara,
  packat,
  byt,
  onTaMed,
  onTaBort,
  onStang,
}: {
  rad: PackradRad
  /** Min egen rad i packstatus, med min modell på en rad alla har var sin av. */
  min: PackstatusRad | undefined
  mittId: string | null
  deltagare: readonly DeltagareRad[]
  namn: ReadonlyMap<string, string>
  kanAndra: boolean
  /** Utan nät visas uppgifterna, men inget går att ändra. */
  utanNat: boolean
  sparar: boolean
  fel: string | null
  /** Min sak i förrådet som raden kommer från. */
  minSak: Pick<Forradssak, 'namn' | 'vikt_g'> | null
  /** De i turen som har sagt att de inte behöver saken. */
  behovsInteFor: readonly string[]
  onBehovsInte: (inte: boolean) => void
  /** sak är det som också ska ändras på min sak i förrådet, när man har valt det. */
  onSpara: (andring: Radandring, sak: Sakandring | null) => void
  /** Hur många som har packat sin, till exempel "1 av 3 har packat", på en rad alla har var sin av. */
  packat: string | null
  /** Listan med det man kan byta till, när man får byta. */
  byt: ReactNode
  onTaMed: (ta: boolean) => void
  onTaBort: () => void
  onStang: () => void
}) {
  const id = useId()
  const [fragar, setFragar] = useState(false)
  const [andrat, setAndrat] = useState(false)
  // Försvinner nätet medan panelen är öppen står formuläret kvar, så att det man har skrivit inte går förlorat.
  const [oppnadUtanNat] = useState(saknarNat)
  const utanNat = saknarNat && oppnadUtanNat
  const kanAndra = farAndra && !utanNat
  const bararJag = rad.bars_av !== null && rad.bars_av === mittId
  const ingen = rad.gemensam && !rad.bars_av
  const behovsInte = mittId !== null && behovsInteFor.includes(mittId)
  const andraSomInte = behovsInteFor.filter((id) => id !== mittId).map((id) => namn.get(id) ?? 'någon')

  return (
    <Panel
      etikett={rad.namn}
      andrat={andrat}
      onStang={onStang}
      rubrik={
        <div>
          <h2 className="text-2xl break-words">{hallIhop(listnamn(rad))}</h2>
          {versionstext(rad) && <p className="text-sm text-muted-foreground">{versionstext(rad)}</p>}
        </div>
      }
      fot={
        kanAndra || fel ? (
          <div className="space-y-3">
            {fel && (
              <p role="alert" className="text-sm text-destructive">
                {fel}
              </p>
            )}
            {kanAndra && (
              <Button type="submit" form={`${id}-formular`} disabled={sparar} className="w-full sm:w-auto">
                {sparar ? 'Sparar …' : 'Spara'}
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      <div className="space-y-5">
        {mittId && ingen && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-accent/25 bg-accent-soft p-3">
            <p className="text-sm font-medium text-accent-strong">Ingen tar med ännu</p>
            {!utanNat && (
              <Button variant="outline" disabled={sparar} onClick={() => onTaMed(true)}>
                Jag tar med den
              </Button>
            )}
          </div>
        )}
        {mittId && rad.alla && (
          <div className="rounded-lg bg-muted p-3">
            <p className="text-sm">
              <span className="block text-muted-foreground">Din modell</span>
              <span className="font-medium break-words">{behovsInte ? 'Behövs inte för dig' : min?.namn ? hallIhop([min.namn, versionstext({ namn: min.namn, produkter: min.produkter }), min.vikt_g === null ? null : formateraVikt(min.vikt_g)].filter(Boolean).join(', ')) : 'Inte vald'}</span>
            </p>
            {packat && <p className="pt-1 text-sm text-muted-foreground">{packat}</p>}
            {andraSomInte.length > 0 && <p className="pt-1 text-sm break-words text-muted-foreground">Behövs inte för {uppraknade(andraSomInte)}.</p>}
          </div>
        )}
        {byt}
        {mittId && rad.alla && !utanNat && (
          <Button variant="outline" className="w-full sm:w-auto" disabled={sparar} onClick={() => onBehovsInte(!behovsInte)}>
            {behovsInte ? 'Jag behöver den' : 'Behövs inte för mig'}
          </Button>
        )}

        {kanAndra ? (
          // Nyckeln gör om formuläret när raden har blivit en annan sak. Ändrar någon annan i turen raden står det man har
          // skrivit kvar (useFoljMed).
          <Formular
            key={`${rad.namn}|${rad.produkt_id}`}
            id={id}
            rad={rad}
            minSak={minSak}
            mittId={mittId}
            deltagare={deltagare}
            onSpara={onSpara}
            onAndrat={setAndrat}
          />
        ) : (
          <Uppgifter rad={rad} namn={namn} mittId={mittId} />
        )}

        {!kanAndra && !utanNat && rad.gemensam && bararJag && (
          <Button variant="outline" disabled={sparar} onClick={() => onTaMed(false)}>
            Jag tar inte med den
          </Button>
        )}

        {kanAndra && (
          <div className="border-t border-border pt-3">
            {fragar ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium">{deltagare.length > 1 ? 'Ta bort för alla i turen?' : 'Ta bort ur packlistan?'}</span>
                <Button variant="outline" className="text-destructive" disabled={sparar} onClick={onTaBort}>
                  Ta bort
                </Button>
                <Button variant="ghost" onClick={() => setFragar(false)}>
                  Avbryt
                </Button>
              </div>
            ) : (
              <Button variant="ghost" className="-ml-3 px-3 text-destructive" onClick={() => setFragar(true)}>
                Ta bort ur packlistan
              </Button>
            )}
          </div>
        )}
      </div>
    </Panel>
  )
}

function Formular({
  id,
  rad,
  minSak,
  mittId,
  deltagare,
  onSpara,
  onAndrat,
}: {
  id: string
  rad: PackradRad
  minSak: Pick<Forradssak, 'namn' | 'vikt_g'> | null
  mittId: string | null
  deltagare: readonly DeltagareRad[]
  onSpara: (andring: Radandring, sak: Sakandring | null) => void
  onAndrat: (andrat: boolean) => void
}) {
  const [falt, setFalt] = useFoljMed<Radfalt>(radfaltFran(rad))
  const [iForradet, setIForradet] = useState(false)
  const [sortOppen, setSortOppen] = useState(false)
  const namnfalt = useRef<HTMLInputElement>(null)
  const sortknapp = useRef<HTMLButtonElement>(null)
  const fel = namnfel(falt, rad)
  const sakensAndring = sakandring(falt, rad, minSak)
  const andrat = !sammaFalt(falt, radfaltFran(rad)) || (iForradet && sakensAndring !== null)
  useEffect(() => {
    onAndrat(andrat)
    return () => onAndrat(false)
  }, [andrat, onAndrat])
  const andra = (nytt: Partial<Radfalt>) => setFalt((f) => ({ ...f, ...nytt }))
  const vikt = tolkaVikt(falt.vikt)
  // Hela gram behöver ingen tolkning, men kilo gör det: "1,2 kg" visar "= 1 200 g".
  const tolkning = /^\d*$/.test(falt.vikt.trim()) ? null : visaTolkning(falt.vikt)
  // Ensam i turen finns inget att välja mellan, om inte raden redan är något annat än min egen.
  const visaVem = deltagare.length > 1 || rad.bars_av !== mittId || rad.gemensam

  // Saken stannar hos den som bär den, och raden blir det alla behöver (medSaken).
  const blirBehov = falt.vem === ALLA && !rad.alla && rad.bars_av !== null

  function spara(e: FormEvent) {
    e.preventDefault()
    if (fel) namnfalt.current?.focus()
    const svar = tolkaRadfalt(falt, rad)
    if (svar.ok) onSpara(svar.andring, iForradet ? sakensAndring : null)
  }

  return (
    <form id={`${id}-formular`} onSubmit={spara} noValidate className="space-y-5">
      <div className="space-y-1">
        <label htmlFor={`${id}-namn`} className="block text-sm font-medium">
          Namn
        </label>
        <Input
          id={`${id}-namn`}
          ref={namnfalt}
          autoComplete="off"
          maxLength={Math.max(MAX_NAMN, rad.namn.length)}
          value={falt.namn}
          aria-invalid={fel !== null || undefined}
          aria-describedby={`${id}-namnfel`}
          onChange={(e) => andra({ namn: e.target.value })}
        />
        <p id={`${id}-namnfel`} aria-live="polite" className="text-sm text-destructive empty:hidden">
          {fel}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <p id={`${id}-antal`} className="text-sm font-medium">
            Antal
          </p>
          <div role="group" aria-labelledby={`${id}-antal`} className="flex items-center gap-1">
            <Button variant="outline" size="ikon" type="button" aria-label="Minska antal" disabled={falt.antal <= 1} onClick={() => andra({ antal: falt.antal - 1 })}>
              <Minus className="size-4" aria-hidden />
            </Button>
            <span aria-live="polite" className="min-w-9 text-center font-semibold tabular-nums">
              {falt.antal}
            </span>
            <Button variant="outline" size="ikon" type="button" aria-label="Öka antal" disabled={falt.antal >= MAX_PACKANTAL} onClick={() => andra({ antal: falt.antal + 1 })}>
              <Plus className="size-4" aria-hidden />
            </Button>
          </div>
        </div>
        <div className="space-y-1">
          <label htmlFor={`${id}-vikt`} className="block text-sm font-medium">
            {arPar(falt.underkategori) ? 'Vikt per par' : 'Vikt per styck'}
          </label>
          <Input
            id={`${id}-vikt`}
            value={falt.vikt}
            inputMode="decimal"
            placeholder="g eller kg"
            aria-invalid={!vikt.ok || undefined}
            aria-describedby={`${id}-vikthjalp`}
            onChange={(e) => andra({ vikt: e.target.value })}
          />
          <p id={`${id}-vikthjalp`} className="text-sm text-muted-foreground empty:hidden">
            {vikt.ok ? tolkning : <span className="text-destructive">{vikt.fel}</span>}
          </p>
        </div>
        {falt.vem === ALLA && rad.alla && rad.vikt_g !== null && <p className="col-span-2 -mt-2 text-sm text-muted-foreground">Vikten gäller den som inte har valt sin egen modell.</p>}
        {sakensAndring && (
          <label className="col-span-2 flex min-h-11 cursor-pointer items-center gap-3 py-1">
            <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={iForradet} onChange={(e) => setIForradet(e.target.checked)} />
            <span>
              <span className="block text-sm font-medium">Spara i Mitt förråd också</span>
              <span className="block text-sm text-muted-foreground">{sakandringstext(sakensAndring)}</span>
            </span>
          </label>
        )}
      </div>

      {visaVem && (
        <div className="space-y-1">
          <label htmlFor={`${id}-vem`} className="block text-sm font-medium">
            Vem tar med den?
          </label>
          <Select id={`${id}-vem`} value={falt.vem} onChange={(e) => andra({ vem: e.target.value })}>
            {/* Jag först, sedan de andra i turens ordning. */}
            {[...deltagare]
              .sort((a, b) => Number(b.id === mittId) - Number(a.id === mittId))
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.id === mittId ? 'Du' : d.namn}
                </option>
              ))}
            <option value={ALLA}>Alla har var sin</option>
            <option value={INGEN}>Ingen än</option>
          </Select>
          {blirBehov && (
            <p className="text-sm text-muted-foreground">
              Raden får heta {behovsnamn([{ ...rad, kategori: falt.kategori, underkategori: falt.underkategori || null }])[0]}. {rad.bars_av === mittId ? 'Din sak och din vikt gäller bara dig' : 'Saken och vikten gäller bara den som tar med den nu'}, och de andra väljer sina egna.
            </p>
          )}
          {falt.vem !== ALLA && falt.vem !== INGEN && (
            <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1">
              <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={falt.gemensam} onChange={(e) => andra({ gemensam: e.target.checked })} />
              <span>
                <span className="block text-sm font-medium">Gemensam</span>
                <span className="block text-sm text-muted-foreground">Hela gruppen använder den</span>
              </span>
            </label>
          )}
        </div>
      )}

      <Sortval
        id={id}
        falt={falt}
        oppet={sortOppen}
        foreslagen={false}
        knapp={sortknapp}
        onOppna={setSortOppen}
        onValj={(nytt, klar) => {
          // Var saken bärs följer sorten, om man inte har valt något annat själv.
          const foljer = falt.typ === forvaldTyp(falt.kategori, falt.underkategori)
          andra({ kategori: nytt.kategori, underkategori: nytt.underkategori, ...(foljer && { typ: nytt.typ }) })
          if (!klar) return
          setSortOppen(false)
          window.requestAnimationFrame(() => sortknapp.current?.focus({ preventScroll: true }))
        }}
      />

      <div className="space-y-1">
        {TYPVAL.map((v) => (
          <label key={v.typ} className="flex min-h-11 cursor-pointer items-center gap-3 py-1">
            <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={falt.typ === v.typ} onChange={(e) => andra({ typ: typEfterVal(v.typ, e.target.checked) })} />
            <span>
              <span className="block text-sm font-medium">{v.typ === 'kropp' && falt.vem !== mittId ? PA_KROPPEN : v.etikett}</span>
              <span className="block text-sm text-muted-foreground">{v.hjalp}</span>
            </span>
          </label>
        ))}
      </div>
    </form>
  )
}

/** Uppgifterna för en läsare, som inte ändrar raden. */
function Uppgifter({ rad, namn, mittId }: { rad: PackradRad; namn: ReadonlyMap<string, string>; mittId: string | null }) {
  const vem = rad.alla ? 'Alla har var sin' : rad.bars_av === null ? 'Ingen än' : rad.bars_av === mittId ? 'Du' : (namn.get(rad.bars_av) ?? 'Någon')
  const uppgifter: [string, string][] = [
    ['Antal', String(Math.max(1, rad.antal))],
    [arPar(rad.underkategori) ? 'Vikt per par' : 'Vikt per styck', rad.vikt_g === null ? 'Ingen vikt' : formateraVikt(rad.vikt_g)],
    ['Vem tar med den?', rad.gemensam && rad.bars_av ? `${vem}, åt gruppen` : vem],
  ]
  const typ = TYPVAL.find((v) => v.typ === rad.typ)
  return (
    <div className="space-y-3">
      <dl className="divide-y divide-border">
        {uppgifter.map(([etikett, varde]) => (
          <div key={etikett} className="flex min-h-11 items-center justify-between gap-3 py-2">
            <dt className="text-sm text-muted-foreground">{etikett}</dt>
            <dd className="min-w-0 text-right font-medium break-words">{varde}</dd>
          </div>
        ))}
      </dl>
      {typ && <p className="text-sm text-muted-foreground">{`${typ.typ === 'kropp' && rad.bars_av !== mittId ? PA_KROPPEN : typ.etikett}. ${typ.hjalp}.`}</p>}
    </div>
  )
}
