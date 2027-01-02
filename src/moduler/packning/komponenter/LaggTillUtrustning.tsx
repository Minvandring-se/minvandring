import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { Antalsval } from '@/components/ui/antalsval'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { textlankStil } from '@/components/ui/knappStil'
import { Panel } from '@/components/ui/panel'
import { Segmentval } from '@/components/ui/segmentval'
import { SokFalt } from '@/components/ui/sokfalt'
import { Select } from '@/components/ui/select'
import { useEffect, useId, useRef, useState } from 'react'
import { arKategori, faltFran, KATEGORIER, kategoriFor, medKategori, medUnderkategori, tolkaSak, TYPVAL, typEfterVal, underkategorierFor, type SakVarden, anvandsIText, kokssaker, listnamn, matcharSok, patrontext, useEgnaKok, useKatalogsok, versionstext, type KategoriNyckel } from '@/moduler/utrustning'
import { useTillPacklistan, type Maltur } from '@/moduler/packning/hookar/useTillPacklistan'
import { sparaNyaSaker } from '@/moduler/packning/hookar/usePacklista'
import { Katalogtraffar, ValtUrKatalogen } from '@/moduler/packning/komponenter/Katalogval'
import { Kategoriband } from '@/moduler/packning/komponenter/Kategoriband'
import { Packplanfot, Packplanrader } from '@/moduler/packning/komponenter/Packplan'
import { medProdukt, medStorlek, sakerFranKatalogen, utanEgna, type Valdaprodukter } from '@/moduler/packning/logik/katalogval'
import type { Bars } from '@/moduler/packning/logik/packlista'
import { MAX_PACKANTAL } from '@/moduler/packning/logik/radandring'
import { laggTillText, medAntal, medKok, sakerPerKategori, sakvikttext, urvalstext, valdaSaker, type Valda } from '@/moduler/packning/logik/valdaSaker'
import { hallIhop } from '@/lib/texter'
import type { Forradssak, Produkt } from '@/lib/typer'
import { cn } from '@/lib/utils'

type Vem = 'jag' | 'gemensam' | 'alla'

const VEM: readonly { varde: Vem; namn: string; forklaring: string }[] = [
  { varde: 'jag', namn: 'Jag', forklaring: 'Dina egna saker, som du tar med.' },
  { varde: 'gemensam', namn: 'Gemensamt', forklaring: 'Till exempel tält eller kök. Du bär det åt gruppen.' },
  { varde: 'alla', namn: 'Alla var sin', forklaring: 'Var och en väljer sin egen, till exempel sovsäck.' },
]

/**
 * Vart sakerna ska. I en tur ser man vad som händer med varje sak innan något sparas, och väljer där vem som tar med den
 * (samma förhandsvisning som från Mitt förråd). I en av ens egna packlistor gäller Vem tar med det? allt på en gång.
 */
type Lagtill =
  | { tur: Maltur & { namn: string }; /** Tar emot texten om det som hände. */ onKlar: (text: string) => void }
  | {
      /** Sakerna med antalet man valde, som kan vara ett annat än i förrådet. utanForrad är id:na på dem ur katalogen som inte sparas där. */
      onLaggTill: (saker: Forradssak[], bars: Bars, utanForrad: ReadonlySet<string>) => Promise<boolean>
    }

/**
 * Lägg till utrustning i en packlista: saker ur ens förråd, ur katalogen eller en ny egen sak. Samma sökning visar förrådet
 * först och sedan katalogen. Ett tryck på plus tar med en, och fler tryck tar med fler. Det man väljer ligger kvar när man
 * söker på något annat. Saken kopieras in, så att en ändring i förrådet inte ändrar listan.
 */
