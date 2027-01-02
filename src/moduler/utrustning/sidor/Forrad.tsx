import { ChevronDown, ChevronRight, ListChecks, Plus, Scale, Pencil, RotateCcw, X } from 'lucide-react'
import { Kategoriikon } from '@/moduler/utrustning/komponenter/Kategoriikon'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { Sidflikar } from '@/components/app/Sidflikar'
import { TomtLage } from '@/components/app/TomtLage'
import { HelaForradet, Onskelista, StorstaVinsten, TillViktoversikt, ViktPerKategori } from '@/moduler/utrustning/komponenter/Forradsoversikt'
import { Detaljlista } from '@/moduler/utrustning/komponenter/Detaljlista'
import { borttagenText, hamtaTurfraga, liggerI, skiljerText, turerAttUppdatera, UppdateraTurer, useSakernasTurer, type SakITur, type Turfraga } from '@/moduler/packning'
import { datumIntervall, packningsAdress } from '@/moduler/turer'
import { Granskad } from '@/moduler/utrustning/komponenter/Granskad'
import { Kategoridel } from '@/moduler/utrustning/komponenter/Kategoridel'
import type { Radhjalp } from '@/moduler/utrustning/komponenter/Sakrader'
import { TaMedRad, TaMedRuta } from '@/moduler/utrustning/komponenter/TaMed'
import { LaggIPacklista, type Tillagda } from '@/moduler/utrustning/komponenter/LaggIPacklista'
import { ProduktSok } from '@/moduler/utrustning/komponenter/ProduktSok'
import { SaknadeSaker } from '@/moduler/utrustning/komponenter/SaknadeSaker'
import { Forradssok } from '@/moduler/utrustning/komponenter/Forradssok'
import { Forradstopp } from '@/moduler/utrustning/komponenter/Forradstopp'
import { FyllIVikter } from '@/moduler/utrustning/komponenter/FyllIVikter'
import { Forradsval } from '@/moduler/utrustning/komponenter/Forradsval'
import { Forradsbild } from '@/moduler/utrustning/komponenter/Forradsbild'
import { Hundrad } from '@/moduler/utrustning/komponenter/Hundrad'
import { hundIBilden, lasHund, sparaHund, type Hundval } from '@/moduler/utrustning/logik/forradshund'
import { Fininval } from '@/moduler/utrustning/komponenter/Fininval'
import { Kategorival } from '@/moduler/utrustning/komponenter/Kategorival'
import { SakPanel } from '@/moduler/utrustning/komponenter/SakPanel'
import { Jamforforslag, JamforKnapp, Jamforlist, produktTillSak, type Jamforsak } from '@/moduler/jamfor'
import { DETALJ_ATTRIBUT, DetaljVy, FinnsHos } from '@/components/ui/detaljvy'
import { textlankStil } from '@/components/ui/knappStil'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Bricka } from '@/components/ui/bricka'
import { KommerSnartEtikett } from '@/components/ui/kommerSnart'
import { BANDLUFT } from '@/components/ui/band'
import { AktivaFilter, type AktivtFilter } from '@/components/ui/sokruta'
import { Panel } from '@/components/ui/panel'
import { Katalogbild } from '@/components/app/Katalogbild'
import { useBortagning } from '@/hooks/useBortagning'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { finnsHos } from '@/lib/detaljvy'
import { useSidtitel } from '@/hooks/useSidtitel'
import {
  antalGranskade,
  flerKategorier,
  formateraVikt,
  kategoriFor,
  kategoriForUnder,
  sakdetaljer,
  saknadeGrundsaker,
  storstaVinsten,
  summeraForrad,
  valdaSummor,
  vaxlaAlla,
  viktstatus,
  viktjamforelse,
  type Forval,
  KATEGORIER,
  type Kategorigrupp,
  type KategoriNyckel,
  type UnderkategoriNyckel,
  arPar,
} from '@/moduler/utrustning/logik/forrad'
import {
  adressFranVal,
  antalIBilden,
  doljsAvFiltret,
  filtrera,
  fininval,
  menyval,
  harFilter,
  lasOppna,
  medSok,
  sparaOppna,
  underkategorivalIForradet,
  utanFilter,
  valFranAdress,
  valjKategori,
  valjZon,
  type Listval,
} from '@/moduler/utrustning/logik/forradslista'
import { markeradePlatser, scenFor, zonFor, type Bildval, type Scen, type ZonNyckel } from '@/moduler/utrustning/logik/zoner'
import { anvandsIText, kokssaker, type Kok } from '@/moduler/utrustning/logik/egnaKok'
import { useEgnaKok } from '@/moduler/utrustning/hookar/useEgnaKok'
import { EgnaKokDel } from '@/moduler/utrustning/komponenter/EgnaKokDel'
import { kanVaraIKatalogen } from '@/moduler/utrustning/logik/produktmatch'
import { BytTillProdukt } from '@/moduler/utrustning/komponenter/BytTillProdukt'
import { KokPanel, KokVy, SakensKok } from '@/moduler/utrustning/komponenter/EgnaKok'
import { egenskapsfalt } from '@/moduler/utrustning/logik/egenProdukt'
import { sparadeText } from '@/moduler/utrustning/logik/fyllIVikter'
import { granskning } from '@/moduler/utrustning/logik/granskning'
import { felrapportLank } from '@/lib/kontakt'
import { Angrarad } from '@/components/app/Angrarad'
import { Kvittorad } from '@/components/app/Kvittorad'
import { fastRad } from '@/components/app/fastRad'
import { listnamn, raddelar } from '@/moduler/utrustning/logik/forradsrad'
import { sakerText } from '@/moduler/packning'
import { arKlader } from '@/moduler/utrustning/logik/produktegenskaper'
import { forradsStorlekText, konEtikett, viktstorlek } from '@/moduler/utrustning/logik/kladstorlek'
import { supabase } from '@/lib/supabase'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'
import { utrustningsbild } from '@/lib/kategoribilder'

/**
 * Vad som är öppet: sökningen i katalogen (dialogen Lägg till utrustning), formuläret för en egen sak,
 * formuläret för en sak som ändras, viktöversikten, Fyll i vikter eller valet av packlista för de markerade sakerna, en enda sak eller ett kök.
 */
type Oppet =
  | { sok: true; kategori?: KategoriNyckel; underkategori?: UnderkategoriNyckel; borjaMed: 'sok' | 'tur' | 'lista' }
  | { ny: Forval }
  | { sakId: string; falt?: 'vikt' }
  | { oversikt: true }
  /** Fyll i vikter: alla saker utan säker vikt. */
  | { vikter: true }
  | { packlista: 'valda' | { sakId: string } | { kokId: string } }
  /** Välj märke och modell till en egen sak. */
  | { koppla: string }
  /** Bygg ett kök, eller ändra köket med id. */
  | { kok: 'ny' | string }
  | null

