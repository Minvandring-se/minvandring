import { Check, ChevronDown, ClipboardList, History, Plus, Undo2 } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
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
import { Valchips } from '@/components/ui/valchips'
import { KATEGORIER, arKategori, arUnderkategori, katalogvikt, kategoriFor, kategoriForUnder, underkategoriFor, underkategorierFor, type KategoriNyckel, type SaknadGrundsak, type UnderkategoriNyckel } from '@/moduler/utrustning/logik/forrad'
import {
  antalText,
  grupperaModeller,
  markenMedAntal,
  produktnamn,
  sakFranProdukt,
  sorteraModeller,
  variantnamn,
  varianterEfterModellval,
  varianterText,
  type Marke,
  type Modell,
  type Sortering,
} from '@/moduler/utrustning/logik/produktsok'
import { INGA_VAL, MANGA_TRAFFAR, valjBlandTraffar, type Traffval } from '@/moduler/utrustning/logik/traffval'
import { useKatalogsok, type Katalogsvar } from '@/moduler/utrustning/hookar/useKatalogsok'
import { gArAttSoka, type Sokforslag } from '@/moduler/utrustning/logik/katalogsokning'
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
  /** En sak som just lades till här är borttagen igen med Ångra på raden. Utan den visas inget Ångra. */
  onAngrad?: (sakId: string) => void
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
  /** Det rutan öppnas med: sökningen, Hämta från en tur eller Ta in en lista. */
  borjaMed?: 'sok' | 'tur' | 'lista'
  /** Man väljer produkten till en sak som redan finns eller en rad i en lista. Då läggs inget i förrådet här. */
  onValjProdukt?: (produkt: Produkt, storlek: string | null) => void
  /** Söktexten och märket som är ifyllda när rutan öppnas. */
  startText?: string
  startMarke?: string
  /** En lista är inklistrad men inte tillagd än, så att rutan frågar innan den stängs. */
  onListaAndrad?: (andrad: boolean) => void
}

/** Så många modeller visas innan man trycker på Visa fler. */
const MODELLER_AT_GANGEN = 40

/** En produkt som lades till sedan rutan öppnades, och saken den blev i förrådet. */
type Nyss = { produktId: string; sakId: string }

const radKlass =
  'flex min-h-14 w-full items-center gap-3 px-3 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:opacity-60'

/**
 * Första steget i Lägg till: välj kategori och märke och sök i produktkatalogen.
 * Varje modell är en rad. Har den flera storlekar väljer man en av dem, annars läggs saken till direkt.
 * När man skriver väljer man sort, märke och storlek bland träffarna (traffval.ts). Passar inget visas det som ligger
 * närmast. Skapa egen produkt är den sista raden, som följer med längst ner när listan är lång.
 */
