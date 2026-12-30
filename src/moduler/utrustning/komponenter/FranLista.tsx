import { ArrowLeft, Pencil } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { ProduktSok } from '@/moduler/utrustning/komponenter/ProduktSok'
import { hamtaKatalogforslag } from '@/moduler/utrustning/hookar/hamtaKatalogforslag'
import { arVald, attLaggaTill, lasFiltext, lasLista, MAX_FIL_BYTE, MAX_RADER, medNyKategori, medProdukt, radfel, utanProdukt, type Importrad } from '@/moduler/utrustning/logik/listimport'
import { arKategori, arUnderkategori, formateraVikt, KATEGORIER, kategoriFor, TYPNAMN, underkategorierFor, type SakFalt } from '@/moduler/utrustning/logik/forrad'
import { endaProdukten, kanVaraIKatalogen, startsokning, type Katalogforslag } from '@/moduler/utrustning/logik/produktmatch'
import { produktnamn } from '@/moduler/utrustning/logik/produktsok'
import { textlankStil } from '@/components/ui/knappStil'
import { sakerText } from '@/moduler/packning'
import { useApp } from '@/hooks/useApp'
import { supabase } from '@/lib/supabase'
import type { Produkt } from '@/lib/typer'
import { cn } from '@/lib/utils'

/**
 * Ta in en lista: klistra in packlistan från ett kalkylark, en annan packapp eller vanlig text, eller välj en CSV-fil. Raderna
 * visas så att man kan rätta dem, och först när man trycker på Lägg till sparas de i förrådet. Listan läses i webbläsaren.
 */