/** Ett nytt val skriver om adressen utan ett nytt steg i historiken, och sidan rullar inte till toppen. */
const BYT = { replace: true, state: { kvar: true } }

/** Kategorins plats i listan. */
const plats = (nyckel: string) => KATEGORIER.findIndex((k) => k.nyckel === nyckel)

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/**
 * Mitt förråd: antalet och vikten överst, kategorierna med antal (en rad i mobil, en spalt på dator) och sakerna i
 * luftiga rader. Ett tryck på raden öppnar saken, och Ta med till höger lägger den bland det man vill packa. Det valda
 * räknas ihop under kategorierna på dator och i en rad längst ner i mobil, med vägen till packlistan. Ordning, filter
 * och Viktöversikt ligger bakom ikonen vid sökfältet. Bara man själv ser sitt förråd.
 */
export function Forrad() {
  useSidtitel('Mitt förråd')
  const [saker, setSaker] = useState<Forradssak[] | null>(null)
  const [laddfel, setLaddfel] = useState(false)
  const [oppet, setOppet] = useState<Oppet>(null)
  // Det senaste som lades till, från katalogen eller som egen sak, så att man kan gå vidare och ändra antal eller anteckning.
  const [tillagd, setTillagd] = useState<{ sakId: string } | null>(null)
  // Det som har lagts till sedan rutan Lägg till utrustning öppnades. Rutan står kvar tills man trycker Klar.
  const [iRutan, setIRutan] = useState<string[]>([])
  // En inklistrad lista som inte är tillagd än.
  const [listaAndrad, setListaAndrad] = useState(false)
  // Fler än en sak lades till i rutan. Då visas antalet i stället för namnet.
  const [flera, setFlera] = useState<number | null>(null)
  // Packlistan de markerade sakerna senast lades i.
  const [iPacklista, setIPacklista] = useState<Tillagda | null>(null)
  const kvittolank = useRef<HTMLAnchorElement>(null)
  const [valda, setValda] = useState<ReadonlySet<string>>(new Set())
  const lista = useRef<HTMLDivElement>(null)
  // Kategorierna som är öppna i hela förrådet. Sparas på enheten.
  // Hunden i bilden, sparad på enheten.
  const [sparadHund, setSparadHund] = useState(() => lasHund(() => window.localStorage))
  const [oppna, setOppna] = useState(() => lasOppna(() => window.localStorage))
  // De man har fällt ihop bland träffarna i en viss kategori, sökning eller ett filter. Ett nytt val visar alla igen.
  const [bland, setBland] = useState<{ for: string; stangda: ReadonlySet<string> }>({ for: '', stangda: new Set() })

  // Räknas upp när något har sparats eller tagits bort, så att listan hämtas igen.
  const [omgang, setOmgang] = useState(0)

  useHamtaForradet(omgang, setSaker, setLaddfel)
  const { kok: kokLage } = useEgnaKok(omgang)
  const kokLista: Kok[] = Array.isArray(kokLage) ? kokLage : []

  function hamtaOm() {
    setOmgang((n) => n + 1)
  }

  // Turerna som sakerna ligger i, och frågan om dem när en sak har ändrats.
  const sakernasTurer = useSakernasTurer(omgang)
  const [turfraga, setTurfraga] = useState<Turfraga | null>(null)
  const [uppdaterad, setUppdaterad] = useState<string | null>(null)

  /** Efter en ändring: ska turerna som saken ligger i ändras också? */
  async function fragaOmTurer(sakId: string) {
    const fore = saker?.find((s) => s.id === sakId)
    setUppdaterad(null)
    if (fore) setTurfraga(await hamtaTurfraga([fore]))
  }

  /** Efter Fyll i vikter: kvittot, och en enda fråga om turerna för alla sakerna. */
  async function vikterSparade(fore: Forradssak[]) {
    setOppet(null)
    hamtaOm()
    setUppdaterad(sparadeText(fore.length))
    setTurfraga(await hamtaTurfraga(fore))
  }

  function klar() {
    setOppet(null)
    setTillagd(null)
    setFlera(null)
    hamtaOm()
  }

  // Det som just tagits bort och kan ångras visas inte.
  const bort = useBortagning(hamtaOm)
  const alla = (saker ?? []).filter((s) => !bort.dolda.has(s.id))
  const summa = summeraForrad(alla)
  // Bara markerade saker som finns kvar räknas, så att en borttagen sak inte ligger kvar som vald.
  const markerade = alla.filter((s) => valda.has(s.id))
  const valt = valdaSummor(alla, valda)
  const packlista = oppet !== null && 'packlista' in oppet ? oppet.packlista : null
  const packkok = packlista !== null && packlista !== 'valda' && 'kokId' in packlista ? kokLista.find((k) => k.id === packlista.kokId) : undefined
  const tillPacklistan = attPacka()

  /** Raden i listan för saken eller köket på väg till en packlista. */
  function raden(): HTMLElement | null {
    if (packlista === null || packlista === 'valda') return null
    const id = 'kokId' in packlista ? packlista.kokId : packlista.sakId
    return document.querySelector(`[${DETALJ_ATTRIBUT}="${CSS.escape(id)}"]`)
  }

  /** Sakerna på väg till en packlista: de markerade, delarna i ett eget kök eller en enda sak. */
  function attPacka(): Forradssak[] {
    if (packlista === null) return []
    if (packlista === 'valda') return markerade
    if ('sakId' in packlista) return alla.filter((s) => s.id === packlista.sakId)
    return packkok ? kokssaker(packkok, alla) : []
  }

  // Sök, kategori och sortering sparas i adressen, så att de finns kvar vid omladdning.
  const [parametrar, setParametrar] = useSearchParams()
  const val = valFranAdress(parametrar)
  const setVal = (nytt: Listval) => setParametrar(adressFranVal(nytt), BYT)
  // Söktexten läses från den senaste adressen, inte från den som gällde vid förra renderingen, så att inga tecken
  // försvinner när man skriver snabbt.
  const setSok = (sok: string) => setParametrar((forra) => adressFranVal(medSok(valFranAdress(forra), sok)), BYT)
  const visade = filtrera(alla, val)
  const oppenSak = oppet !== null && 'sakId' in oppet ? alla.find((s) => s.id === oppet.sakId) : undefined
  const kopplas = oppet !== null && 'koppla' in oppet ? alla.find((s) => s.id === oppet.koppla) : undefined
  // Saken som visas i detaljvyn. Den står i adressen (?sak=<id>), så att bakåtknappen stänger vyn.
  const detalj = useDetaljParam('sak')
  const visad = detalj.id ? alla.find((s) => s.id === detalj.id) : undefined
  // Ett eget kök i detaljvyn (?kok=<id>).
  const detaljKok = useDetaljParam('kok')
  const visatKok = detaljKok.id ? kokLista.find((k) => k.id === detaljKok.id) : undefined
  const kokOppet = oppet !== null && 'kok' in oppet ? oppet.kok : null
  const radhjalp: Radhjalp = {
    onVisa: detalj.oppna,
    valda,
    onVaxla: (ids) => {
      setIPacklista(null)
      setValda((v) => vaxlaAlla(v, ids))
    },
  }
  const ny = oppet !== null && 'ny' in oppet ? oppet.ny : null
  // En sak som just sparats men som sök eller filter döljer. Då går formuläret för att ändra den inte att öppna i listan.
  const dold = tillagd !== null && doljsAvFiltret(tillagd.sakId, alla, visade)
  // Rutan visas först när förrådet har hämtats om och saken finns i det, så att Ändra alltid öppnar något.
  const tillagdNamn = tillagd ? alla.find((s) => s.id === tillagd.sakId)?.namn : undefined
  const oppnaSok = (kategori?: KategoriNyckel, underkategori?: UnderkategoriNyckel, borjaMed: 'sok' | 'tur' | 'lista' = 'sok') => {
    setTillagd(null)
    setFlera(null)
    setIRutan([])
    setOppet({ sok: true, kategori, underkategori, borjaMed })
  }
  /** Stänger Lägg till utrustning och visar det som lades till: namnet på en sak, eller antalet. */
  const stangSok = () => {
    setOppet(null)
    if (iRutan.length === 1) setTillagd({ sakId: iRutan[0] })
    else if (iRutan.length > 1) setFlera(iRutan.length)
    setIRutan([])
  }
  const sok = oppet !== null && 'sok' in oppet ? oppet : null
  const finnsRedan = new Set(alla.flatMap((s) => (s.produkt_id ? [s.produkt_id] : [])))
  // Förslagen längst ner visas bara när hela förrådet visas.
  const heltForrad = !harFilter(val)
  const saknade = heltForrad ? saknadeGrundsaker(alla) : []
  // De tunga sakernas kategorier och de nästan alla har något i. Är de tomma får de en streckad ring.
  const tomma = [...saknadeGrundsaker(alla).map((s) => s.kategori), ...flerKategorier(alla).map((k) => k.nyckel)]
  const harValt = valt.antal > 0
  function tomValet() {
    setValda(new Set())
    // Knappen man tryckte på är borta efteråt.
    lista.current?.focus({ preventScroll: true })
  }
  function taBortValda() {
    bort.taBort(markerade.map((s) => s.id))
    setValda(new Set())
  }
  function packaValda() {
    setIPacklista(null)
    setOppet({ packlista: 'valda' })
  }
  // Anpassade kök är den första underkategorin i Kök, när hela förrådet eller Kök visas och man har köksutrustning eller
  // kök. Har alla delar tagits bort finns ingen sak i Kök, och då visas kortet ändå så att köken går att nå.
  const medEgnaKok = (heltForrad || (val.kategori === 'kok' && !val.underkategori)) && (kokLista.length > 0 || alla.some((s) => s.kategori === 'kok'))
  // En zon ur bilden är en enda del, också när den har saker ur två kategorier (Fötter).
  const delar: Kategorigrupp[] = val.zon
    ? visade.length > 0 ? [{ kategori: { ...kategoriFor(val.kategori), etikett: zonFor(val.zon).etikett }, saker: visade, antal: visade.length, viktG: 0, utanVikt: 0 }] : []
    : summeraForrad(visade).grupper.toSorted((a, b) => plats(a.kategori.nyckel) - plats(b.kategori.nyckel))
  if (medEgnaKok && !delar.some((d) => d.kategori.nyckel === 'kok')) {
    const kok = delar.findIndex((d) => plats(d.kategori.nyckel) > plats('kok'))
    delar.splice(kok < 0 ? delar.length : kok, 0, { kategori: kategoriFor('kok'), saker: [], antal: 0, viktG: 0, utanVikt: 0 })
  }
  // En vald kategori, en sökning eller ett filter visar alltid träffarna, också i en kategori som annars är hopfälld.
  const delnycklar: string[] = delar.map((d) => d.kategori.nyckel)
  const urval = JSON.stringify(adressFranVal(val))
  const hopfallda: ReadonlySet<string> = heltForrad ? new Set(delnycklar.filter((n) => !oppna.has(n))) : bland.for === urval ? bland.stangda : new Set()
  const allaOppna = !delnycklar.some((n) => hopfallda.has(n))
  const sattHopfallda = (nya: ReadonlySet<string>) => {
    if (!heltForrad) return setBland({ for: urval, stangda: nya })
    // En kategori som inte visas just nu, för att den är tom, behåller sitt val.
    const visasOppna = new Set([...oppna].filter((n) => !delnycklar.includes(n)).concat(delnycklar.filter((n) => !nya.has(n))))
    setOppna(visasOppna)
    sparaOppna(() => window.localStorage, visasOppna)
  }
  const valjKat = (kategori: KategoriNyckel | '') => setParametrar((forra) => adressFranVal(valjKategori(valFranAdress(forra), kategori, '')), BYT)
  const valjZ = (zon: ZonNyckel) => setParametrar((forra) => adressFranVal(valjZon(valFranAdress(forra), zon)), BYT)
  const hund = hundIBilden(sparadHund, alla.some((s) => s.kategori === 'hund'))
  const valjHund = (nytt: Hundval | 'utan') => {
    setSparadHund(nytt)
    sparaHund(() => window.localStorage, nytt)
  }
  // Bilden. I mobil visas en i taget: den man har bytt till, eller den där det valda finns.
  const bild = useRef<HTMLDivElement>(null)
  const sokrad = useRef<HTMLDivElement>(null)
  const [scen, setScen] = useState<Scen>(scenFor(val) ?? 'klader')
  const valNyckel = val.zon ?? val.kategori
  const [scenensVal, setScenensVal] = useState<string>(valNyckel)
  if (scenensVal !== valNyckel) {
    setScenensVal(valNyckel)
    setScen(scenFor(val) ?? scen)
  }
  // Efter ett tryck i bilden rullar sidan så att sakerna syns direkt under: till bilden i mobil och till sökfältet på dator.
  const [franBilden, setFranBilden] = useState(0)
  useEffect(() => {
    if (franBilden === 0) return
    const mal = window.matchMedia('(min-width: 64rem)').matches ? sokrad.current : bild.current?.querySelector('[data-rum]')
    mal?.scrollIntoView({ block: 'start' })
  }, [franBilden])
  const soker = val.sok.trim() !== ''
  const forfina = fininval(alla, val)
  /** Lägg till utrustning med zonens första sort vald, till exempel handskar. */
  function laggTillHar({ kategori, zon, underkategori }: Listval) {
    const under = underkategori || (zon ? zonFor(zon).sorter[0].under : undefined)
    oppnaSok(((under && kategoriForUnder(under)?.nyckel) || kategori || undefined) as KategoriNyckel | undefined, under as UnderkategoriNyckel | undefined)
  }
  function valjIBilden(nytt: Bildval) {
    if ('zon' in nytt) valjZ(nytt.zon)
    else valjKat(nytt.kategori)
    setFranBilden((n) => n + 1)
  }
  // Byter man kategori långt ner i listan börjar den nya överst.
  const visadKategori = useRef<string>(valNyckel)
  useEffect(() => {
    if (visadKategori.current === valNyckel) return
    visadKategori.current = valNyckel
    if ((lista.current?.getBoundingClientRect().top ?? 0) < 0) lista.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }, [valNyckel])

  return (
    // Plats längst ner för den fasta raden, så att den sista saken går att se och trycka på.
    <div data-hel-bredd className={cn((harValt || bort.vantar.length > 0 || uppdaterad || iPacklista) && 'pb-56 lg:pb-28')}>
      <div className={cn('sm:pt-5 lg:pt-1', BANDLUFT)}>
        <div className="mx-auto max-w-[75rem]">
          <Sidflikar sida="forrad" />
          <Forradstopp
            saker={alla}
            hamtat={saker !== null && !laddfel}
            onFyllIVikter={() => {
              setUppdaterad(null)
              setIPacklista(null)
              setOppet({ vikter: true })
            }}
            onLaggTill={() => oppnaSok()}
          />
          <div className="space-y-3 not-empty:pb-4">
            {flera !== null && (
              <div role="status" className="rounded-md bg-primary-soft px-4 py-2 text-sm text-primary">
                <p className="flex min-h-11 items-center font-medium">{sakerText(flera)} ligger nu i ditt förråd.</p>
              </div>
            )}
            {tillagd && dold && (
              <div role="status" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-md bg-primary-soft px-4 py-2 text-sm text-primary">
                <p className="font-medium">Sparad. Saken döljs av filtret.</p>
                <button type="button" className={cn('min-h-11 font-medium underline decoration-1 underline-offset-4 transition-all hover:decoration-2', fokus)} onClick={() => setVal(utanFilter(val))}>
                  Visa alla
                </button>
              </div>
            )}
            {tillagd && !dold && tillagdNamn && (
              <div role="status" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-md bg-primary-soft px-4 py-2 text-sm text-primary">
                <p className="font-medium">{tillagdNamn} ligger nu i ditt förråd.</p>
                <button
                  type="button"
                  className={cn('min-h-11 font-medium underline decoration-1 underline-offset-4 transition-all hover:decoration-2', fokus)}
                  onClick={() => {
                    setOppet({ sakId: tillagd.sakId })
                    setTillagd(null)
                  }}
                >
                  Ändra antal eller anteckning
                </button>
              </div>
            )}
            {bort.fel && (
              <p role="alert" className="text-sm text-destructive">
                Det gick inte att ta bort. Sakerna finns kvar. Kontrollera uppkopplingen och försök igen.
              </p>
            )}
          </div>
        </div>
      </div>

      {sok && (
        <Panel
          etikett="Lägg till utrustning"
          rubrik={<h2 className="text-2xl">Lägg till utrustning</h2>}
          onStang={stangSok}
          andrat={listaAndrad}
          // Foten finns bara när något har lagts till. Annars stänger krysset, och en Stäng i foten vore samma sak.
          fot={
            iRutan.length > 0 && (
              <Button className="w-full" onClick={stangSok}>
                {iRutan.length === 1 ? 'Klar, 1 sak tillagd' : `Klar, ${iRutan.length} saker tillagda`}
              </Button>
            )
          }
        >
          <ProduktSok
            // Ett förslag längst ner öppnar dialogen med rätt kategori vald.
            key={`${sok.kategori ?? 'alla'}|${sok.underkategori ?? ''}`}
            startKategori={sok.kategori}
            startUnderkategori={sok.underkategori}
            finnsRedan={finnsRedan}
            forrad={alla}
            saknade={saknadeGrundsaker(alla)}
            borjaMed={sok.borjaMed}
            onListaAndrad={setListaAndrad}
            onTillagd={(sakId) => {
              setIRutan((r) => [...r, sakId])
              hamtaOm()
            }}
            onAngrad={(sakId) => {
              setIRutan((r) => r.filter((id) => id !== sakId))
              hamtaOm()
            }}
            onEgen={(soktext, kategori, underkategori) => {
              setTillagd(null)
              setFlera(iRutan.length > 0 ? iRutan.length : null)
              setIRutan([])
              setOppet({ ny: { namn: soktext, kategori, underkategori } })
            }}
          />
        </Panel>
      )}

      {oppet !== null && 'vikter' in oppet && <FyllIVikter saker={alla} onSparat={(fore) => void vikterSparade(fore)} onStang={() => setOppet(null)} />}

      {oppet !== null && 'oversikt' in oppet && (
        <Panel etikett="Viktöversikt" rubrik={<h2 className="text-2xl">Viktöversikt</h2>} onStang={() => setOppet(null)}>
          <div className="space-y-5">
            <HelaForradet summa={summa} granskade={antalGranskade(alla)} />
            <ViktPerKategori summa={summa} />
            <StorstaVinsten vinst={storstaVinsten(alla)} />
            <Onskelista />
          </div>
        </Panel>
      )}

      {tillPacklistan.length > 0 && (
        <LaggIPacklista
          saker={tillPacklistan}
          kok={packkok?.namn}
          // Knappen som öppnade panelen är borta efteråt, så fokus går till kvittot, eller till sakens eller kökets rad.
          aterfokus={() => kvittolank.current ?? raden()}
          onStang={() => setOppet(null)}
          onKlar={(t) => {
            setOppet(null)
            if (packlista === 'valda') setValda(new Set())
            setUppdaterad(null)
            setIPacklista(t)
            // Saken säger vilka turer den ligger i.
            hamtaOm()
          }}
        />
      )}

      {oppenSak && oppet !== null && 'sakId' in oppet && (
        <SakPanel
          rubrik="Ändra saken"
          sak={oppenSak}
          borjaMed={oppet.falt}
          onStang={() => setOppet(null)}
          onKlar={() => {
            void fragaOmTurer(oppenSak.id)
            klar()
          }}
          onTaBort={() => {
            setOppet(null)
            bort.taBort([oppenSak.id])
          }}
        />
      )}

      {kopplas && (
        <BytTillProdukt
          sak={kopplas}
          forrad={alla}
          onStang={() => setOppet(null)}
          onKlar={() => {
            void fragaOmTurer(kopplas.id)
            klar()
            setTillagd({ sakId: kopplas.id })
          }}
        />
      )}

      {ny && (
        <SakPanel
          rubrik="Skapa egen produkt"
          onStang={() => setOppet(null)}
          forval={ny}
          onKlar={(sakId) => {
            klar()
            if (sakId) setTillagd({ sakId })
          }}
        />
      )}

      {laddfel ? (
        <Innehall>
          <Laddfel vad="ditt förråd" onForsokIgen={hamtaOm} />
        </Innehall>
      ) : saker === null ? (
        <Innehall>
          <Laddar text="Hämtar ditt förråd">
            <Skelett className="h-14 rounded-lg" />
            <Skelett className="h-36 rounded-lg" />
            <Skelett className="h-36 rounded-lg" />
          </Laddar>
        </Innehall>
      ) : alla.length === 0 ? (
        // Ett tomt förråd börjar med de fyra tunga, eller med en lista man redan har.
        !ny && (
          <Innehall>
            <div className="space-y-6 pt-3 lg:pt-6">
              <SaknadeSaker rubrik="Börja med det tunga" saknade={saknade} onValj={(s) => oppnaSok(s.kategori, s.underkategori)} />
              <div>
                <p className="text-muted-foreground">Har du redan en packlista?</p>
                <div className="flex flex-wrap gap-x-6">
                  <button type="button" aria-haspopup="dialog" onClick={() => oppnaSok(undefined, undefined, 'tur')} className={textlankStil}>
                    Hämta från en tur
                  </button>
                  <button type="button" aria-haspopup="dialog" onClick={() => oppnaSok(undefined, undefined, 'lista')} className={textlankStil}>
                    Ta in en lista
                  </button>
                </div>
              </div>
            </div>
          </Innehall>
        )
      ) : (
        <div className={cn('pt-1 pb-8 lg:pt-5', BANDLUFT)}>
          {/* I mobil ligger allt under varandra. På dator står kategorierna och det valda i en egen spalt som följer med. */}
          <div className="mx-auto max-w-[75rem] lg:grid lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-10 xl:gap-x-12">
            <div ref={sokrad} className="scroll-mt-5 lg:col-start-2">
              <div className="flex gap-2">
                <Forradssok sok={val.sok} onSok={setSok} />
                <Forradsval val={val} onVal={setVal} saker={alla} onOversikt={() => setOppet({ oversikt: true })} />
              </div>
              {(soker || (val.underkategori !== '' && !forfina.some((f) => f.nyckel === val.underkategori)) || !!val.granska) && <Filterrad val={val} onVal={setVal} saker={alla} visas={visade.length} />}
              {/* En sökning går direkt till träffarna. */}
              {!soker && (
                <div ref={bild} className="pt-3 max-lg:pb-1 print:hidden">
                  <Forradsbild
                    scen={scen}
                    onScen={setScen}
                    markerade={markeradePlatser(val)}
                    antal={{ ...antalIBilden(alla, 'klader'), ...antalIBilden(alla, 'utrustning') }}
                    liten={val.kategori !== ''}
                    hund={hund}
                    onValj={valjIBilden}
                  />
                  {(heltForrad || val.kategori === 'hund') && <Hundrad hund={hund} onValj={valjHund} className={cn(scen !== 'klader' && 'max-lg:hidden')} />}
                </div>
              )}
            </div>
            <div className="sticky top-0 z-20 -mx-4 border-b border-border bg-background max-lg:mt-1 sm:-mx-6 lg:top-5 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mx-0 lg:flex lg:max-h-[calc(100dvh-2.5rem)] lg:flex-col lg:self-start lg:border-b-0 print:hidden">
              <Kategorival
                grupper={menyval(alla, val, hund ? [...tomma, 'hund'] : tomma)}
                antal={filtrera(alla, { sok: val.sok, granska: val.granska, kategori: '' }).length}
                vald={valNyckel}
                scen={soker ? null : scen}
                onValj={(nytt) => (nytt === null ? valjKat('') : 'zon' in nytt ? valjZ(nytt.zon) : valjKat(nytt.kategori))}
              />
              <TaMedRuta saker={markerade} onTom={tomValet} onTaBort={taBortValda} onPacklista={packaValda} />
            </div>
            <div ref={lista} tabIndex={-1} role="group" aria-label="Dina saker" className={cn('@container min-w-0 scroll-mt-20 space-y-2 pt-5 outline-none lg:space-y-3 lg:col-start-2 lg:scroll-mt-5', val.kategori !== '' && 'max-lg:min-h-[70dvh]')}>
              {heltForrad && delar.length > 1 && (
                <div className="-mt-4 mb-1 flex justify-end">
                  <button type="button" onClick={() => sattHopfallda(new Set(allaOppna ? delnycklar : []))} className={cn(textlankStil, 'text-sm')}>
                    {allaOppna ? 'Stäng alla' : 'Öppna alla'}
                  </button>
                </div>
              )}
              {visade.length === 0 && delar.length === 0 ? (
                <TomtLage
                  kompakt
                  text={(val.underkategori || val.kategori) && !val.sok.trim() ? 'Här finns inga saker än.' : 'Inga saker i förrådet matchar.'}
                  knapp={
                    <div className="flex flex-wrap gap-3">
                      {val.kategori && !soker && !val.granska && (
                        <Button aria-haspopup="dialog" onClick={() => laggTillHar(val)}>
                          <Plus className="size-4" aria-hidden />
                          Lägg till
                        </Button>
                      )}
                      <Button variant="outline" onClick={() => setVal(utanFilter(val))}>
                        Visa hela förrådet
                      </Button>
                    </div>
                  }
                />
              ) : (
                delar.map((del) => (
                  <Kategoridel
                    key={val.zon ?? del.kategori.nyckel}
                    zon={val.zon}
                    rubrikrad={!soker && val.kategori !== ''}
                    enSort={val.underkategori !== ''}
                    flikar={
                      forfina.length > 0 && (
                        <Fininval
                          val={forfina}
                          vald={val.underkategori}
                          etikett={del.kategori.etikett}
                          onValj={(f) => setVal(f?.zon ? valjZon(val, f.zon) : val.zon ? valjZon(val, val.zon, f?.nyckel) : valjKategori(val, val.kategori, f?.nyckel ?? ''))}
                        />
                      )
                    }
                    grupp={del}
                    sortering={val.sortering}
                    oppen={!hopfallda.has(del.kategori.nyckel)}
                    onVaxlaOppen={() => sattHopfallda(vaxlaAlla(hopfallda, [del.kategori.nyckel]))}
                    {...radhjalp}
                    forst={
                      medEgnaKok &&
                      del.kategori.nyckel === 'kok' && (
                        <EgnaKokDel kok={kokLista} saker={alla} valda={valda} onVaxla={radhjalp.onVaxla} onVisa={(kokId) => detaljKok.oppna(kokId)} onBygg={() => setOppet({ kok: 'ny' })} />
                      )
                    }
                  />
                ))
              )}
              <div className="space-y-8 not-empty:pt-6">
                <SaknadeSaker rubrik="Det här saknas" saknade={saknade} onValj={(s) => oppnaSok(s.kategori, s.underkategori)} />
                {heltForrad && <TillViktoversikt onOppna={() => setOppet({ oversikt: true })} />}
              </div>
            </div>
          </div>
        </div>
      )}

      {visad && (
        <Sakvy
          sak={visad}
          alla={alla}
          kokLista={kokLista}
          onVisaKok={(kokId) => {
            detalj.stang()
            detaljKok.oppna(kokId)
          }}
          onPacklista={() => {
            detalj.stang()
            setIPacklista(null)
            setOppet({ packlista: { sakId: visad.id } })
          }}
          onAndra={(falt) => {
            detalj.stang()
            setOppet({ sakId: visad.id, falt })
          }}
          onKoppla={() => {
            detalj.stang()
            setOppet({ koppla: visad.id })
          }}
          turer={sakernasTurer}
          onUppdateraTurer={() => {
            detalj.stang()
            setUppdaterad(null)
            setTurfraga([{ sak: visad, turer: turerAttUppdatera(visad, sakernasTurer) }])
          }}
          onAndrad={hamtaOm}
          onViktAndrad={() => {
            void fragaOmTurer(visad.id)
            hamtaOm()
          }}
          onByt={detalj.byt}
          onStang={detalj.stang}
        />
      )}

      {visatKok && (
        <KokVy
          kok={visatKok}
          saker={alla}
          onTaMed={() => {
            detaljKok.stang()
            setIPacklista(null)
            setOppet({ packlista: { kokId: visatKok.id } })
          }}
          onAndra={() => {
            detaljKok.stang()
            setOppet({ kok: visatKok.id })
          }}
          onAndrad={hamtaOm}
          onBorttaget={() => {
            detaljKok.stang()
            hamtaOm()
          }}
          onByt={detaljKok.byt}
          onStang={detaljKok.stang}
        />
      )}

      {kokOppet !== null && (
        <KokPanel
          kok={kokOppet === 'ny' ? null : (kokLista.find((k) => k.id === kokOppet) ?? null)}
          kokLista={kokLista}
          saker={alla}
          onStang={() => setOppet(null)}
          onKlar={(kokId) => {
            setOppet(null)
            hamtaOm()
            detaljKok.oppna(kokId)
          }}
        />
      )}

      {harValt && (
        <TaMedRad
          saker={markerade}
          onTom={tomValet}
          onTaBort={taBortValda}
          onPacklista={packaValda}
          angra={bort.vantar.length > 0 ? { text: borttagenText(bort.vantar, sakernasTurer), sekunder: bort.sekunder, onAngra: bort.angra } : null}
        />
      )}
      <Jamforlist dold={harValt || bort.vantar.length > 0 || uppdaterad !== null || iPacklista !== null} />
      {/* I mobil ligger Ångra i raden för det valda. På dator har den alltid en egen rad. */}
      {bort.vantar.length > 0 && (
        <div className={cn(harValt && 'max-lg:hidden')}>
          <Angrarad text={borttagenText(bort.vantar, sakernasTurer)} sekunder={bort.sekunder} onAngra={bort.angra} />
        </div>
      )}
      {/* Längst ner på skärmen, eftersom saken kan ligga långt ner i listan. */}
      {uppdaterad && !iPacklista && !harValt && !turfraga && bort.vantar.length === 0 && (
        <Kvittorad text={uppdaterad} onStang={() => setUppdaterad(null)} />
      )}
      {iPacklista && !harValt && bort.vantar.length === 0 && (
        <div className={cn(fastRad, 'flex-nowrap items-start sm:items-center')}>
          <div className="min-w-0 flex-1 pt-2.5 sm:flex sm:items-center sm:justify-between sm:gap-4 sm:pt-0">
            <p id="kvitto-packlista" role="status" className="text-sm font-medium break-words">
              {iPacklista.text}
            </p>
            <Link ref={kvittolank} to={iPacklista.lank} aria-describedby="kvitto-packlista" className={cn(textlankStil, 'shrink-0 text-sm')}>
              {iPacklista.tur ? 'Öppna packningen' : 'Öppna listan'}
            </Link>
          </div>
          <IkonKnapp etikett="Stäng" onClick={() => setIPacklista(null)}>
            <X className="size-4" aria-hidden />
          </IkonKnapp>
        </div>
      )}
      {turfraga && (
        <UppdateraTurer
          fraga={turfraga}
          onStang={() => setTurfraga(null)}
          onKlar={(text) => {
            setTurfraga(null)
            setIPacklista(null)
            setUppdaterad(text)
            hamtaOm()
          }}
        />
      )}
    </div>
  )
}