export function ProduktSok({ finnsRedan, forrad, saknade = [], startKategori, startUnderkategori, onTillagd, onAngrad, onEgen, onValjBefintlig, borjaMed = 'sok', onListaAndrad, onValjProdukt, startText = '', startMarke = '' }: Props) {
  const id = useId()
  const rot = useRef<HTMLDivElement>(null)
  const [text, setText] = useState(startText)
  const [kategori, setKategori] = useState<KategoriNyckel | ''>(startKategori ?? '')
  const [underkategori, setUnderkategori] = useState<UnderkategoriNyckel | ''>(startKategori && startUnderkategori ? startUnderkategori : '')
  const [marke, setMarke] = useState(startKategori ? startMarke : '')
  // Märkena i den valda kategorin och underkategorin. Hör till valet i `for`, så att en gammal lista inte visas för ett nytt val.
  const [marken, setMarken] = useState<{ for: string; lista: Marke[] } | null>(null)
  const [utfalld, setUtfalld] = useState<string | null>(null)
  const [laggerTill, setLaggerTill] = useState<string | null>(null)
  const [fel, setFel] = useState('')
  // En brännare eller ett komplett kök som just har lagts i förrådet. Då visas kokkärl och bränsle som passar.
  const [kokSteg, setKokSteg] = useState<{ sakId: string; namn: string; produktId: string } | null>(null)
  // Ett klädesplagg som ska läggas till. Först väljer man sin storlek.
  const [storlekFor, setStorlekFor] = useState<Produkt | null>(null)
  // Sökningen, saker från en tur eller en lista man klistrar in.
  const [vy, setVy] = useState(borjaMed)
  // Det man har valt bland träffarna när man har skrivit något, och ordningen på dem.
  const [traffval, setTraffval] = useState<Traffval>({ ...INGA_VAL, marke: startMarke })
  const [sortering, setSortering] = useState<Sortering>('traff')
  // Det som har lagts till sedan rutan öppnades, och det senaste som hände. Rutan med texten syns bara när raden inte
  // själv visar det, så att träffarna inte flyttar sig när man trycker på en av dem.
  const [nyss, setNyss] = useState<readonly Nyss[]>([])
  const [senast, setSenast] = useState<{ text: string; synlig: boolean } | null>(null)

  /** Tar bort saken som senast lades till från raden. Falskt när den ligger kvar. */
  async function angra(produktId: string): Promise<boolean> {
    const sak = nyss.findLast((n) => n.produktId === produktId)
    if (!supabase || !sak || laggerTill) return false
    setLaggerTill(produktId)
    setFel('')
    const { error } = await supabase.from('forradssaker').delete().eq('id', sak.sakId)
    setLaggerTill(null)
    if (error) {
      setFel('Det gick inte att ångra. Saken ligger kvar i ditt förråd. Kontrollera uppkopplingen och försök igen.')
      return false
    }
    setNyss((n) => n.filter((x) => x.sakId !== sak.sakId))
    setSenast({ text: 'Ångrat. Saken är borttagen ur ditt förråd.', synlig: false })
    onAngrad?.(sak.sakId)
    return true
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

  const { sokbar, harText, svar: aktuellt } = useKatalogsok({ text, kategori, underkategori, marke: gArAttSoka(text) ? '' : marke })

  /** En ny sökning börjar högst upp, så att fältet och de första träffarna syns även när man har skrollat i den förra. */
  function skriv(nyText: string) {
    setText(nyText)
    if (!onValjProdukt) rot.current?.scrollIntoView({ block: 'start' })
  }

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
    const tillKok = !onValjBefintlig && (KOKVARMARE as readonly string[]).includes(p.underkategori)
    setNyss((n) => [...n, { produktId: p.id, sakId }])
    // Efter storleken eller köket kommer man tillbaka högst upp i listan, och då syns kanske inte raden.
    setSenast({ text: `${sak.namn} ligger nu i ditt förråd.`, synlig: storlekFor !== null || tillKok })
    setStorlekFor(null)
    onTillagd?.(sakId, sak.namn)
    if (tillKok) setKokSteg({ sakId, namn: sak.namn, produktId: p.id })
  }

  const urval = aktuellt && 'modeller' in aktuellt ? valjBlandTraffar(aktuellt.modeller, harText ? traffval : { ...INGA_VAL, volym: traffval.volym }) : null
  const narmast = !!aktuellt && 'narmast' in aktuellt && aktuellt.narmast
  const modeller = urval && sorteraModeller(urval.modeller, sortering)
  // Sorten man har valt bland träffarna följer med till Skapa egen produkt.
  const traffsort = harText && urval?.val.sort ? urval.val.sort : ''
  const markeslista = kategori && marken?.for === valt ? marken.lista : []
  const underkategorier = kategori ? underkategorierFor(kategori) : []
  const valdEtikett = (kategori && underkategoriFor(kategori, underkategori)?.etikett) || (kategori ? kategoriFor(kategori).etikett : '')
  const upptagen = laggerTill !== null

  const egenKnapp = onEgen && (
    <button
      type="button"
      onClick={() => {
        const sortens = kategoriForUnder(traffsort)
        if (sortens) onEgen(text.trim(), sortens.nyckel as KategoriNyckel, traffsort as UnderkategoriNyckel)
        else onEgen(text.trim(), kategori || undefined, (kategori && underkategori) || undefined)
      }}
      className="flex min-h-14 w-full items-center gap-3 rounded-md border border-dashed border-muted-foreground/70 bg-card px-4 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <Plus className="size-5 shrink-0" aria-hidden />
      <span className="min-w-0">
        <span className="block font-medium">Skapa egen produkt</span>
        <span className="block truncate text-sm text-muted-foreground">{text.trim() ? `Lägg in ”${text.trim()}” själv` : 'Finns den inte i katalogen? Lägg in den själv.'}</span>
      </span>
    </button>
  )
  const hamtaLankar = !onValjBefintlig && !onValjProdukt && (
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
  )

  if (kokSteg) return <KokSteg {...kokSteg} onKlar={() => setKokSteg(null)} />
  function flerTillagda(saker: { sakId: string; namn: string }[]) {
    for (const s of saker) onTillagd?.(s.sakId, s.namn)
    setSenast({ text: saker.length === 1 ? `${saker[0].namn} ligger nu i ditt förråd.` : `${saker.length} saker ligger nu i ditt förråd.`, synlig: true })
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
    // I mobil är rutan alltid hög, så att fältet står kvar högst upp och träffarna inte hamnar bakom tangentbordet. När man väljer
    // en produkt till något annat kan det stå mer ovanför (Ta in en lista), och då gäller inte det.
    // relative håller skärmläsarnas dolda texter i det som skrollar, annars kan hela panelen förskjutas.
    <div ref={rot} className={cn('@container relative scroll-mt-4 space-y-4', !onValjProdukt && 'max-md:min-h-[calc(90dvh-7rem)]')}>
      <p role="status" className={cn('flex items-center gap-2 rounded-md bg-primary-soft px-3 py-2 text-sm font-medium text-primary', !senast?.synlig && 'sr-only')}>
        {senast && <Check className="size-4 shrink-0" aria-hidden />}
        {senast?.text}
      </p>
      {/* Katalogsöket överst. Fältet får fokus först när man trycker i det, så att tangentbordet inte täcker alternativen. */}
      <SokFalt etikett="Vad vill du lägga till?" varde={text} onAndra={skriv} hjalp={harText ? undefined : 'Skriv märket, namnet eller vad det är, till exempel Osprey eller ryggsäck. Vikten fylls i åt dig.'} />
      {/* Följer med överst, så att felet syns även när raden man tryckte på ligger långt ner. */}
      {fel && (
        <p role="alert" className="sticky -top-4 z-10 bg-card py-2 text-sm text-destructive">
          {fel}
        </p>
      )}
      {/*
        När rutan är bred nog står kategori och märke i en smal kolumn bredvid sökningen och träffarna.
        Annars ligger allt i en kolumn. Det är samma fält i båda lägena, så söktext och val finns kvar när bredden ändras.
      */}
      <div className={cn('grid gap-4', !harText && '@2xl:grid-cols-[220px_minmax(0,1fr)] @2xl:gap-6')}>
      {/* Har man skrivit något står valen ovanför träffarna i stället. Innan man har valt är kategorierna knappar i mobilen. */}
      {!harText && (
      <div className={cn('grid grid-cols-2 content-start gap-3 @2xl:grid-cols-1 @2xl:gap-4', !sokbar && 'hidden @2xl:grid')}>
        {!onValjBefintlig && (
        <div className="col-span-full space-y-1">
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
          <div className="min-w-0 space-y-1">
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
          <div className="min-w-0 space-y-1">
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
      )}

      <div className="min-w-0 space-y-4">
      {/* Sökningen gäller bara den valda kategorin. Det ska synas, annars ser det ut som att saken inte finns. */}
      {harText && kategori && !onValjBefintlig && (
        <p className="flex flex-wrap items-center gap-x-3 text-sm">
          <span className="text-muted-foreground">Söker bara i {valdEtikett}</span>
          <button type="button" onClick={() => bytKategori('')} className={lank}>
            Sök i allt
          </button>
        </p>
      )}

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
      {!sokbar && (
        <div className="space-y-3">
          {egenKnapp}
          {hamtaLankar}
        </div>
      )}

      <p role="status" className={cn('text-sm break-words', !narmast && 'sr-only')}>
        {narmast && (
          <>
            Vi hittade inget som stämmer helt med ”{text.trim()}”. <strong className="font-semibold">Det här ligger närmast.</strong>
          </>
        )}
      </p>

      {urval && (
        <Traffvalen
          urval={urval}
          medSortOchMarke={harText}
          onAndra={(v) => {
            setTraffval({ ...urval.val, ...v })
            setUtfalld(null)
          }}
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
        onAngra={onAngrad && angra}
        // En ny sökning eller ett nytt val börjar om med de första träffarna.
        key={`${kategori}|${underkategori}|${marke}|${text}|${Object.values(traffval).join('|')}`}
        sortering={sortering}
        onSortering={setSortering}
      />

      {/* Sista raden. Den följer med längst ner, så att man når den utan att skrolla förbi en lång lista. */}
      {sokbar && egenKnapp && <div className="sticky -bottom-4 z-10 -my-2 bg-card py-2">{egenKnapp}</div>}
      {sokbar && hamtaLankar}
      </div>
      </div>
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
  onAngra,
  sortering,
  onSortering,
}: {
  id: string
  sokbar: boolean
  aktuellt: Katalogsvar | null
  modeller: Modell[] | null
  /** Söktexten, eller null när man bara har valt en kategori. */
  sok: string | null
  kategoriVald: boolean
  onForslag?: (f: Sokforslag) => void
  tomText: string
  utfalld: string | null
  setUtfalld: (f: (u: string | null) => string | null) => void
  finnsRedan: ReadonlySet<string>
  nyss: readonly Nyss[]
  upptagen: boolean
  onValj: (p: Produkt) => void
  onAngra?: (produktId: string) => Promise<boolean>
  sortering: Sortering
  onSortering: (s: Sortering) => void
}) {
  const [antalVisade, setAntalVisade] = useState(MODELLER_AT_GANGEN)
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <div aria-live="polite" className={cn('min-w-0 text-sm text-muted-foreground', modeller?.length ? 'flex-1' : 'w-full')}>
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
      {modeller && modeller.length > 1 && (
        <Select aria-label="Sortera" className="ml-auto w-auto" value={sortering} onChange={(e) => onSortering(e.target.value === 'lattast' ? 'lattast' : 'traff')}>
          <option value="traff">Bäst träff först</option>
          <option value="lattast">Lättast först</option>
        </Select>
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
            {modeller.slice(0, antalVisade).map((m) => (
              <li key={m.nyckel}>
                {m.varianter.length === 1 ? (
                  <Produktrad
                    produkt={m.varianter[0]}
                    rubrik={produktnamn(m)}
                    underrad={m.varianter[0].version}
                    finnsRedan={finnsRedan.has(m.varianter[0].id)}
                    nyss={nyss.some((n) => n.produktId === m.varianter[0].id)}
                    upptagen={upptagen}
                    onValj={onValj}
                    onAngra={onAngra}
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
                    onAngra={onAngra}
                  />
                )}
              </li>
            ))}
          </ul>
          {modeller.length > antalVisade && (
            <Button variant="ghost" className="w-full text-primary" onClick={() => setAntalVisade((n) => n + MODELLER_AT_GANGEN)}>
              Visa fler
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Valen ovanför träffarna: vad det är som knappar, och märke och storlek på ryggsäcken som listor. Står bara där när
 * de gör listan kortare. I en vald kategori finns sort och märke redan bland filtren.
 */
function Traffvalen({ urval, medSortOchMarke, onAndra }: { urval: ReturnType<typeof valjBlandTraffar>; medSortOchMarke: boolean; onAndra: (v: Partial<Traffval>) => void }) {
  const id = useId()
  const { val, sorter, marken, volymer, modeller } = urval
  const valt = val.sort || val.marke || val.volym
  if (modeller.length <= MANGA_TRAFFAR && !valt) return null
  const visaMarken = medSortOchMarke && marken.length > 0
  return (
    <div className="space-y-3">
      {medSortOchMarke && sorter.length > 0 && <Valchips etikett="Vad är det?" alla="Alla" val={sorter} vald={val.sort} onValj={(sort) => onAndra({ sort })} />}
      {(visaMarken || volymer.length > 0) && (
        <div className="grid grid-cols-2 gap-3">
          {visaMarken && (
            <div className="min-w-0 space-y-1">
              <label htmlFor={`${id}-marke`} className="block text-sm font-medium">
                Märke
              </label>
              <Select id={`${id}-marke`} value={val.marke} onChange={(e) => onAndra({ marke: e.target.value })}>
                <option value="">Alla märken</option>
                {marken.map((m) => (
                  <option key={m.marke} value={m.marke}>
                    {m.marke} ({m.antal})
                  </option>
                ))}
              </Select>
            </div>
          )}
          {volymer.length > 0 && (
            <div className="min-w-0 space-y-1">
              <label htmlFor={`${id}-volym`} className="block text-sm font-medium">
                Hur stor?
              </label>
              <Select id={`${id}-volym`} value={val.volym} onChange={(e) => onAndra({ volym: e.target.value })}>
                <option value="">Alla storlekar</option>
                {volymer.map((v) => (
                  <option key={v.nyckel} value={v.nyckel}>
                    {v.namn}
                  </option>
                ))}
              </Select>
            </div>
          )}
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
                  <Plus className="size-4" aria-hidden />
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
  onAngra,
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
  onAngra?: (produktId: string) => Promise<boolean>
}) {
  const rad = useRef<HTMLButtonElement>(null)
  const storlek = viktstorlekText(produkt.underkategori, produkt.egenskaper)
  return (
    <>
      <div className="flex items-center">
      <button ref={rad} type="button" disabled={upptagen} onClick={() => onValj(produkt)} className={cn(radKlass, 'min-w-0 flex-1', granskning(produkt).marke ? 'pt-2 pb-1' : 'py-2', indragen && 'pl-11')}>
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
        {!(nyss && onAngra) && <Plus className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
      </button>
      {nyss && onAngra && (
        <Button
          variant="ghost"
          className="mr-1 shrink-0 px-2"
          disabled={upptagen}
          onClick={(e) => {
            const knapp = e.currentTarget
            // Knappen försvinner när det är ångrat, så fokus går till raden. Annars tillbaka till knappen.
            void onAngra(produkt.id).then((ok) => window.requestAnimationFrame(() => (ok ? rad.current : knapp)?.focus({ preventScroll: true })))
          }}
        >
          <Undo2 className="size-4" aria-hidden />
          Ångra<span className="sr-only"> {rubrik}</span>
        </Button>
      )}
      </div>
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
  onAngra,
}: {
  modell: Modell
  utfalld: boolean
  onVaxla: () => void
  finnsRedan: ReadonlySet<string>
  nyss: readonly Nyss[]
  upptagen: boolean
  onValj: (p: Produkt) => void
  onAngra?: (produktId: string) => Promise<boolean>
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
            {modell.varianter.some((v) => nyss.some((n) => n.produktId === v.id)) ? ', tillagd' : antalIForradet > 0 && ', finns redan i ditt förråd'}
          </span>
        </span>
        <span className="shrink-0 text-sm font-medium">{modell.varianter[0].packvikt_g !== null && 'från '}
          {katalogvikt(modell.varianter[0].packvikt_g)}</span>
        <ChevronDown className={cn('size-5 shrink-0 text-muted-foreground transition-transform', utfalld && 'rotate-180')} aria-hidden />
      </button>
      <ul id={id} hidden={!utfalld} aria-label={`Varianter av ${produktnamn(modell)}`} className="divide-y divide-border border-t border-border bg-muted/40">
        {varianterEfterModellval(modell, modellval).map((v) => (
          <li key={v.id}>
            <Produktrad produkt={v} rubrik={variantnamn(v)} finnsRedan={finnsRedan.has(v.id)} nyss={nyss.some((n) => n.produktId === v.id)} upptagen={upptagen} indragen onValj={onValj} onAngra={onAngra} />
          </li>
        ))}
      </ul>
    </>
  )
}