export function FranLista({
  forrad,
  onTillagda,
  onTillbaka,
  onAndrad,
}: {
  forrad: readonly { namn: string; produkt_id: string | null }[]
  onTillagda: (saker: { sakId: string; namn: string }[]) => void
  onTillbaka: () => void
  /** Något är inklistrat som inte är sparat, så att panelen frågar innan den stängs. */
  onAndrad?: (andrad: boolean) => void
}) {
  const id = useId()
  const { namn: mittNamn } = useApp()
  const [text, setText] = useState('')
  const [rader, setRader] = useState<Importrad[] | null>(null)
  const [forMange, setForMange] = useState(false)
  const [oppen, setOppen] = useState<string | null>(null)
  const [fel, setFel] = useState('')
  const [sparar, setSparar] = useState(false)
  // Märken och modeller i katalogen som namnen pekar ut. Kommer efter listan, som går att använda under tiden.
  const [katalog, setKatalog] = useState<{ forslag: Map<string, Katalogforslag>; produkter: Produkt[] }>({ forslag: new Map(), produkter: [] })
  const omgang = useRef(0)
  // Raden man väljer märke och modell till, och söktexten när man har svarat ja på en modell med flera storlekar.
  const [valjer, setValjer] = useState<{ id: string; sok: string } | null>(null)
  const filfalt = useRef<HTMLInputElement>(null)
  const rubrik = useRef<HTMLHeadingElement>(null)

  const andrad = text.trim() !== '' || rader !== null
  useEffect(() => {
    onAndrad?.(andrad)
    return () => onAndrad?.(false)
  }, [andrad, onAndrad])

  function visa(lista: string) {
    const r = lasLista(lista, forrad, mittNamn ?? '')
    if (r.rader.length === 0) return setFel('Vi hittade inga saker. Klistra in listan med en sak på varje rad.')
    setFel('')
    setOppen(null)
    setForMange(r.forMange)
    // Det som måste rättas står först. Ordningen ändras inte när man rättar.
    setRader([...r.rader].sort((a, b) => Number(radfel(b) !== null) - Number(radfel(a) !== null)))
    const nu = ++omgang.current
    setKatalog({ forslag: new Map(), produkter: [] })
    void hamtaKatalogforslag(r.rader.map((x) => x.falt.namn)).then((k) => nu === omgang.current && setKatalog(k))
    // Knappen man tryckte på är borta, så fokus går till rubriken på nästa steg, som också hamnar överst.
    window.requestAnimationFrame(() => {
      rubrik.current?.focus({ preventScroll: true })
      rubrik.current?.scrollIntoView({ block: 'center' })
    })
  }

  async function valjFil(e: ChangeEvent<HTMLInputElement>) {
    const fil = e.target.files?.[0]
    e.target.value = ''
    if (!fil) return
    if (fil.size > MAX_FIL_BYTE) return setFel('Filen är för stor. Den får vara högst 1 MB.')
    try {
      const svar = lasFiltext(new Uint8Array(await fil.arrayBuffer()))
      if (!svar.ok) return setFel(svar.fel)
      setText(svar.text)
      visa(svar.text)
    } catch {
      setFel('Det gick inte att läsa filen.')
    }
  }

  const andra = (ny: Importrad) => setRader((r) => r && r.map((x) => (x.id === ny.id ? ny : x)))

  /** Tillbaka till listan, på raden man kom från. */
  function tillRaden(radId: string) {
    setValjer(null)
    window.requestAnimationFrame(() => {
      const knapp = document.getElementById(`${id}-valj-${radId}`)
      knapp?.focus({ preventScroll: true })
      knapp?.scrollIntoView({ block: 'center' })
    })
  }

  function valj(rad: Importrad, produkt: Produkt, storlek: string | null) {
    andra(medProdukt(rad, produkt, storlek))
    tillRaden(rad.id)
  }

  async function laggTill() {
    if (!supabase || !rader || sparar) return
    const { saker } = attLaggaTill(rader)
    if (saker.length === 0) return
    setSparar(true)
    setFel('')
    const { data, error } = await supabase.from('forradssaker').insert(saker).select('id, namn')
    setSparar(false)
    if (error || !data) return setFel('Det gick inte att lägga till. Kontrollera uppkopplingen och försök igen.')
    onTillagda((data as { id: string; namn: string }[]).map((d) => ({ sakId: d.id, namn: d.namn })))
  }

  const felrad = fel && (
    <p role="alert" className="text-sm text-destructive">
      {fel}
    </p>
  )

  if (!rader)
    return (
      <div className="space-y-4">
        <Button variant="ghost" className="-ml-3" onClick={onTillbaka}>
          <ArrowLeft className="size-4" aria-hidden />
          Till sökningen
        </Button>
        <h3 className="font-heading text-xl font-semibold">Ta in en lista</h3>
        <div className="space-y-1">
          <label htmlFor={`${id}-text`} className="block text-sm font-medium">
            Klistra in din packlista
          </label>
          <Textarea id={`${id}-text`} aria-describedby={`${id}-hjalp`} rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Tält 1700 g\nSovsäck 950 g\n2 x strumpor 80 g'} />
          <p id={`${id}-hjalp`} className="text-sm text-muted-foreground">
            Kopiera raderna i Excel, Google Kalkylark eller Anteckningar. Ta gärna med rubrikerna. Du får se allt innan något sparas.
          </p>
        </div>
        {felrad}
        <div className="flex flex-wrap gap-3">
          <Button disabled={!text.trim()} onClick={() => visa(text)}>
            Visa sakerna
          </Button>
          {/* Filfältet är dolt och öppnas av knappen. Filen läses här och laddas aldrig upp. */}
          <input ref={filfalt} type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" className="sr-only" tabIndex={-1} aria-hidden onChange={valjFil} />
          <Button variant="outline" onClick={() => filfalt.current?.click()}>
            Välj en CSV-fil
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">Har du listan i en annan app? Spara den som CSV där och välj filen här.</p>
      </div>
    )

  const valjs = valjer && rader.find((r) => r.id === valjer.id)
  if (valjs) {
    const { kategori, underkategori } = valjs.produkt?.fore ?? valjs.falt
    const marke = katalog.forslag.get((valjs.produkt?.fore ?? valjs.falt).namn)?.marke
    // Märket väljs bara när det finns i kategorin, så att listan inte blir tom.
    const markeFinns = katalog.produkter.some((p) => p.marke === marke && p.kategori === kategori && (!underkategori || p.underkategori === underkategori))
    return (
      <div className="space-y-4">
        <Button variant="ghost" className="-ml-3" onClick={() => tillRaden(valjs.id)}>
          <ArrowLeft className="size-4" aria-hidden />
          Tillbaka till listan
        </Button>
        <h3 className="font-heading text-xl font-semibold break-words">Välj märke och modell till {(valjs.produkt?.fore ?? valjs.falt).namn}</h3>
        <ProduktSok
          startText={valjer.sok || (!kategori && marke) || startsokning((valjs.produkt?.fore ?? valjs.falt).namn, underkategori)}
          startKategori={!valjer.sok && arKategori(kategori) ? kategori : undefined}
          startUnderkategori={!valjer.sok && arUnderkategori(kategori, underkategori) ? underkategori : undefined}
          startMarke={markeFinns ? marke : undefined}
          finnsRedan={new Set(forrad.flatMap((s) => (s.produkt_id ? [s.produkt_id] : [])))}
          forrad={forrad}
          onValjProdukt={(p, storlek) => valj(valjs, p, storlek)}
        />
      </div>
    )
  }

  const { saker, attRatta } = attLaggaTill(rader)
  return (
    <div className="space-y-3">
      <Button variant="ghost" className="-ml-3" disabled={sparar} onClick={() => setRader(null)}>
        <ArrowLeft className="size-4" aria-hidden />
        Ändra listan
      </Button>
      <h3 ref={rubrik} tabIndex={-1} className="font-heading text-xl font-semibold outline-none">
        Vi hittade {sakerText(rader.length)}
      </h3>
      {forMange && <p className="text-sm font-medium">Listan är längre än så. Ta in resten efteråt, högst {MAX_RADER} saker åt gången.</p>}
      <p className="text-sm text-muted-foreground">Kontrollera listan och bocka ur det du inte vill ha med. Vikten är för en av varje.</p>
      <ul className="divide-y divide-border">
        {rader.map((r) => (
          <Rad
            key={r.id}
            rad={r}
            knappId={`${id}-valj-${r.id}`}
            forslag={katalog.forslag.get(r.falt.namn) ?? null}
            finnsRedan={r.produkt !== null && forrad.some((s) => s.produkt_id === r.produkt?.id)}
            oppen={oppen === r.id}
            onOppna={() => setOppen(oppen === r.id ? null : r.id)}
            onAndra={andra}
            onValj={() => setValjer({ id: r.id, sok: '' })}
            onJa={(modell) => {
              const enda = endaProdukten(modell)
              if (enda) valj(r, enda, null)
              else setValjer({ id: r.id, sok: produktnamn(modell) })
            }}
          />
        ))}
      </ul>
      {/* Fast längst ner i panelen, eftersom listan kan vara lång. */}
      <div className="sticky -bottom-5 -mx-1 space-y-2 border-t border-border bg-card px-1 pt-3 pb-5">
        {attRatta > 0 && (
          <p role="status" className="text-sm font-medium text-accent-strong">
            {attRatta === 1 ? '1 sak följer inte med förrän du har rättat den.' : `${attRatta} saker följer inte med förrän du har rättat dem.`}
          </p>
        )}
        {felrad}
        <Button className="w-full" disabled={sparar || saker.length === 0} onClick={laggTill}>
          {sparar ? 'Lägger till …' : `Lägg till ${sakerText(saker.length)}`}
        </Button>
      </div>
    </div>
  )
}

