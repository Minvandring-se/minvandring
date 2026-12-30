import { Check, ChevronDown, ClipboardList, History, Plus } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { TomtLage } from '@/components/app/TomtLage'
import { IngaTraffar } from '@/moduler/utrustning/komponenter/IngaTraffar'
import { Kategoriikon } from '@/moduler/utrustning/komponenter/Kategoriikon'
import { Laddfel } from '@/components/app/Laddfel'
import { FranLista } from '@/moduler/utrustning/komponenter/FranLista'
import { FranTur } from '@/moduler/utrustning/komponenter/FranTur'
import { Granskad } from '@/moduler/utrustning/komponenter/Granskad'
import { KokSteg } from '@/moduler/utrustning/komponenter/KokSteg'
import { StorlekSteg } from '@/moduler/utrustning/komponenter/StorlekSteg'
import { granskning } from '@/moduler/utrustning/logik/granskning'
import { arKlader, viktstorlekText } from '@/moduler/utrustning/logik/produktegenskaper'
import { SokFalt } from '@/components/ui/sokfalt'
import { Select } from '@/components/ui/select'
import { KATEGORIER, arKategori, arUnderkategori, katalogvikt, kategoriFor, underkategoriFor, underkategorierFor, type KategoriNyckel, type SaknadGrundsak, type UnderkategoriNyckel } from '@/moduler/utrustning/logik/forrad'
import {
  antalText,
  grupperaModeller,
  markenMedAntal,
  produktnamn,
  sakFranProdukt,
  sorteraTraffar,
  variantnamn,
  varianterEfterModellval,
  varianterText,
  type Marke,
  type Modell,
} from '@/moduler/utrustning/logik/produktsok'
import { gArAttSoka, sokfilter, type Sokforslag } from '@/moduler/utrustning/logik/katalogsokning'
import { KOKVARMARE } from '@/moduler/utrustning/logik/kokkarl'
import { allaSidor } from '@/lib/allaSidor'
import { supabase } from '@/lib/supabase'
import type { Produkt } from '@/lib/typer'
import { useApp } from '@/hooks/useApp'
import { cn } from '@/lib/utils'
import { textlankStil } from '@/components/ui/knappStil'

interface Props {
  /** Produkterna som redan ligger i förrådet, för att visa det i träfflistan. */
  finnsRedan: ReadonlySet<string>
  /** Förrådets saker, för att se vad som redan finns när man hämtar från en tur. */
  forrad: readonly { namn: string; produkt_id: string | null }[]
  /** De tunga sakerna man saknar, som snabbval innan man har sökt. */
  saknade?: readonly SaknadGrundsak[]
  /** En sak har lagts i förrådet. Rutan står kvar, så att man kan lägga till fler. */
  onTillagd?: (sakId: string, namn: string) => void
  /** Kategorin som är vald när rutan öppnas, till exempel från en uppmaning i De fyra tunga. */
  startKategori?: KategoriNyckel
  /** Underkategorin som är vald när rutan öppnas, och som följer med till Lägg till egen sak. */
  startUnderkategori?: UnderkategoriNyckel
  /** Användaren vill skriva in saken själv med alla uppgifter. Namnet följer med, och den valda kategorin som förval. */
  onEgen?: (soktext: string, kategori?: KategoriNyckel, underkategori?: UnderkategoriNyckel) => void
  /**
   * Man väljer en enda sak till något annat, till exempel en rad i turens packlista. Kategorin är då låst, och en produkt
   * som redan ligger i förrådet väljs i stället för att läggas dit en gång till.
   */
  onValjBefintlig?: (produktId: string) => void
  /** Rutan öppnas med Ta in en lista, i stället för med sökningen. */
  borjaMedLista?: boolean
  /** Man väljer produkten till en sak som redan finns eller en rad i en lista. Då läggs inget i förrådet här. */
  onValjProdukt?: (produkt: Produkt, storlek: string | null) => void
  /** Söktexten och märket som är ifyllda när rutan öppnas. */
  startText?: string
  startMarke?: string
  /** En lista är inklistrad men inte tillagd än, så att rutan frågar innan den stängs. */
  onListaAndrad?: (andrad: boolean) => void
}