export function LaggTillUtrustning({
  saker,
  mittId,
  iListan = new Set(),
  produkterIListan = new Set(),
  onForsokIgen,
  mal,
  onNySak,
  onStang,
}: {
  saker: Forradssak[] | null | 'fel'
  mittId: string
  /** Sakerna i förrådet som redan finns i turens packlista. De går att välja, men märks. */
  iListan?: ReadonlySet<string>
  /** Produkterna i katalogen som redan finns i turens packlista. */
  produkterIListan?: ReadonlySet<string>
  onForsokIgen: () => void
  mal: Lagtill
  /** Sparar en ny egen sak i packlistan, och med sparaIForradet också i Mitt förråd. */
  onNySak: (varden: SakVarden, bars: Bars, sparaIForradet: boolean) => Promise<boolean>
  onStang: () => void
}) {
  const [vem, setVem] = useState<Vem>('jag')
  const [lage, setLage] = useState<'forrad' | 'ny'>('forrad')
  const [sok, setSok] = useState('')
  const [kategori, setKategori] = useState<KategoriNyckel | ''>('')
  const [valda, setValda] = useState<Valda>(new Map())
  const [valdaProdukter, setValdaProdukter] = useState<Valdaprodukter>(new Map())
  /** Sakerna ur katalogen sparas också i förrådet, om man inte säger nej. */
  const [katalogIForradet, setKatalogIForradet] = useState(true)
  const [falt, setFalt] = useState(() => faltFran())
  const [sparaIForradet, setSparaIForradet] = useState(false)
  const [fel, setFel] = useState<string | null>(null)
  const [sparar, setSparar] = useState(false)
  /** Sakerna på väg in i turen, som de var när man gick vidare. null medan man väljer. */
  const [granskas, setGranskas] = useState<Forradssak[] | null>(null)
  const id = useId()
  const rubrik = useRef<HTMLHeadingElement>(null)
  const toppen = useRef<HTMLDivElement>(null)
  const tur = 'tur' in mal ? mal.tur : null
  const urKatalogen = sakerFranKatalogen(valdaProdukter)
  const plan = useTillPacklistan(granskas ?? [], granskas ? tur : null, { antal: new Map([...valda, ...urKatalogen.map((s) => [s.id, s.antal] as const)]) })
  const bars: Bars = vem === 'alla' ? { som: 'alla' } : { som: vem, id: mittId }

  const allaSaker = Array.isArray(saker) ? saker : []
  const { kok } = useEgnaKok()
  const kokLista = Array.isArray(kok) ? kok : []
  // Ett kök väljer alla sina delar, och en del går sedan att ta bort för just den här turen.
  const kokMedDelar = kokLista.map((k) => ({ kok: k, delar: kokssaker(k, allaSaker) })).filter((k) => k.delar.length > 0)
  const katalog = useKatalogsok({ text: sok, kategori })
  const traffar = katalog.svar && 'modeller' in katalog.svar ? katalog.svar : null
  const hittade = new Set(traffar?.modeller.flatMap((m) => m.varianter.map((v) => v.id)))
  // Det man redan har står i förrådet och inte en gång till i katalogen, också när bara katalogens sökord hittade det.
  const lista = allaSaker.filter((s) => (!kategori || kategoriFor(s.kategori).nyckel === kategori) && (matcharSok(s, sok) || (s.produkt_id !== null && hittade.has(s.produkt_id))))
  const egna = new Set(allaSaker.flatMap((s) => s.produkt_id ?? []))
  const modeller = traffar ? utanEgna(traffar.modeller, egna) : null
  const visade = new Set(modeller?.flatMap((m) => m.varianter.map((v) => v.id)))
  const attLaggaTill = [...valdaSaker(allaSaker, valda), ...urKatalogen]
  // Med en sökning eller en kategori står förrådet i ett band och katalogen i nästa. Annars är förrådet delat per kategori.
  const perKategori = sakerPerKategori(lista)
  const grupper = katalog.sokbar && lista.length > 0 ? [{ nyckel: 'forrad', etikett: 'Ditt förråd', saker: perKategori.flatMap((g) => g.saker) }] : perKategori
  const katalogval = {
    valda: valdaProdukter,
    iListan: produkterIListan,
    onAntal: (p: Produkt, antal: number) => setValdaProdukter((v) => medProdukt(v, p, antal)),
    onStorlek: (produktId: string, storlek: string | null) => setValdaProdukter((v) => medStorlek(v, produktId, storlek)),
  }

  const steg = granskas ? 'granska' : lage
  const forraSteget = useRef(steg)
  useEffect(() => {
    if (forraSteget.current === steg) return
    forraSteget.current = steg
    // Knappen man tryckte på är borta, så fokus går till stegets rubrik. I Ny egen sak går det till namnet.
    if (steg !== 'ny') rubrik.current?.focus({ preventScroll: true })
    // Väljaren kan vara lång, så förhandsvisningen börjar alltid överst.
    if (steg === 'granska') toppen.current?.scrollIntoView({ block: 'nearest' })
  }, [steg])

  async function sparaITuren() {
    const text = await plan.spara({ saker: urKatalogen, iForradet: katalogIForradet })
    if (text === null || !('tur' in mal)) return
    if (katalogIForradet && urKatalogen.length > 0) onForsokIgen()
    mal.onKlar(text)
  }

  async function spara() {
    setFel(null)
    let ok: boolean
    if (lage === 'ny') {
      const tolkad = tolkaSak(falt)
      if (!tolkad.ok) {
        setFel(tolkad.fel)
        return
      }
      setSparar(true)
      ok = await onNySak(tolkad.varden, bars, sparaIForradet)
    } else {
      // Antalet i förrådet säger hur många man har kvar hemma. Det man nyss valde ur katalogen har man inga andra av.
      if ('tur' in mal) return setGranskas([...allaSaker.filter((s) => valda.has(s.id)), ...urKatalogen.map((s) => ({ ...s, antal: 1 }))])
      setSparar(true)
      const iForradet = katalogIForradet && urKatalogen.length > 0
      // Förrådet först, så att raderna kan minnas sakerna. Ett nytt försök lägger inte dit dem en gång till.
      ok = (!iForradet || (await sparaNyaSaker(urKatalogen))) && (await mal.onLaggTill(attLaggaTill, bars, new Set(iForradet ? [] : urKatalogen.map((s) => s.id))))
      if (ok && iForradet) onForsokIgen()
    }
    setSparar(false)
    if (!ok) setFel('Det gick inte att spara. Kontrollera uppkopplingen och försök igen.')
  }

  return (
    <Panel
      etikett="Lägg till utrustning"
      onStang={onStang}
      rubrik={
        <h2 ref={rubrik} tabIndex={-1} className="text-2xl break-words outline-none">
          {granskas && tur ? `Lägg till i ${tur.namn}` : lage === 'ny' ? 'Ny egen sak' : 'Lägg till utrustning'}
        </h2>
      }
      underRubrik={lage === 'forrad' && !granskas && <SokFalt etikett="Sök i ditt förråd och i katalogen" doldEtikett varde={sok} onAndra={setSok} placeholder="Sök i förrådet och katalogen" className="pt-2" />}
      fot={
        granskas && tur ? (
          <Packplanfot plan={plan} namn={tur.namn} onSpara={() => void sparaITuren()} onStang={onStang} />
        ) : tur && lage === 'forrad' ? (
          <div className="flex items-center justify-between gap-4">
            <p aria-live="polite" className="min-w-0 text-sm tabular-nums">
              {attLaggaTill.length === 0 ? <span className="text-muted-foreground">Välj det du vill ta med</span> : <span className="font-medium">{hallIhop(urvalstext(attLaggaTill))}</span>}
            </p>
            <Button size="lg" className="shrink-0" onClick={() => void spara()} disabled={attLaggaTill.length === 0}>
              Nästa
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <p id={`${id}-vem`} className="text-sm font-semibold">
                Vem tar med det?
              </p>
              <Segmentval aria-labelledby={`${id}-vem`} segment={VEM} vald={vem} onValj={setVem} />
              {/* På låga skärmar behövs platsen till listan, men skärmläsare läser alltid förklaringen. */}
              <p aria-live="polite" className="text-sm text-muted-foreground [@media(max-height:43rem)]:sr-only">
                {VEM.find((v) => v.varde === vem)!.forklaring}
              </p>
            </div>
            {lage === 'forrad' && urKatalogen.length > 0 && <SparaUrKatalogen vald={katalogIForradet} onValj={setKatalogIForradet} />}
            {fel && (
              <p role="alert" className="text-sm text-destructive">
                {fel}
              </p>
            )}
            <Button size="lg" className="w-full tabular-nums" onClick={spara} disabled={sparar || (lage === 'forrad' && attLaggaTill.length === 0)}>
              {sparar ? 'Sparar …' : lage === 'ny' ? 'Spara' : hallIhop(laggTillText(attLaggaTill))}
            </Button>
          </div>
        )
      }
    >
      <div>
        {granskas ? (
          <>
            <div ref={toppen} className="mb-4 flex scroll-mt-4 items-center justify-between gap-3 rounded-ruta bg-muted px-4 py-2">
              <p className="min-w-0 font-medium">{urKatalogen.length === 0 ? 'Ur ditt förråd' : urKatalogen.length === granskas.length ? 'Ur katalogen' : 'Ur ditt förråd och katalogen'}</p>
              <button type="button" disabled={plan.sparar} onClick={() => setGranskas(null)} className={cn(textlankStil, 'shrink-0')}>
                Ändra valet
              </button>
            </div>
            {urKatalogen.length > 0 && (
              // Överst, så att man ser att sakerna också hamnar i förrådet innan man sparar.
              <div className="mb-4">
                <SparaUrKatalogen vald={katalogIForradet} sparar={plan.sparar} onValj={setKatalogIForradet} />
              </div>
            )}
            <Packplanrader plan={plan} />
          </>
        ) : lage === 'forrad' ? (
          // I mobil är rutan alltid hög, så att sökfältet inte flyttar sig när träffarna blir färre.
          <div className="space-y-4 max-md:min-h-[calc(90dvh-15rem)]">
            <Select aria-label="Kategori" value={kategori} onChange={(e) => setKategori(arKategori(e.target.value) ? e.target.value : '')}>
              <option value="">Alla kategorier</option>
              {KATEGORIER.map((k) => (
                <option key={k.nyckel} value={k.nyckel}>
                  {k.etikett}
                </option>
              ))}
            </Select>
            {saker === null && (
              <Laddar text="Hämtar ditt förråd" className="space-y-2">
                <Skelett className="h-11 rounded-lg" />
                <Skelett className="h-11 rounded-lg" />
              </Laddar>
            )}
            {saker === 'fel' && <Laddfel vad="ditt förråd" onForsokIgen={onForsokIgen} />}
            {Array.isArray(saker) && lista.length === 0 && (
              katalog.sokbar && saker.length > 0 ? (
                <p className="text-sm text-muted-foreground">Inget i ditt förråd matchar.</p>
              ) : (
                !katalog.sokbar && <TomtLage kompakt text={saker.length === 0 ? 'Ditt förråd är tomt. Sök eller välj en kategori, så visas sakerna i katalogen.' : 'Inga saker i förrådet matchar.'} />
              )
            )}
            <ValtUrKatalogen produkter={[...valdaProdukter.values()].map((v) => v.produkt).filter((p) => !visade.has(p.id))} {...katalogval} />
            {lista.length > 0 && (
              // Banden går kant i kant, också med strecket under rubriken.
              <div>
                {kokMedDelar.length > 0 && !sok.trim() && (!kategori || kategori === 'kok') && (
                  <section aria-labelledby={`${id}-egna-kok`}>
                    <Kategoriband id={`${id}-egna-kok`} className="-mx-5 px-5 sm:-mx-6">
                      Anpassade kök
                    </Kategoriband>
                    <p className="pt-2 text-sm text-muted-foreground">Välj ett kök, så väljs allt som ingår. Ändra sedan delarna nedanför.</p>
                    <ul className="divide-y divide-border">
                      {kokMedDelar.map(({ kok: k, delar }) => {
                        const antalValda = delar.filter((d) => valda.has(d.id)).length
                        const alla = antalValda === delar.length
                        return (
                          <li key={k.id}>
                            <label className="flex min-h-14 cursor-pointer items-center gap-3 py-1.5">
                              <span className="min-w-0 flex-1 break-words">
                                <span className="block font-medium">{k.namn}</span>
                                <span className="block text-sm text-muted-foreground">
                                  {antalValda > 0 && !alla ? `${antalValda} av ${delar.length} delar valda` : delar.length === 1 ? '1 del' : `${delar.length} delar`}
                                </span>
                              </span>
                              <span className="flex size-11 shrink-0 items-center justify-center">
                                <input
                                  type="checkbox"
                                  checked={alla}
                                  // Några av delarna valda: rutan visar ett streck.
                                  ref={(el) => {
                                    if (el) el.indeterminate = antalValda > 0 && !alla
                                  }}
                                  onChange={() => setValda((v) => medKok(v, delar, !alla))}
                                  className="size-5 accent-primary"
                                />
                              </span>
                            </label>
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                )}
                {grupper.map((g) => (
                  <section key={g.nyckel} aria-labelledby={`${id}-${g.nyckel}`}>
                    <Kategoriband id={`${id}-${g.nyckel}`} className="-mx-5 px-5 sm:-mx-6">
                      {g.etikett}
                    </Kategoriband>
                    <ul className="divide-y divide-border">
                      {g.saker.map((s) => {
                        const antal = valda.get(s.id) ?? 0
                        const version = versionstext(s)
                        const patron = patrontext(s)
                        const iKok = anvandsIText(s.id, kokLista)
                        return (
                          <li key={s.id} className="flex min-h-14 items-center gap-3 py-1.5">
                            <span className="min-w-0 flex-1 break-words">
                              <span className="block font-medium">
                                {listnamn(s)}
                                {version && <span className="font-normal text-muted-foreground"> {version}</span>}
                              </span>
                              <span className="block text-sm text-muted-foreground tabular-nums">{hallIhop(sakvikttext(s, antal))}</span>
                              {patron && <span className="block text-sm text-muted-foreground">{hallIhop(patron)}</span>}
                              {iListan.has(s.id) && <span className="block text-sm font-medium text-primary">Finns i listan</span>}
                              {iKok && <span className="block text-sm text-muted-foreground">{iKok}</span>}
                            </span>
                            <Antalsval namn={[listnamn(s), version].filter(Boolean).join(' ')} antal={antal} max={MAX_PACKANTAL} onAntal={(n) => setValda((v) => medAntal(v, s.id, n))} />
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}
            {katalog.sokbar && (
              <Katalogtraffar
                // En ny sökning börjar om med de första träffarna.
                key={`${kategori}|${sok}`}
                modeller={katalog.svar && 'fel' in katalog.svar ? 'fel' : modeller}
                avkortad={traffar?.avkortad ?? false}
                narmast={traffar?.narmast ?? false}
                sok={katalog.harText ? sok : ''}
                kategoriVald={kategori !== ''}
                harEgna={(traffar?.modeller.length ?? 0) > 0}
                onSok={(text) => {
                  setSok(text)
                  setKategori('')
                }}
                onForsokIgen={katalog.forsokIgen}
                {...katalogval}
              />
            )}
            <Button
              variant="outline"
              onClick={() => {
                // Det man sökte på är oftast namnet på saken.
                if (!falt.namn.trim() && sok.trim()) setFalt({ ...(kategori && !falt.kategori ? medKategori(falt, kategori) : falt), namn: sok.trim() })
                setLage('ny')
              }}
            >
              Ny egen sak
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1">
              <label htmlFor={`${id}-namn`} className="block font-semibold">
                Namn
              </label>
              <Input id={`${id}-namn`} autoFocus className="scroll-mt-12" value={falt.namn} onChange={(e) => setFalt({ ...falt, namn: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label htmlFor={`${id}-kategori`} className="block font-semibold">
                Kategori
              </label>
              <Select id={`${id}-kategori`} value={falt.kategori} onChange={(e) => setFalt(medKategori(falt, e.target.value))}>
                <option value="">Välj kategori</option>
                {KATEGORIER.map((k) => (
                  <option key={k.nyckel} value={k.nyckel}>
                    {k.etikett}
                  </option>
                ))}
              </Select>
            </div>
            {underkategorierFor(falt.kategori).length > 1 && (
              <div className="space-y-1">
                <label htmlFor={`${id}-underkategori`} className="block font-semibold">
                  Sort <span className="font-normal text-muted-foreground">(frivilligt)</span>
                </label>
                <Select
                  id={`${id}-underkategori`}
                  value={falt.underkategori}
                  onChange={(e) => setFalt(medUnderkategori(falt, e.target.value))}
                >
                  <option value="">Annat i {kategoriFor(falt.kategori).etikett.toLowerCase()}</option>
                  {underkategorierFor(falt.kategori).map((u) => (
                    <option key={u.nyckel} value={u.nyckel}>
                      {u.etikett}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor={`${id}-vikt`} className="block font-semibold">
                  Vikt i gram
                </label>
                <Input id={`${id}-vikt`} inputMode="numeric" value={falt.vikt} onChange={(e) => setFalt({ ...falt, vikt: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label htmlFor={`${id}-antal`} className="block font-semibold">
                  Antal
                </label>
                <Input id={`${id}-antal`} inputMode="numeric" value={falt.antal} onChange={(e) => setFalt({ ...falt, antal: e.target.value })} />
              </div>
            </div>
            {/* Samma viktval som i förrådet. Ingen ikryssad betyder att saken ligger i ryggsäcken. */}
            <fieldset className="space-y-2">
              <legend className="mb-1 font-semibold">Vikten</legend>
              {TYPVAL.map((v) => (
                <label key={v.typ} className="flex min-h-11 cursor-pointer items-center gap-3 py-1">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-primary"
                    checked={falt.typ === v.typ}
                    aria-describedby={`${id}-${v.typ}`}
                    onChange={(e) => setFalt({ ...falt, typ: typEfterVal(v.typ, e.target.checked) })}
                  />
                  <span>
                    <span className="block font-medium">{v.etikett}</span>
                    <span id={`${id}-${v.typ}`} className="block text-sm text-muted-foreground">
                      {v.hjalp}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1">
              <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={sparaIForradet} aria-describedby={`${id}-forrad`} onChange={(e) => setSparaIForradet(e.target.checked)} />
              <span>
                <span className="block font-medium">Spara också i Mitt förråd</span>
                <span id={`${id}-forrad`} className="block text-sm text-muted-foreground">
                  Då kan du välja den igen till nästa tur
                </span>
              </span>
            </label>
            <Button variant="outline" onClick={() => setLage('forrad')}>
              Tillbaka till sökningen
            </Button>
          </div>
        )}
      </div>
    </Panel>
  )
}

/** Om sakerna ur katalogen också ska ligga i Mitt förråd. Förvalt, så att man hittar dem till nästa tur. */
function SparaUrKatalogen({ vald, sparar, onValj }: { vald: boolean; sparar?: boolean; onValj: (vald: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1">
      <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={vald} disabled={sparar} onChange={(e) => onValj(e.target.checked)} />
      <span className="min-w-0 font-medium">Spara det från katalogen i Mitt förråd</span>
    </label>
  )
}