/**
 * En sak i listan: kryssrutan, det som är läst, valet av märke och modell, och Ändra, som fäller ut fälten. Känner
 * katalogen igen modellen frågar raden om det är den, och byter aldrig något själv.
 */
function Rad({
  rad,
  knappId,
  forslag,
  finnsRedan,
  oppen,
  onOppna,
  onAndra,
  onValj,
  onJa,
}: {
  rad: Importrad
  knappId: string
  forslag: Katalogforslag | null
  /** Produkten man har valt ligger redan i förrådet. */
  finnsRedan: boolean
  oppen: boolean
  onOppna: () => void
  onAndra: (r: Importrad) => void
  onValj: () => void
  onJa: (modell: NonNullable<Katalogforslag['modell']>) => void
}) {
  const id = useId()
  const { falt } = rad
  const fel = radfel(rad)
  const vald = arVald(rad)
  const satt = (f: Partial<SakFalt>) => onAndra({ ...rad, falt: { ...falt, ...f } })
  const under = [
    falt.kategori && kategoriFor(falt.kategori).etikett,
    falt.typ !== 'ryggsack' && TYPNAMN[falt.typ as keyof typeof TYPNAMN],
    rad.produkt?.version,
    rad.produkt?.storlek && `Storlek ${rad.produkt.storlek}`,
    (rad.produkt ? finnsRedan : rad.finnsRedan) && 'Finns redan i ditt förråd',
    rad.barsAv && `Bärs av ${rad.barsAv}`,
  ].filter(Boolean)
  const modell = !rad.produkt && !rad.nejTack ? forslag?.modell : null
  const viktG = /^\d+$/.test(falt.vikt) ? Number(falt.vikt) : null
  return (
    <li className="py-1">
      <div className="flex items-center gap-2">
        <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2">
          <input type="checkbox" checked={vald} onChange={(e) => onAndra({ ...rad, val: e.target.checked })} className="size-5 shrink-0 accent-primary" />
          <span className="min-w-0 flex-1 break-words">
            {falt.antal !== '1' && `${falt.antal} × `}
            {falt.namn}
            {under.length > 0 && <span className="block text-sm text-muted-foreground">{under.join(' · ')}</span>}
            {fel && vald && <span className="block text-sm font-medium text-accent-strong">{fel}</span>}
          </span>
          <span className="shrink-0 text-sm tabular-nums">{viktG !== null ? formateraVikt(viktG) : falt.vikt ? 'Oklar vikt' : 'Vikt saknas'}</span>
        </label>
        <IkonKnapp etikett={`Ändra ${falt.namn}`} aria-expanded={oppen} onClick={onOppna}>
          <Pencil className="size-4" aria-hidden />
        </IkonKnapp>
      </div>
      {vald && (
        <div className="flex flex-wrap items-center gap-x-4 pl-8 text-sm">
          {modell ? (
            <>
              <p className="w-full break-words">Är det {produktnamn(modell)}?</p>
              <button id={knappId} type="button" className={cn(textlankStil, 'min-w-11 font-semibold')} onClick={() => onJa(modell)}>
                Ja<span className="sr-only">, {falt.namn} är {produktnamn(modell)}</span>
              </button>
              <button type="button" className={cn(textlankStil, 'min-w-11')} onClick={() => onAndra({ ...rad, nejTack: true })}>
                Nej<span className="sr-only">, {falt.namn} är något annat</span>
              </button>
            </>
          ) : (
            (rad.produkt || kanVaraIKatalogen(falt.kategori)) && <button id={knappId} type="button" className={textlankStil} onClick={onValj}>
              {rad.produkt ? 'Byt märke och modell' : 'Välj märke och modell'}
              <span className="sr-only"> till {falt.namn}</span>
            </button>
          )}
          {rad.produkt && (
            <button type="button" className={textlankStil} onClick={() => onAndra(utanProdukt(rad))}>
              Ta bort valet<span className="sr-only"> av {falt.namn}</span>
            </button>
          )}
        </div>
      )}
      {oppen && (
        <div className="grid grid-cols-2 gap-3 pt-1 pb-4">
          {/* Med en produkt ur katalogen kommer namnet och kategorin därifrån. */}
          {!rad.produkt && (
          <div className="col-span-2 space-y-1">
            <label htmlFor={`${id}-namn`} className="block text-sm font-medium">
              Namn
            </label>
            <Input id={`${id}-namn`} value={falt.namn} onChange={(e) => satt({ namn: e.target.value })} />
          </div>
          )}
          <div className="space-y-1">
            <label htmlFor={`${id}-antal`} className="block text-sm font-medium">
              Antal
            </label>
            <Input id={`${id}-antal`} inputMode="numeric" value={falt.antal} onChange={(e) => satt({ antal: e.target.value })} />
          </div>
          <div className="space-y-1">
            <label htmlFor={`${id}-vikt`} className="block text-sm font-medium">
              Vikt per styck (g)
            </label>
            <Input id={`${id}-vikt`} value={falt.vikt} onChange={(e) => satt({ vikt: e.target.value })} />
          </div>
          {!rad.produkt && (
          <div className="col-span-2 space-y-1">
            <label htmlFor={`${id}-kategori`} className="block text-sm font-medium">
              Kategori
            </label>
            <Select id={`${id}-kategori`} value={falt.kategori} onChange={(e) => onAndra(medNyKategori(rad, e.target.value))}>
              <option value="">Välj kategori</option>
              {KATEGORIER.map((k) => (
                <option key={k.nyckel} value={k.nyckel}>
                  {k.etikett}
                </option>
              ))}
            </Select>
          </div>
          )}
          {!rad.produkt && underkategorierFor(falt.kategori).length > 1 && (
            <div className="col-span-2 space-y-1">
              <label htmlFor={`${id}-sort`} className="block text-sm font-medium">
                Sort (frivilligt)
              </label>
              <Select id={`${id}-sort`} value={falt.underkategori} onChange={(e) => onAndra(medNyKategori(rad, falt.kategori, e.target.value))}>
                <option value="">Ingen sort</option>
                {underkategorierFor(falt.kategori).map((u) => (
                  <option key={u.nyckel} value={u.nyckel}>
                    {u.etikett}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>
      )}
    </li>
  )
}