/** Flest produkter som hämtas åt gången. Listan scrollar, så alla i en kategori ska få plats. */
const MAX_PRODUKTER = 500
/** Väntan efter senaste tangenttryckningen innan sökningen skickas. */
const FORDROJNING_MS = 250

/** Resultatet av en sökning. nyckel säger vilken kategori, underkategori, vilket märke och vilken söktext det hör till. */
type Lage = { nyckel: string; modeller: Modell[]; avkortad: boolean } | { nyckel: string; fel: true } | null

const radKlass =
  'flex min-h-14 w-full items-center gap-3 px-3 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:opacity-60'

/**
 * Första steget i Lägg till: välj kategori och märke och sök i produktkatalogen.
 * Varje modell är en rad. Har den flera storlekar väljer man en av dem, annars läggs saken till direkt.
 */
export function ProduktSok({ finnsRedan, forrad, saknade = [], startKategori, startUnderkategori, onTillagd, onEgen, onValjBefintlig, borjaMedLista = false, onListaAndrad, onValjProdukt, startText = '', startMarke = '' }: Props) {
  const id = useId()
  const [text, setText] = useState(startText)
  const [kategori, setKategori] = useState<KategoriNyckel | ''>(startKategori ?? '')
  const [underkategori, setUnderkategori] = useState<UnderkategoriNyckel | ''>(startKategori && startUnderkategori ? startUnderkategori : '')
  const [marke, setMarke] = useState(startKategori ? startMarke : '')
  // Märkena i den valda kategorin och underkategorin. Hör till valet i `for`, så att en gammal lista inte visas för ett nytt val.
  const [marken, setMarken] = useState<{ for: string; lista: Marke[] } | null>(null)
  const [lage, setLage] = useState<Lage>(null)
  const [utfalld, setUtfalld] = useState<string | null>(null)
  const [laggerTill, setLaggerTill] = useState<string | null>(null)
  const [fel, setFel] = useState('')
  // En brännare eller ett komplett kök som just har lagts i förrådet. Då visas kokkärl och bränsle som passar.
  const [kokSteg, setKokSteg] = useState<{ sakId: string; namn: string; produktId: string } | null>(null)
  // Ett klädesplagg som ska läggas till. Först väljer man sin storlek.
  const [storlekFor, setStorlekFor] = useState<Produkt | null>(null)
  // Sökningen, saker från en tur eller en lista man klistrar in.
  const [vy, setVy] = useState<'sok' | 'tur' | 'lista'>(borjaMedLista ? 'lista' : 'sok')
  // Produkterna som har lagts till sedan rutan öppnades, och det senaste som lades till.
  const [nyss, setNyss] = useState<ReadonlySet<string>>(new Set())
  const [senast, setSenast] = useState('')

  function tillagd(sakId: string, namn: string, produktId?: string) {
    if (produktId) setNyss((n) => new Set(n).add(produktId))
    setSenast(`${namn} ligger nu i ditt förråd.`)
    onTillagd?.(sakId, namn)
  }


  // Märkena hämtas en gång per kategori och underkategori, ur alla produkter där: de största har fler än databasen lämnar åt gången.
  const valt = `${kategori}|${underkategori}`
  useEffect(() => {
    if (!supabase || !kategori) return
    let avbruten = false
    const klient = supabase
    void allaSidor<Produkt>((fran, till) => {
      let fraga = klient
        .from('produkter')
        .select('id, marke, modell, version, kategori, underkategori, packvikt_g, kontrollerad, granskad, kalla_typ')
        .eq('kategori', kategori)
      if (underkategori) fraga = fraga.eq('underkategori', underkategori)
      return fraga.order('id').range(fran, till)
    }).then((rader) => {
      if (!avbruten) setMarken({ for: `${kategori}|${underkategori}`, lista: rader === 'fel' ? [] : markenMedAntal(grupperaModeller(rader)) })
    })
    return () => {
      avbruten = true
    }
  }, [kategori, underkategori])

  // Det går att söka när en kategori är vald eller när texten är lång nog.
  const harText = gArAttSoka(text)
  const sokbar = harText || kategori !== ''
  const nyckel = `${kategori}|${underkategori}|${marke}|${text}`

  useEffect(() => {
    if (!supabase || !sokbar) return
    const klient = supabase
    let avbruten = false
    const timer = window.setTimeout(async () => {
      let fraga = klient.from('produkter').select('id, marke, modell, version, kategori, underkategori, packvikt_g, kontrollerad, granskad, kalla_typ, egenskaper').limit(MAX_PRODUKTER)
      if (kategori) fraga = fraga.eq('kategori', kategori)
      if (kategori && underkategori) fraga = fraga.eq('underkategori', underkategori)
      if (marke) fraga = fraga.eq('marke', marke)
      if (harText) for (const filter of sokfilter(text)) fraga = fraga.or(filter)
      const { data, error } = await fraga.order('marke').order('modell')
      if (avbruten) return
      const produkter = (data as Produkt[] | null) ?? []
      setLage(
        error
          ? { nyckel, fel: true }
          : { nyckel, modeller: grupperaModeller(sorteraTraffar(produkter, harText ? text : '')), avkortad: produkter.length === MAX_PRODUKTER },
      )
    }, FORDROJNING_MS)
    return () => {
      avbruten = true
      window.clearTimeout(timer)
    }
  }, [text, kategori, underkategori, marke, harText, sokbar, nyckel])

  function bytKategori(varde: string) {
    setKategori(arKategori(varde) ? varde : '')
    // Underkategorin och märket hör till kategorin, så de nollställs.
    setUnderkategori('')
    setMarke('')
    setUtfalld(null)
  }

  function valj(p: Produkt) {
    if (onValjBefintlig && finnsRedan.has(p.id)) onValjBefintlig(p.id)
    else if (arKlader(p.underkategori)) {
      setFel('')
      setStorlekFor(p)
    } else void laggTill(p, null)
  }

  async function laggTill(p: Produkt, storlek: string | null) {
    if (onValjProdukt) return onValjProdukt(p, storlek)
    if (!supabase || laggerTill) return
    setLaggerTill(p.id)
    setFel('')
    const sak = sakFranProdukt(p)
    // Storleken skickas bara när den är vald, så att en sak utan storlek sparas likadant som förut.
    const rad: typeof sak & { storlek?: string } = storlek ? { ...sak, storlek } : sak
    const { data, error } = await supabase.from('forradssaker').insert(rad).select('id').single()
    setLaggerTill(null)
    if (error || !data) {
      setFel('Det gick inte att lägga till. Kontrollera uppkopplingen och försök igen.')
      return
    }
    const sakId = (data as { id: string }).id
    setStorlekFor(null)
    tillagd(sakId, sak.namn, p.id)
    if (!onValjBefintlig && (KOKVARMARE as readonly string[]).includes(p.underkategori)) setKokSteg({ sakId, namn: sak.namn, produktId: p.id })
  }

  // Resultatet gäller bara om det hör till det som är valt just nu.
  const aktuellt = sokbar && lage?.nyckel === nyckel ? lage : null
  const modeller = aktuellt && 'modeller' in aktuellt ? aktuellt.modeller : null
  const markeslista = kategori && marken?.for === valt ? marken.lista : []
  const underkategorier = kategori ? underkategorierFor(kategori) : []
  const valdEtikett = (kategori && underkategoriFor(kategori, underkategori)?.etikett) || (kategori ? kategoriFor(kategori).etikett : '')
  const upptagen = laggerTill !== null

  if (kokSteg) return <KokSteg {...kokSteg} onKlar={() => setKokSteg(null)} />
  function flerTillagda(saker: { sakId: string; namn: string }[]) {
    for (const s of saker) onTillagd?.(s.sakId, s.namn)
    setSenast(saker.length === 1 ? `${saker[0].namn} ligger nu i ditt förråd.` : `${saker.length} saker ligger nu i ditt förråd.`)
    setVy('sok')
  }
  if (vy === 'tur') return <FranTur forrad={forrad} onTillbaka={() => setVy('sok')} onTillagda={flerTillagda} />
  if (vy === 'lista') return <FranLista forrad={forrad} onTillbaka={() => setVy('sok')} onTillagda={flerTillagda} onAndrad={onListaAndrad} />
  if (storlekFor)
    return (
      <div className="space-y-3">
        <StorlekSteg valjer={!!onValjProdukt} produkt={storlekFor} sparar={upptagen} onLaggTill={(s) => void laggTill(storlekFor, s)} onTillbaka={() => setStorlekFor(null)} />
        {fel && (
          <p role="alert" className="text-sm text-destructive">
            {fel}
          </p>
        )}
      </div>
    )

  return (
    // Ligger i en Panel, som har rubriken och stängknappen.
    <div className="@container space-y-4">
      <p role="status" className={cn('flex items-center gap-2 rounded-md bg-hjortron-soft px-3 py-2 text-sm font-medium text-hjortron-strong', !senast && 'sr-only')}>
        {senast && <Check className="size-4 shrink-0" aria-hidden />}
        {senast}
      </p>
      {/* Katalogsöket överst. Fältet får fokus först när man trycker i det, så att tangentbordet inte täcker alternativen. */}
      <SokFalt etikett="Sök i katalogen på märke, modell eller version" varde={text} onAndra={setText} hjalp="Välj en träff, så fylls vikt och uppgifter i åt dig." />
      {/*
        När rutan är bred nog står kategori och märke i en smal kolumn bredvid sökningen och träffarna.
        Annars ligger allt i en kolumn. Det är samma fält i båda lägena, så söktext och val finns kvar när bredden ändras.
      */}
      <div className="grid gap-4 @2xl:grid-cols-[220px_minmax(0,1fr)] @2xl:gap-6">
      <div className="grid content-start gap-4 @md:grid-cols-2 @2xl:grid-cols-1">
        {!onValjBefintlig && (
        <div className="space-y-1">
          <label htmlFor={`${id}-kategori`} className="block text-sm font-medium">
            Kategori
          </label>
          <Select id={`${id}-kategori`} value={kategori} onChange={(e) => bytKategori(e.target.value)}>
            <option value="">Alla kategorier</option>
            {KATEGORIER.map((k) => (
              <option key={k.nyckel} value={k.nyckel}>
                {k.etikett}
              </option>
            ))}
          </Select>
        </div>
        )}

        {underkategorier.length > 1 && (
          <div className="space-y-1">
            <label htmlFor={`${id}-underkategori`} className="block text-sm font-medium">
              Sort
            </label>
            <Select
              id={`${id}-underkategori`}
              value={underkategori}
              onChange={(e) => {
                setUnderkategori(arUnderkategori(kategori, e.target.value) ? e.target.value : '')
                // Märket hör till sorten, så det nollställs.
                setMarke('')
                setUtfalld(null)
              }}
            >
              <option value="">Alla i {kategoriFor(kategori).etikett.toLowerCase()}</option>
              {underkategorier.map((u) => (
                <option key={u.nyckel} value={u.nyckel}>
                  {u.etikett}
                </option>
              ))}
            </Select>
          </div>
        )}

        {/* Visas bara när kategorin har produkter i katalogen. */}
        {markeslista.length > 0 && (
          <div className="space-y-1">
            <label htmlFor={`${id}-marke`} className="block text-sm font-medium">
              Märke
            </label>
            <Select
              id={`${id}-marke`}
              value={marke}
              onChange={(e) => {
                setMarke(e.target.value)
                setUtfalld(null)
              }}
            >
              <option value="">Alla märken</option>
              {markeslista.map((m) => (
                <option key={m.marke} value={m.marke}>
                  {m.marke} ({m.antal})
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      <div className="min-w-0 space-y-4">
      {/* Ovanför träffarna, så att det syns utan att man scrollar förbi en lång lista i mobilen. */}
      <div className="space-y-1">
        {onEgen && <button
          type="button"
          onClick={() => onEgen(text.trim(), kategori || undefined, (kategori && underkategori) || undefined)}
          className="mb-2 flex min-h-14 w-full items-center gap-3 rounded-md border border-dashed border-muted-foreground/70 px-4 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Plus className="size-5 shrink-0 text-hjortron-ikon" aria-hidden />
          <span className="min-w-0">
            <span className="block font-medium">Skapa egen produkt</span>
            <span className="block text-sm text-muted-foreground">Finns den inte i katalogen? Lägg in den själv.</span>
          </span>
        </button>}
        {!onValjBefintlig && !onValjProdukt && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="text-muted-foreground">Har du redan en packlista?</span>
          <button type="button" onClick={() => setVy('tur')} className={lank}>
            <History className="size-4" aria-hidden />
            Hämta från en tur
          </button>
          <button type="button" onClick={() => setVy('lista')} className={lank}>
            <ClipboardList className="size-4" aria-hidden />
            Ta in en lista
          </button>
        </div>
        )}
      </div>

      {/* Innan man har sökt: det som saknas och kategorierna som snabbval, i stället för en tom lista. */}
      {!sokbar && (
        <Snabbval
          saknade={saknade}
          onSaknad={(s) => {
            bytKategori(s.kategori)
            setUnderkategori(s.underkategori)
          }}
          onKategori={bytKategori}
        />
      )}

      <Traffar
        id={id}
        sokbar={sokbar}
        aktuellt={aktuellt}
        modeller={modeller}
        sok={harText ? text : null}
        kategoriVald={kategori !== ''}
        // Den valda kategorin är låst när man väljer en sak till något annat, och då finns inget annat att söka i.
        onForslag={
          onValjBefintlig
            ? undefined
            : (f) => {
                setText(f.text)
                bytKategori('')
              }
        }
        tomText={`Katalogen har inga produkter i ${valdEtikett} än.`}
        utfalld={utfalld}
        setUtfalld={setUtfalld}
        finnsRedan={finnsRedan}
        nyss={nyss}
        upptagen={upptagen}
        onValj={valj}
      />

      </div>
      </div>

      {fel && (
        <p role="alert" className="text-sm text-destructive">
          {fel}
        </p>
      )}

    </div>
  )
}

/**
 * Träffarna i katalogen: antalet, en rad per modell och laddning, fel och tomt läge. I en smal ruta, som i mobilen,
 * följer listan sidans eller rutans scroll. När rutan är bred har listan en fast höjd för ungefär fem rader och scrollar för sig.
 */
function Traffar({
  id,
  sokbar,
  aktuellt,
  modeller,
  sok,
  kategoriVald,
  onForslag,
  tomText,
  utfalld,
  setUtfalld,
  finnsRedan,
  nyss,
  upptagen,
  onValj,
}: {
  id: string
  sokbar: boolean
  aktuellt: Lage
  modeller: Modell[] | null
  /** Söktexten, eller null när man bara har valt en kategori. */
  sok: string | null
  kategoriVald: boolean
  onForslag?: (f: Sokforslag) => void
  tomText: string
  utfalld: string | null
  setUtfalld: (f: (u: string | null) => string | null) => void
  finnsRedan: ReadonlySet<string>
  nyss: ReadonlySet<string>
  upptagen: boolean
  onValj: (p: Produkt) => void
}) {
  return (
    <div className="space-y-2">
      <div aria-live="polite" className="text-sm text-muted-foreground">
        {sokbar && !aktuellt && (
          <Laddar text="Hämtar produkterna" className="space-y-2">
            <Skelett className="h-14 rounded-lg" />
            <Skelett className="h-14 rounded-lg" />
          </Laddar>
        )}
        {aktuellt && 'fel' in aktuellt && <Laddfel vad="produkterna" />}
        {/* "Inga produkter matchar" sägs bara när man har sökt. En kategori utan produkter är något annat. */}
        {modeller?.length === 0 && (sok ? <IngaTraffar sok={sok} kategoriVald={kategoriVald} onForslag={onForslag} /> : <TomtLage kompakt text={tomText} />)}
        {modeller && modeller.length > 0 && (
          <p id={`${id}-antal`} className="font-medium text-foreground">
            {antalText(modeller.length)}
            {aktuellt && 'avkortad' in aktuellt && aktuellt.avkortad && <span className="font-normal text-muted-foreground">. Skriv mer för att se fler.</span>}
          </p>
        )}
      </div>

      {modeller && modeller.length > 0 && (
        <div
          role="group"
          tabIndex={0}
          aria-labelledby={`${id}-antal`}
          className="rounded-lg border border-border bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring @2xl:max-h-96 @2xl:overflow-y-auto @2xl:overscroll-contain"
        >
          <ul className="divide-y divide-border">
            {modeller.map((m) => (
              <li key={m.nyckel}>
                {m.varianter.length === 1 ? (
                  <Produktrad
                    produkt={m.varianter[0]}
                    rubrik={produktnamn(m)}
                    underrad={m.varianter[0].version}
                    finnsRedan={finnsRedan.has(m.varianter[0].id)}
                    nyss={nyss.has(m.varianter[0].id)}
                    upptagen={upptagen}
                    onValj={onValj}
                  />
                ) : (
                  <Modellrad
                    modell={m}
                    utfalld={utfalld === m.nyckel}
                    onVaxla={() => setUtfalld((u) => (u === m.nyckel ? null : m.nyckel))}
                    finnsRedan={finnsRedan}
                    nyss={nyss}
                    upptagen={upptagen}
                    onValj={onValj}
                  />
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/** Snabbvalen innan man har sökt: de tunga sakerna man saknar och kategorierna. Ett tryck väljer kategorin, och sorten för en sak som saknas. */
function Snabbval({ saknade, onSaknad, onKategori }: { saknade: readonly SaknadGrundsak[]; onSaknad: (s: SaknadGrundsak) => void; onKategori: (k: KategoriNyckel) => void }) {
  const id = useId()
  const knapp = 'inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
  return (
    <div className="space-y-4">
      {saknade.length > 0 && (
        <section aria-labelledby={`${id}-saknas`} className="space-y-2">
          <h3 id={`${id}-saknas`} className="font-sans text-sm font-semibold">
            Det här saknas i ditt förråd
          </h3>
          <ul className="flex flex-wrap gap-2">
            {saknade.map((s) => (
              <li key={s.grupp}>
                <button type="button" onClick={() => onSaknad(s)} className={cn(knapp, 'border-dashed')}>
                  <Plus className="size-4 text-hjortron-ikon" aria-hidden />
                  {underkategoriFor(s.kategori, s.underkategori)?.etikett ?? kategoriFor(s.kategori).etikett}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby={`${id}-kategorier`} className="space-y-2">
        <h3 id={`${id}-kategorier`} className="font-sans text-sm font-semibold">
          Eller välj en kategori
        </h3>
        <ul className="flex flex-wrap gap-2">
          {KATEGORIER.map((k) => (
            <li key={k.nyckel}>
              <button type="button" onClick={() => onKategori(k.nyckel)} className={knapp}>
                <Kategoriikon kategori={k.nyckel} storlek={18} className="size-4" />
                {k.etikett}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

const lank = cn(textlankStil, 'font-semibold')

/** En produkt som läggs till med ett tryck: en modell med en enda variant, eller en storlek i en utfälld modell. */
function Produktrad({
  produkt,
  rubrik,
  underrad,
  finnsRedan,
  nyss = false,
  upptagen,
  indragen,
  onValj,
}: {
  produkt: Produkt
  rubrik: string
  underrad?: string | null
  finnsRedan: boolean
  /** Lades till sedan rutan öppnades. */
  nyss?: boolean
  upptagen: boolean
  indragen?: boolean
  onValj: (p: Produkt) => void
}) {
  const storlek = viktstorlekText(produkt.underkategori, produkt.egenskaper)
  return (
    <>
      <button type="button" disabled={upptagen} onClick={() => onValj(produkt)} className={cn(radKlass, granskning(produkt).marke ? 'pt-2 pb-1' : 'py-2', indragen && 'pl-11')}>
        {!indragen && <Kategoriikon kategori={produkt.kategori as KategoriNyckel} />}
        <span className="min-w-0 flex-1">
          <span className="block font-medium break-words">
            <span className="sr-only">Lägg till </span>
            {rubrik}
          </span>
          {underrad && <span className="block text-sm break-words text-muted-foreground">{underrad}</span>}
          {storlek && <span className="block text-sm break-words text-muted-foreground">{storlek}</span>}
          {nyss ? (
            <span className="flex items-center gap-1 text-sm font-medium text-primary">
              <Check className="size-4" aria-hidden />
              Tillagd
            </span>
          ) : (
            finnsRedan && <span className="block text-sm text-muted-foreground">Finns redan i ditt förråd</span>
          )}
        </span>
        <span className="shrink-0 text-sm font-medium">{katalogvikt(produkt.packvikt_g)}</span>
        <Plus className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </button>
      {/* Bara granskade produkter har en etikett. Den ligger utanför knappen, eftersom den själv går att trycka på. */}
      {granskning(produkt).marke && (
        <div className="flex flex-wrap gap-y-1.5 pt-1 pr-3 pb-3 pl-11">
          <Granskad produkt={produkt} />
        </div>
      )}
    </>
  )
}

/** En modell med flera storlekar. Raden fäller ut storlekarna, och ett tryck på en storlek lägger till den. */
function Modellrad({
  modell,
  utfalld,
  onVaxla,
  finnsRedan,
  nyss,
  upptagen,
  onValj,
}: {
  modell: Modell
  utfalld: boolean
  onVaxla: () => void
  finnsRedan: ReadonlySet<string>
  nyss: ReadonlySet<string>
  upptagen: boolean
  onValj: (p: Produkt) => void
}) {
  const id = useId()
  const { modellval } = useApp()
  const antalIForradet = modell.varianter.filter((v) => finnsRedan.has(v.id)).length
  return (
    <>
      <button type="button" aria-expanded={utfalld} aria-controls={id} onClick={onVaxla} className={cn(radKlass, 'py-2')}>
        <Kategoriikon kategori={modell.varianter[0].kategori as KategoriNyckel} />
        <span className="min-w-0 flex-1">
          <span className="block font-medium break-words">{produktnamn(modell)}</span>
          <span className="block text-sm text-muted-foreground">
            {varianterText(modell, katalogvikt)}
            {modell.varianter.some((v) => nyss.has(v.id)) ? ', tillagd' : antalIForradet > 0 && ', finns redan i ditt förråd'}
          </span>
        </span>
        <span className="shrink-0 text-sm font-medium">{modell.varianter[0].packvikt_g !== null && 'från '}
          {katalogvikt(modell.varianter[0].packvikt_g)}</span>
        <ChevronDown className={cn('size-5 shrink-0 text-muted-foreground transition-transform', utfalld && 'rotate-180')} aria-hidden />
      </button>
      <ul id={id} hidden={!utfalld} aria-label={`Varianter av ${produktnamn(modell)}`} className="divide-y divide-border border-t border-border bg-muted/40">
        {varianterEfterModellval(modell, modellval).map((v) => (
          <li key={v.id}>
            <Produktrad produkt={v} rubrik={variantnamn(v)} finnsRedan={finnsRedan.has(v.id)} nyss={nyss.has(v.id)} upptagen={upptagen} indragen onValj={onValj} />
          </li>
        ))}
      </ul>
    </>
  )
}