/** Hämtar förrådet med katalogens uppgifter varje gång omgången räknas upp. */
function useHamtaForradet(omgang: number, setSaker: (s: Forradssak[]) => void, setLaddfel: (f: boolean) => void) {
  useEffect(() => {
    supabase
      ?.from('forradssaker')
      .select('id, produkt_id, namn, kategori, underkategori, antal, vikt_g, vagd_g, typ, notering, skapad, storlek, egenskaper, produkter(id, marke, modell, packvikt_g, kontrollerad, granskad, kalla_typ, version, underkategori, minvikt_g, kalla, egenskaper)')
      .then(({ data, error }) => {
        setLaddfel(!!error)
        if (!error) setSaker((data as unknown as Forradssak[] | null) ?? [])
      })
  }, [omgang, setSaker, setLaddfel])
}

/** Det som inte är band, i sidans bredd och luft. */
function Innehall({ children }: { children: ReactNode }) {
  return (
    <div className={cn('py-4', BANDLUFT)}>
      <div className="mx-auto max-w-[75rem]">{children}</div>
    </div>
  )
}

/** Det som är valt och hur mycket som visas, när sökningen eller ett filter döljer saker. */
function Filterrad({ val, onVal, saker, visas }: { val: Listval; onVal: (val: Listval) => void; saker: Forradssak[]; visas: number }) {
  const rensa = () => onVal({ ...utanFilter(val), sok: val.sok })
  const underetikett = underkategorivalIForradet(saker, val.kategori, val.underkategori).find((u) => u.nyckel === val.underkategori)?.etikett
  const aktiva: AktivtFilter[] = []
  if (val.underkategori) aktiva.push({ nyckel: 'underkategori', text: underetikett ?? val.underkategori, onTaBort: () => onVal(valjKategori(val, val.kategori, '')) })
  if (val.granska) aktiva.push({ nyckel: 'granska', text: 'Saknad eller uppskattad vikt', onTaBort: () => onVal({ ...val, granska: false }) })
  return (
    <div>
      <AktivaFilter filter={aktiva} onRensaAllt={rensa} />
      <div className="flex min-h-11 flex-wrap items-center gap-x-4">
        <p role="status" className="text-sm text-muted-foreground">
          Visar {visas} av {saker.length} saker.
        </p>
        {/* Filtren tas bort med Rensa allt. */}
        {aktiva.length === 0 && (
          <button type="button" onClick={() => onVal(utanFilter(val))} className={cn(textlankStil, 'text-sm')}>
            Visa hela förrådet
          </button>
        )}
      </div>
    </div>
  )
}

