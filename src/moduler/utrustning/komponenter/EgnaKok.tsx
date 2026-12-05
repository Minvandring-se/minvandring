import { ChevronDown, ChevronRight, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { TomtLage } from '@/components/app/TomtLage'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { DETALJ_ATTRIBUT, DetaljVy } from '@/components/ui/detaljvy'
import { Input } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { Kategoriikon } from '@/moduler/utrustning/komponenter/Kategoriikon'
import { Kryssruta, Ungefar } from '@/moduler/utrustning/komponenter/Kryssruta'
import { laggIKok, sparaKok, taBortKok, taUrKok } from '@/moduler/utrustning/hookar/useEgnaKok'
import { formateraVikt, underkategoriFor } from '@/moduler/utrustning/logik/forrad'
import { delarText, kokfel, kokkandidater, kokMedSak, kokssaker, koketsVikt, kontrolleraKoknamn, KOKDELAR_MAX, KOKNAMN_MAX, type Kok } from '@/moduler/utrustning/logik/egnaKok'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'

const FEL = 'Det gick inte att ta saken ur köket. Kontrollera uppkopplingen och försök igen.'

/** Kökets vikt: "≈ 1,2 kg" när någon vikt är uppskattad och "minst 1,2 kg" när någon saknas. */
function Koksvikt({ delar }: { delar: readonly Forradssak[] }) {
  const { viktG, utanVikt, ungefar } = koketsVikt(delar)
  if (delar.length === 0) return <span className="text-sm text-muted-foreground italic">Inga delar</span>
  return (
    <>
      {utanVikt > 0 ? 'minst ' : ungefar && <Ungefar />}
      {formateraVikt(viktG)}
    </>
  )
}

function sakvikt(s: Forradssak) {
  return s.vikt_g === null ? 'Ingen vikt' : formateraVikt(s.vikt_g * s.antal)
}

/**
 * Egna kök överst i förrådets lista: ett kort med köken man har byggt, med namn, delar och vikt, och Bygg ett kök.
 * Kryssrutan markerar alla kökets delar, så att köket kan läggas i en packlista. Där går delar att bocka ur för turen.
 */
export function EgnaKokDel({
  kok,
  saker,
  valda,
  onVaxla,
  onVisa,
  onBygg,
}: {
  kok: readonly Kok[]
  saker: readonly Forradssak[]
  valda: ReadonlySet<string>
  onVaxla: (ids: string[]) => void
  onVisa: (kokId: string) => void
  onBygg: () => void
}) {
  const id = useId()
  const [oppen, setOppen] = useState(true)
  return (
    <section aria-labelledby={`${id}-rubrik`} className="overflow-hidden rounded-lg border border-border bg-card">
      <h2 id={`${id}-rubrik`} className="font-sans text-base">
        <button
          type="button"
          aria-expanded={oppen}
          aria-controls={`${id}-kok`}
          onClick={() => setOppen((o) => !o)}
          className="flex min-h-14 w-full items-center gap-3 bg-muted/50 px-4 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        >
          <Kategoriikon kategori="kok" storlek={24} />
          <span className="min-w-0 flex-1 font-semibold">
            Egna kök <span className="font-normal text-muted-foreground tabular-nums">({kok.length})</span>
          </span>
          <ChevronDown className={cn('size-5 shrink-0 text-muted-foreground transition-transform', oppen && 'rotate-180')} aria-hidden />
        </button>
      </h2>
      <div id={`${id}-kok`} hidden={!oppen} className="border-t border-border">
        {kok.length === 0 ? (
          <p className="px-4 pt-3 text-sm text-muted-foreground">
            Bygg ett kök av brännaren, kokkärlen och bränslet i förrådet. Då ser du vad allt väger tillsammans och kan ta med hela köket i en packlista.
          </p>
        ) : (
          <ul aria-labelledby={`${id}-rubrik`} className="divide-y divide-border">
            {kok.map((k) => {
              const delar = kokssaker(k, saker)
              const alla = delar.length > 0 && delar.every((d) => valda.has(d.id))
              return (
                <li key={k.id} className={cn('flex items-stretch', alla && 'bg-primary-soft')}>
                  <label className={cn('flex min-h-14 w-14 shrink-0 items-center justify-center', delar.length > 0 ? 'cursor-pointer' : 'cursor-default opacity-50')}>
                    <Kryssruta
                      checked={alla}
                      disabled={delar.length === 0}
                      onChange={() => onVaxla(delar.map((d) => d.id))}
                      aria-label={`Markera ${k.namn} med alla delar`}
                    />
                  </label>
                  <span aria-hidden className="my-3 w-px shrink-0 bg-border" />
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    {...{ [DETALJ_ATTRIBUT]: k.id }}
                    onClick={() => onVisa(k.id)}
                    className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2.5 pr-3 pl-4 text-left transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold break-words">{k.namn}</span>
                      <span className="block text-sm break-words text-muted-foreground">{delarText(delar)}</span>
                    </span>
                    <span className="shrink-0 text-right font-bold tabular-nums">
                      <Koksvikt delar={delar} />
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <div className="p-3">
          <Button variant="outline" onClick={onBygg}>
            <Plus className="size-4" aria-hidden />
            Bygg ett kök
          </Button>
        </div>
      </div>
    </section>
  )
}

/**
 * Ett kök i detaljvyn: namnet, vikten, delarna med Ta ur köket, och köksutrustningen i förrådet som kan läggas till.
 * Det som enligt katalogen passar brännaren kommer först. Allt sparas direkt. Sakerna finns kvar i förrådet.
 */
export function KokVy({
  kok,
  saker,
  onAndra,
  onAndrad,
  onBorttaget,
  onByt,
  onStang,
}: {
  kok: Kok
  saker: readonly Forradssak[]
  onAndra: () => void
  onAndrad: () => void
  onBorttaget: () => void
  onByt?: (id: string) => void
  onStang: () => void
}) {
  const id = useId()
  const [sparar, setSparar] = useState<string | null>(null)
  const [fel, setFel] = useState('')
  const [visaLagg, setVisaLagg] = useState(false)
  const delar = kokssaker(kok, saker)
  const { passar, ovriga } = kokkandidater(delar, saker)
  const fullt = delar.length >= KOKDELAR_MAX

  async function andra(sakId: string, laggTill: boolean) {
    setSparar(sakId)
    setFel('')
    const f = laggTill ? await laggIKok(kok.id, sakId) : (await taUrKok(kok.id, sakId)) ? null : FEL
    setSparar(null)
    if (f) setFel(laggTill ? kokfel(f) : f)
    else onAndrad()
  }

  async function taBort() {
    if (!window.confirm(`Ta bort köket ”${kok.namn}”? Sakerna finns kvar i förrådet.`)) return
    setFel('')
    if (await taBortKok(kok.id)) onBorttaget()
    else setFel('Det gick inte att ta bort köket. Kontrollera uppkopplingen och försök igen.')
  }

  return (
    <DetaljVy
      id={kok.id}
      rubrik={kok.namn}
      onByt={onByt}
      onStang={onStang}
      ikon={<Kategoriikon kategori="kok" storlek={96} className="text-muted-foreground" />}
      undertitel="Eget kök"
      nyckeltal={[
        { etikett: 'Vikt', varde: <Koksvikt delar={delar} /> },
        { etikett: 'Delar', varde: String(delar.length) },
      ]}
      fot={
        <div className="flex flex-wrap items-center gap-2">
          <Button className="flex-1 sm:flex-none" onClick={onAndra}>
            <Pencil className="size-4" aria-hidden />
            Ändra
          </Button>
          <Button variant="ghost" onClick={() => void taBort()}>
            <Trash2 className="size-4" aria-hidden />
            Ta bort köket
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <section aria-labelledby={`${id}-delar`} className="space-y-2">
          <h3 id={`${id}-delar`} className="text-lg">
            I köket
          </h3>
          {delar.length === 0 ? (
            <p className="text-sm text-muted-foreground">Inga delar än. Lägg till brännare, kokkärl och bränsle ur förrådet.</p>
          ) : (
            <ul className="divide-y divide-border rounded-ruta border border-border bg-card">
              {delar.map((d) => (
                <li key={d.id} className="flex min-h-11 items-center gap-3 px-3 py-1">
                  <span className="min-w-0 flex-1 text-sm break-words">
                    {d.namn}
                    {d.antal > 1 && <span className="text-muted-foreground"> × {d.antal}</span>}
                    <span className="block text-muted-foreground">{underkategoriFor('kok', d.underkategori)?.etikett ?? 'Kök'}</span>
                  </span>
                  <span className="shrink-0 text-sm tabular-nums">{sakvikt(d)}</span>
                  <IkonKnapp etikett={`Ta ${d.namn} ur köket`} disabled={sparar !== null} onClick={() => void andra(d.id, false)}>
                    <X className="size-4" aria-hidden />
                  </IkonKnapp>
                </li>
              ))}
            </ul>
          )}
          <p className="text-sm text-muted-foreground">Delarna finns kvar på sina platser i förrådet, och samma sak kan ingå i flera kök.</p>
        </section>

        {passar.length + ovriga.length > 0 ? (
          <section className="space-y-3">
            <Button variant="outline" aria-expanded={visaLagg} aria-controls={`${id}-lagg`} disabled={fullt} onClick={() => setVisaLagg((v) => !v)}>
              <Plus className="size-4" aria-hidden />
              Lägg till ur förrådet
            </Button>
            {fullt && <p className="text-sm text-muted-foreground">Ett kök kan ha högst {KOKDELAR_MAX} delar.</p>}
            <div id={`${id}-lagg`} hidden={!visaLagg || fullt} className="space-y-3">
              <Kandidatlista rubrik="Passar enligt katalogen" saker={passar} sparar={sparar} onLagg={(s) => void andra(s, true)} />
              <Kandidatlista rubrik={passar.length > 0 ? 'Övrig köksutrustning i förrådet' : 'Köksutrustning i förrådet'} saker={ovriga} sparar={sparar} onLagg={(s) => void andra(s, true)} />
            </div>
          </section>
        ) : (
          <TomtLage kompakt text="Det finns ingen mer köksutrustning i förrådet att lägga till." />
        )}
        {fel && (
          <p role="alert" className="text-sm text-destructive">
            {fel}
          </p>
        )}
      </div>
    </DetaljVy>
  )
}

function Kandidatlista({ rubrik, saker, sparar, onLagg }: { rubrik: string; saker: Forradssak[]; sparar: string | null; onLagg: (id: string) => void }) {
  if (saker.length === 0) return null
  return (
    <div className="space-y-1">
      <p className="text-sm font-medium">{rubrik}</p>
      <ul className="divide-y divide-border">
        {saker.map((s) => (
          <li key={s.id} className="flex min-h-11 items-center gap-3 py-1">
            <span className="min-w-0 flex-1 text-sm break-words">{s.namn}</span>
            <span className="shrink-0 text-sm tabular-nums">{sakvikt(s)}</span>
            <Button variant="outline" disabled={sparar !== null} onClick={() => onLagg(s.id)}>
              {sparar === s.id ? 'Sparar …' : 'Lägg till'}
              <span className="sr-only"> {s.namn} i köket</span>
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Bygg ett kök eller ändra ett: namnet och vilken köksutrustning i förrådet som ingår, i en panel. Sparas i en
 * transaktion med spara_kok. Ger kökets id.
 */
export function KokPanel({
  kok,
  kokLista,
  saker,
  onKlar,
  onStang,
}: {
  /** Köket som ändras, eller null för ett nytt. */
  kok: Kok | null
  kokLista: readonly Kok[]
  saker: readonly Forradssak[]
  onKlar: (kokId: string) => void
  onStang: () => void
}) {
  const id = useId()
  const [namn, setNamn] = useState(kok?.namn ?? '')
  const [valda, setValda] = useState<Set<string>>(() => new Set(kok?.delar ?? []))
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState('')
  const [namnfel, setNamnfel] = useState('')
  const koksaker = kokssaker({ delar: saker.filter((s) => s.kategori === 'kok').map((s) => s.id) }, saker)

  async function spara(e?: FormEvent) {
    e?.preventDefault()
    const fel = kontrolleraKoknamn(namn, kokLista, kok?.id ?? null)
    setNamnfel(fel ?? '')
    if (fel) return
    if (valda.size > KOKDELAR_MAX) return setFel(`Ett kök kan ha högst ${KOKDELAR_MAX} delar.`)
    setSparar(true)
    setFel('')
    const r = await sparaKok(kok?.id ?? null, namn, koksaker.filter((s) => valda.has(s.id)).map((s) => s.id))
    setSparar(false)
    if (r.fel || !r.id) {
      const text = kokfel(r.fel ?? undefined)
      return text.includes('namnet') ? setNamnfel(text) : setFel(text)
    }
    onKlar(r.id)
  }

  return (
    <Panel
      etikett={kok ? `Ändra ${kok.namn}` : 'Bygg ett kök'}
      rubrik={<h2 className="text-2xl">{kok ? 'Ändra köket' : 'Bygg ett kök'}</h2>}
      onStang={onStang}
      fot={
        <Button className="w-full" disabled={sparar} onClick={() => void spara()}>
          {sparar ? 'Sparar …' : kok ? 'Spara köket' : `Bygg köket${valda.size > 0 ? ` med ${valda.size} ${valda.size === 1 ? 'del' : 'delar'}` : ''}`}
        </Button>
      }
    >
      <form onSubmit={spara} noValidate className="space-y-5">
        <div className="space-y-1">
          <label htmlFor={`${id}-namn`} className="block font-semibold">
            Kökets namn
          </label>
          <Input
            id={`${id}-namn`}
            data-autofokus
            maxLength={KOKNAMN_MAX}
            placeholder="T.ex. Sommarköket"
            value={namn}
            aria-invalid={namnfel ? true : undefined}
            aria-describedby={namnfel ? `${id}-namnfel` : undefined}
            onChange={(e) => setNamn(e.target.value)}
          />
          {namnfel && (
            <p id={`${id}-namnfel`} role="alert" className="text-sm text-destructive">
              {namnfel}
            </p>
          )}
        </div>
        <fieldset className="space-y-2">
          <legend className="font-semibold">Delar</legend>
          {koksaker.length === 0 ? (
            <TomtLage kompakt text="Du har ingen köksutrustning i förrådet än. Lägg till brännare, kokkärl och bränsle först." />
          ) : (
            <ul className="divide-y divide-border">
              {koksaker.map((s) => {
                const andra = kokMedSak(s.id, kokLista).filter((k) => k.id !== kok?.id)
                return (
                  <li key={s.id}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 py-2">
                      <Kryssruta
                        checked={valda.has(s.id)}
                        onChange={(e) =>
                          setValda((v) => {
                            const ny = new Set(v)
                            if (e.target.checked) ny.add(s.id)
                            else ny.delete(s.id)
                            return ny
                          })
                        }
                      />
                      <span className="min-w-0 flex-1 break-words">
                        {s.namn}
                        <span className="block text-sm text-muted-foreground">
                          {[underkategoriFor('kok', s.underkategori)?.etikett, andra.length > 0 && `Också i ${andra.map((k) => k.namn).join(', ')}`].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      <span className="shrink-0 text-sm tabular-nums">{sakvikt(s)}</span>
                    </label>
                  </li>
                )
              })}
            </ul>
          )}
        </fieldset>
        {fel && (
          <p role="alert" className="text-sm text-destructive">
            {fel}
          </p>
        )}
      </form>
    </Panel>
  )
}

/**
 * I en köksaks detaljvy: köken saken används i, med Visa och Ta ur köket, och de andra köken den kan läggas i.
 * Allt sparas direkt.
 */
export function SakensKok({ sak, kokLista, onAndrad, onVisaKok }: { sak: Forradssak; kokLista: readonly Kok[]; onAndrad: () => void; onVisaKok: (kokId: string) => void }) {
  const id = useId()
  const [sparar, setSparar] = useState<string | null>(null)
  const [fel, setFel] = useState('')
  const med = kokMedSak(sak.id, kokLista)
  const utan = kokLista.filter((k) => !med.includes(k))

  async function andra(kokId: string, laggTill: boolean) {
    setSparar(kokId)
    setFel('')
    const f = laggTill ? await laggIKok(kokId, sak.id) : (await taUrKok(kokId, sak.id)) ? null : FEL
    setSparar(null)
    if (f) setFel(laggTill ? kokfel(f) : f)
    else onAndrad()
  }

  return (
    <section aria-labelledby={`${id}-rubrik`} className="space-y-2">
      <h3 id={`${id}-rubrik`} className="text-lg">
        Egna kök
      </h3>
      {kokLista.length === 0 ? (
        <p className="text-sm text-muted-foreground">Du har inga egna kök än. Bygg ett under Egna kök i förrådet.</p>
      ) : (
        <>
          {med.length === 0 ? (
            <p className="text-sm text-muted-foreground">Används inte i något kök än.</p>
          ) : (
            <>
            <p className="text-sm">Används i {med.length === 1 ? '1 kök' : `${med.length} kök`}:</p>
            <ul className="divide-y divide-border rounded-ruta border border-border bg-card">
              {med.map((k) => (
                <li key={k.id} className="flex min-h-11 items-center gap-2 px-3 py-1">
                  <Button variant="ghost" className="-ml-3 h-auto min-h-11 min-w-0 flex-1 justify-start px-3 py-2 text-left break-words whitespace-normal" onClick={() => onVisaKok(k.id)}>
                    Visa {k.namn}
                  </Button>
                  <IkonKnapp etikett={`Ta ${sak.namn} ur ${k.namn}`} disabled={sparar !== null} onClick={() => void andra(k.id, false)}>
                    <X className="size-4" aria-hidden />
                  </IkonKnapp>
                </li>
              ))}
            </ul>
            </>
          )}
          {utan.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {utan.map((k) => (
                <Button key={k.id} variant="outline" className="h-auto min-h-11 max-w-full py-2 break-words whitespace-normal" disabled={sparar !== null} onClick={() => void andra(k.id, true)}>
                  <Plus className="size-4" aria-hidden />
                  {sparar === k.id ? 'Sparar …' : `Lägg i ${k.namn}`}
                </Button>
              ))}
            </div>
          )}
        </>
      )}
      {fel && (
        <p role="alert" className="text-sm text-destructive">
          {fel}
        </p>
      )}
    </section>
  )
}