const lankKlass = cn(textlankStil, 'text-sm')

/** Saken som den jämförs: som produkten den kommer från. Egna saker som inte kommer från katalogen jämförs inte. */
function jamforsak(sak: Forradssak): Jamforsak | null {
  const p = sak.produkter
  if (!p) return null
  return produktTillSak({ id: p.id, marke: p.marke, modell: p.modell, version: p.version ?? null, kategori: kategoriForUnder(p.underkategori)?.nyckel ?? sak.kategori, underkategori: p.underkategori })
}

/**
 * Detaljvyn för en sak i förrådet: kategorin, storleken och Granskad som brickor, namnet, vikt och antal som nyckeltal,
 * katalogens uppgifter, din anteckning, köket och Finns hos. I foten står bara Ändra, som öppnar formuläret i en panel,
 * och Jämför. Ta bort finns längst ner i formuläret.
 */
function Sakvy({
  sak,
  alla,
  kokLista,
  onVisaKok,
  turer,
  onPacklista,
  onAndra,
  onKoppla,
  onAndrad,
  onViktAndrad,
  onUppdateraTurer,
  onByt,
  onStang,
}: {
  sak: Forradssak
  /** Allt i förrådet, för förslagen att jämföra med. */
  alla: readonly Forradssak[]
  /** Turerna som ens saker ligger i. */
  turer: readonly SakITur[]
  kokLista: Kok[]
  onVisaKok: (kokId: string) => void
  /** Lägger saken i en packlista, med samma panel som för flera saker. */
  onPacklista: () => void
  /** Öppnar formuläret, med markören i vikten när det är den som ska fyllas i. */
  onAndra: (falt?: 'vikt') => void
  /** Välj märke och modell ur katalogen till en egen sak. */
  onKoppla: () => void
  onAndrad: () => void
  onViktAndrad: () => void
  /** Öppnar frågan om turerna igen, när saken skiljer sig från kommande turer. */
  onUppdateraTurer: () => void
  onByt: (id: string) => void
  onStang: () => void
}) {
  const produkt = sak.produkter
  const somJamfors = jamforsak(sak)
  const egna = alla.flatMap((s) => {
    const som = jamforsak(s)
    return som ? [{ sak: som, vikt_g: s.vikt_g }] : []
  })
  const bild = utrustningsbild(sak.underkategori)
  const nyckeltal = [
    { etikett: sak.antal === 1 && arPar(sak.underkategori) ? 'Vikt per par' : 'Vikt', varde: sak.vikt_g === null ? 'Ingen vikt' : formateraVikt(sak.antal * sak.vikt_g) },
    { etikett: 'Antal', varde: String(sak.antal) },
    ...(sak.antal > 1 && sak.vikt_g !== null ? [{ etikett: arPar(sak.underkategori) ? 'Per par' : 'Per styck', varde: formateraVikt(sak.vikt_g) }] : []),
  ]
  return (
    <DetaljVy
      id={sak.id}
      rubrik={listnamn(sak)}
      onByt={onByt}
      onStang={onStang}
      bilder={bild ? [<Katalogbild key={bild} namn={bild} />] : []}
      ikon={<Kategoriikon kategori={sak.kategori as KategoriNyckel} storlek={96} className="text-muted-foreground" />}
      brickor={
        <>
          {raddelar(sak, anvandsIText(sak.id, kokLista), null).map((text) => (
            <Bricka key={text} className="shrink-0 whitespace-nowrap">
              {text}
            </Bricka>
          ))}
          {/* Katalogens uppgifter visas i vyn även när saken har egen vikt, så märket står kvar här. I listan, där vikten syns, står det bara utan egen vikt. */}
          {sak.produkter && <Granskad produkt={sak.produkter} />}
        </>
      }
      undertitel={viktjamforelse(sak).egen ? 'Egen vikt' : null}
      nyckeltal={nyckeltal}
      fot={
        <div className="flex flex-wrap items-center gap-2">
          <Button className="w-full sm:w-auto" onClick={onPacklista}>
            <ListChecks className="size-4" aria-hidden />
            Lägg till i packlista
          </Button>
          <Button variant="outline" className="flex-1 sm:flex-none" onClick={() => onAndra()}>
            <Pencil className="size-4" aria-hidden />
            Ändra
          </Button>
          {somJamfors && <JamforKnapp vy="sak" sak={somJamfors} />}
        </div>
      }
    >
      {somJamfors && <Jamforforslag vy="sak" sak={somJamfors} vikt_g={sak.vikt_g} egna={egna} />}
      <Sakinnehall key={sak.id} sak={sak} turer={turer} kokLista={kokLista} onAndrad={onAndrad} onViktAndrad={onViktAndrad} onUppdateraTurer={onUppdateraTurer} onKoppla={onKoppla} onVikt={() => onAndra('vikt')} onVisaKok={onVisaKok} />
      {produkt && <FinnsHos lankar={finnsHos([{ url: produkt.kalla, typ: produkt.kalla_typ === 'butik' ? 'butik' : 'tillverkare' }])} />}
    </DetaljVy>
  )
}

/** Raderna i Din sak som inte redan står överst i vyn (kategorin i brickorna, vikten och antalet i nyckeltalen). */
const STAR_OVERST = new Set(['Kategori', 'Vikt per styck', 'Antal'])

/**
 * Innehållet i detaljvyn för en sak: katalogens uppgifter, din sak med det som inte står överst, anteckningen, köket och
 * en kort rad om det som kommer. Har saken egen vikt går katalogens vikt att sätta tillbaka här.
 */
function Sakinnehall({
  sak,
  turer,
  kokLista,
  onAndrad,
  onViktAndrad,
  onUppdateraTurer,
  onKoppla,
  onVikt,
  onVisaKok,
}: {
  sak: Forradssak
  turer: readonly SakITur[]
  kokLista: Kok[]
  onAndrad: () => void
  onViktAndrad: () => void
  onUppdateraTurer: () => void
  onKoppla: () => void
  onVikt: () => void
  onVisaKok: (kokId: string) => void
}) {
  const id = useId()
  const minaTurer = liggerI(sak.id, turer)
  const skiljer = turerAttUppdatera(sak, turer).length
  const [visaAlla, setVisaAlla] = useState(false)
  const [aterstaller, setAterstaller] = useState(false)
  const [fel, setFel] = useState('')
  const { grund, viktiga, ovriga } = sakdetaljer(sak)
  const { egen, katalogG } = viktjamforelse(sak)
  const produkt = sak.produkter
  const rapportera = produkt ? felrapportLank(produkt) : null
  const harEgenskapsfalt = egenskapsfalt(sak.underkategori ?? '').viktiga.length > 0
  const dinSak = grund.filter((r) => !STAR_OVERST.has(r.etikett))
  // För kläder: ens storlek och om katalogens vikt gäller den, till exempel "Herr, storlek XL · vikt i storlek M".
  const storlekText = produkt && arKlader(produkt.underkategori) && !egen ? forradsStorlekText(konEtikett(produkt.egenskaper), sak.storlek ?? null, viktstorlek(produkt.egenskaper)) : null
  const status = viktstatus(sak)

  /** Sätter tillbaka katalogens vikt. Sparas direkt, eftersom det är lätt att ändra tillbaka. */
  async function aterstallVikt() {
    if (!supabase || katalogG === null) return
    setAterstaller(true)
    setFel('')
    const { error } = await supabase.from('forradssaker').update({ vikt_g: katalogG }).eq('id', sak.id)
    setAterstaller(false)
    if (error) {
      setFel('Det gick inte att återställa vikten. Kontrollera uppkopplingen och försök igen.')
      return
    }
    onViktAndrad()
  }

  return (
    <div className="space-y-5">
      {status !== 'kand' && (
        <div className="flex flex-wrap items-center gap-x-3 rounded-md bg-hjortron-soft px-4 py-1 text-sm text-hjortron-strong">
          <Scale className="size-4 shrink-0" aria-hidden />
          <p className="min-w-0 flex-1">{status === 'saknas' ? 'Saken saknar vikt' : 'Vikten är uppskattad'}</p>
          <button type="button" onClick={onVikt} className={cn('min-h-11 font-medium underline decoration-1 underline-offset-4 transition-all hover:decoration-2', fokus)}>
            {status === 'saknas' ? 'Lägg till vikt' : 'Skriv din vikt'}
          </button>
        </div>
      )}
      <section aria-labelledby={`${id}-katalog`} className="min-w-0 space-y-2">
        <h3 id={`${id}-katalog`} className="text-lg">
          {produkt ? 'Från katalogen' : 'Din egen produkt'}
        </h3>
        {produkt && !granskning(produkt).marke && <p className="text-sm text-muted-foreground">{granskning(produkt).forklaring}</p>}
        {!produkt && viktiga.length + ovriga.length === 0 && (
          <p className="text-sm text-muted-foreground">{harEgenskapsfalt ? 'Inga egenskaper än. Lägg till med Ändra.' : 'Den finns bara i ditt förråd.'}</p>
        )}
        {!produkt && kanVaraIKatalogen(sak.kategori) && (
          <Button variant="outline" aria-haspopup="dialog" onClick={onKoppla}>
            Välj märke och modell
          </Button>
        )}
        {viktiga.length > 0 && <Detaljlista rader={viktiga} />}
        {ovriga.length > 0 && (
          <>
            <button type="button" aria-expanded={visaAlla} aria-controls={`${id}-alla`} onClick={() => setVisaAlla((v) => !v)} className={cn(lankKlass, 'no-underline')}>
              {visaAlla ? 'Dölj specifikationerna' : 'Visa alla specifikationer'}
              <ChevronDown className={cn('size-4 transition-transform', visaAlla && 'rotate-180')} aria-hidden />
            </button>
            <div id={`${id}-alla`} hidden={!visaAlla}>
              <Detaljlista rader={ovriga} />
            </div>
          </>
        )}
      </section>

      <section aria-labelledby={`${id}-din`} className="min-w-0 space-y-2">
        <h3 id={`${id}-din`} className="text-lg">
          Din sak
        </h3>
        {dinSak.length > 0 && <Detaljlista rader={dinSak} />}
        {storlekText && <p className="text-sm text-muted-foreground">{storlekText}</p>}
        {egen && (
          <Button variant="ghost" className="-ml-3 px-3" disabled={aterstaller} onClick={aterstallVikt}>
            <RotateCcw className="size-4" aria-hidden />
            {aterstaller ? 'Återställer …' : 'Återställ till katalogens vikt'}
          </Button>
        )}
        {fel && (
          <p role="alert" className="text-sm text-destructive">
            {fel}
          </p>
        )}
        <div className="pt-1">
          <p className="text-sm font-medium">Din anteckning</p>
          <p className="text-sm break-words text-muted-foreground">{sak.notering ?? 'Ingen anteckning. Lägg till en med Ändra.'}</p>
        </div>
      </section>

      {minaTurer.length > 0 && (
        <section aria-labelledby={`${id}-turer`} className="min-w-0 space-y-1">
          <h3 id={`${id}-turer`} className="text-lg">
            Ligger i
          </h3>
          <p className="text-sm text-muted-foreground">Bara du ser det här.</p>
          {skiljer > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 rounded-md bg-accent-soft px-4 py-1 text-sm">
              <p className="min-w-0 flex-1">{skiljerText(skiljer)}</p>
              <button type="button" onClick={onUppdateraTurer} className={cn('min-h-11 font-medium underline decoration-1 underline-offset-4 transition-all hover:decoration-2', fokus)}>
                Uppdatera
              </button>
            </div>
          )}
          <ul className="divide-y divide-border">
            {minaTurer.map((t) => (
              <li key={t.id}>
                <Link to={packningsAdress(t.id, 'planera')} className={cn('group flex min-h-12 items-center gap-3 py-2', fokus)}>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium break-words group-hover:underline">{t.namn}</span>
                    {t.avresa && <span className="block text-sm text-muted-foreground">{datumIntervall(t.avresa, t.hemkomst)}</span>}
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {sak.kategori === 'kok' && <SakensKok sak={sak} kokLista={kokLista} onAndrad={onAndrad} onVisaKok={onVisaKok} />}

      {/* Bara en kort rad om det som kommer. Exemplen visas på förrådets översikt, aldrig i en riktig saks vy. */}
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <KommerSnartEtikett />
        När saken köptes, turer och nätter den har följt med, pris per natt, och att låna ut och pensionera den.
      </p>

      {rapportera && (
        <p className="text-sm text-muted-foreground">
          Fel uppgift?{' '}
          <a href={rapportera} className={lankKlass}>
            Meddela oss
          </a>
        </p>
      )}
    </div>
  )
}
