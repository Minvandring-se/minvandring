import { ChartColumn, ChevronDown, ChevronRight, ListPlus, MoreHorizontal, Scale, NotebookPen, Pencil, Plus, ArrowDownUp, RotateCcw, Trash2, Undo2, X } from 'lucide-react'
import { Kategoriikon } from '@/moduler/utrustning/komponenter/Kategoriikon'
import { Fragment, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { SidRubrik } from '@/components/app/SidRubrik'
import { TomtLage } from '@/components/app/TomtLage'
import { HelaForradet, Onskelista, StorstaVinsten, ViktPerKategori } from '@/moduler/utrustning/komponenter/Forradsoversikt'
import { Detaljlista } from '@/moduler/utrustning/komponenter/Detaljlista'
import { Kryssruta, Ungefar } from '@/moduler/utrustning/komponenter/Kryssruta'
import { borttagenText, hamtaTurfraga, liggerI, UppdateraTurer, useSakernasTurer, vikterSaknas, type SakITur, type Turfraga } from '@/moduler/packning'
import { datumIntervall, packningsAdress } from '@/moduler/turer'
import { Granskad } from '@/moduler/utrustning/komponenter/Granskad'
import { Kategorifilter } from '@/moduler/utrustning/komponenter/Kategorifilter'
import { LaggIPacklista, type Tillagda } from '@/moduler/utrustning/komponenter/LaggIPacklista'
import { ProduktSok } from '@/moduler/utrustning/komponenter/ProduktSok'
import { SakFormular } from '@/moduler/utrustning/komponenter/SakFormular'
import { SakPanel } from '@/moduler/utrustning/komponenter/SakPanel'
import { JamforKnapp, Jamforlist, produktTillSak, type Jamforsak } from '@/moduler/jamfor'
import { DETALJ_ATTRIBUT, DetaljVy, FinnsHos } from '@/components/ui/detaljvy'
import { textlankStil } from '@/components/ui/knappStil'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Bricka } from '@/components/ui/bricka'
import { KommerSnartEtikett } from '@/components/ui/kommerSnart'
import { AktivaFilter, Filterknapp, Filterpanel, type AktivtFilter } from '@/components/ui/sokruta'
import { SokFalt } from '@/components/ui/sokfalt'
import { Select } from '@/components/ui/select'
import { Panel } from '@/components/ui/panel'
import { Sektion } from '@/components/ui/sektion'
import { Katalogbild } from '@/components/app/Katalogbild'
import { useBortagning } from '@/hooks/useBortagning'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { finnsHos } from '@/lib/detaljvy'
import { useSidtitel } from '@/hooks/useSidtitel'
import {
  antalGranskade,
  behoverGranskas,
  flerKategorier,
  formateraVikt,
  kategoriFor,
  kategoriForUnder,
  listdelar,
  sakdetaljer,
  saknadeGrundsaker,
  storstaVinsten,
  summeraForrad,
  valdaSummor,
  vaxlaAlla,
  viktstatus,
  viktjamforelse,
  type Forval,
  type KategoriNyckel,
  type Listdel,
  type SaknadGrundsak,
  type UnderkategoriNyckel,
} from '@/moduler/utrustning/logik/forrad'
import {
  SORTERINGAR,
  adressFranVal,
  doljsAvFiltret,
  filtrera,
  harFilter,
  kategorivalIForradet,
  sortera,
  underkategorivalIForradet,
  utanFilter,
  valFranAdress,
  valjKategori,
  type Listval,
} from '@/moduler/utrustning/logik/forradslista'
import { anvandsIText, type Kok } from '@/moduler/utrustning/logik/egnaKok'
import { useEgnaKok } from '@/moduler/utrustning/hookar/useEgnaKok'
import { EgnaKokDel, KokPanel, KokVy, SakensKok } from '@/moduler/utrustning/komponenter/EgnaKok'
import { granskning } from '@/moduler/utrustning/logik/granskning'
import { felrapportLank } from '@/lib/kontakt'
import { Angrarad } from '@/components/app/Angrarad'
import { fastRad } from '@/components/app/fastRad'
import { listnamn, raddelar } from '@/moduler/utrustning/logik/forradsrad'
import { tolkaVikt, visaTolkning, sakerText } from '@/moduler/packning'
import { grupperaKategori } from '@/moduler/utrustning/logik/plaggtyp'
import { arKlader } from '@/moduler/utrustning/logik/produktegenskaper'
import { forradsStorlekText, konEtikett, viktstorlek } from '@/moduler/utrustning/logik/kladstorlek'
import { supabase } from '@/lib/supabase'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'
import { utrustningsbild } from '@/lib/kategoribilder'

/**
 * Vad som är öppet: sökningen i katalogen (dialogen Lägg till utrustning), formuläret för en egen sak,
 * formuläret för en sak som ändras, viktöversikten eller valet av packlista för de markerade sakerna.
 */
type Oppet =
  | { sok: true; kategori?: KategoriNyckel; underkategori?: UnderkategoriNyckel }
  | { ny: Forval }
  | { sakId: string }
  | { oversikt: true }
  | { packlista: true }
  /** Bygg ett kök, eller ändra köket med id. */
  | { kok: 'ny' | string }
  | null

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/**
 * Mitt förråd: ett kompakt sidhuvud med antal och totalvikt, en verktygsrad med sök, filter, sortering och
 * viktöversikten, och sakerna i kategorigrupper som går att fälla ihop. Varje sak har en kryssruta. När något är
 * markerat visas en fast rad längst ner med antal, känd vikt, Ta bort och Lägg till i packlista. Förslagen för det
 * som saknas står längst ner. Bara man själv ser sitt förråd.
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
  // Fler än en sak lades till i rutan. Då visas antalet i stället för namnet.
  const [flera, setFlera] = useState<number | null>(null)
  // Packlistan de markerade sakerna senast lades i.
  const [iPacklista, setIPacklista] = useState<Tillagda | null>(null)
  const [valda, setValda] = useState<ReadonlySet<string>>(new Set())
  // Uppmaningen att markera prylar, när man trycker Lägg till i packlista utan att ha valt något.
  const [uppmaning, setUppmaning] = useState(false)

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
    if (fore) setTurfraga(await hamtaTurfraga(fore))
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

  // Sök, kategori och sortering sparas i adressen, så att de finns kvar vid omladdning.
  const [parametrar, setParametrar] = useSearchParams()
  const val = valFranAdress(parametrar)
  const setVal = (nytt: Listval) => setParametrar(adressFranVal(nytt), { replace: true })
  // Söktexten läses från den senaste adressen, inte från den som gällde vid förra renderingen, så att inga tecken
  // försvinner när man skriver snabbt.
  const setSok = (sok: string) => setParametrar((forra) => adressFranVal({ ...valFranAdress(forra), sok }), { replace: true })
  const visade = filtrera(alla, val)
  const oppenSak = oppet !== null && 'sakId' in oppet ? oppet.sakId : null
  // Saken som visas i detaljvyn. Den står i adressen (?sak=<id>), så att bakåtknappen stänger vyn.
  const detalj = useDetaljParam('sak')
  const visad = detalj.id ? alla.find((s) => s.id === detalj.id) : undefined
  // Ett eget kök i detaljvyn (?kok=<id>).
  const detaljKok = useDetaljParam('kok')
  const visatKok = detaljKok.id ? kokLista.find((k) => k.id === detaljKok.id) : undefined
  const kokOppet = oppet !== null && 'kok' in oppet ? oppet.kok : null
  const radhjalp: Radhjalp = {
    kokLista,
    oppenSak,
    onVisa: detalj.oppna,
    onKlar: () => {
      if (oppenSak) void fragaOmTurer(oppenSak)
      klar()
    },
    onAvbryt: () => setOppet(null),
    valda,
    onVaxla: (ids) => {
      setUppmaning(false)
      setValda((v) => vaxlaAlla(v, ids))
    },
    onTaBort: (sakId) => {
      setOppet(null)
      bort.taBort([sakId])
    },
  }
  const ny = oppet !== null && 'ny' in oppet ? oppet.ny : null
  // En sak som just sparats men som sök eller filter döljer. Då går formuläret för att ändra den inte att öppna i listan.
  const dold = tillagd !== null && doljsAvFiltret(tillagd.sakId, alla, visade)
  // Rutan visas först när förrådet har hämtats om och saken finns i det, så att Ändra alltid öppnar något.
  const tillagdNamn = tillagd ? alla.find((s) => s.id === tillagd.sakId)?.namn : undefined
  const oppnaSok = (kategori?: KategoriNyckel, underkategori?: UnderkategoriNyckel) => {
    setTillagd(null)
    setFlera(null)
    setIRutan([])
    setOppet({ sok: true, kategori, underkategori })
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
  const delar = listdelar(summeraForrad(visade).grupper, [])
  const saknade = heltForrad ? saknadeGrundsaker(alla) : []
  const fler = heltForrad ? flerKategorier(alla) : []
  const visaRad = valt.antal > 0
  // Egna kök står före kategorin Kök när hela förrådet eller Kök visas och man har köksutrustning eller kök.
  const egnaKok = (heltForrad || val.kategori === 'kok') && (kokLista.length > 0 || alla.some((s) => s.kategori === 'kok')) && (
    <EgnaKokDel
      kok={kokLista}
      saker={alla}
      valda={valda}
      onVaxla={radhjalp.onVaxla}
      onVisa={(kokId) => detaljKok.oppna(kokId)}
      onBygg={() => setOppet({ kok: 'ny' })}
    />
  )

  return (
    // Plats längst ner för den fasta raden, så att den sista saken går att se och trycka på.
    <div className={cn('space-y-5', (visaRad || bort.vantar.length > 0 || uppdaterad) && 'pb-44 lg:pb-28')}>
      <SidRubrik rubrik="Mitt förråd" />

      <div className="space-y-2">
        {alla.length > 0 && <Verktygsrad val={val} onVal={setVal} onSok={setSok} saker={alla} visas={visade.length} onOversikt={() => setOppet({ oversikt: true })} />}
        <Atgardsknappar
          visaPacklista={alla.length > 0 && visade.length > 0}
          uppmaning={uppmaning}
          onLaggTill={() => oppnaSok()}
          onPacklista={() => {
            if (valt.antal === 0) return setUppmaning(true)
            setIPacklista(null)
            setOppet({ packlista: true })
          }}
        />
      </div>

      {sok && (
        <Panel
          etikett="Lägg till utrustning"
          rubrik={<h2 className="text-2xl">Lägg till utrustning</h2>}
          onStang={stangSok}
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
            onTillagd={(sakId) => {
              setIRutan((r) => [...r, sakId])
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

      {oppet !== null && 'packlista' in oppet && markerade.length > 0 && (
        <LaggIPacklista
          saker={markerade}
          onStang={() => setOppet(null)}
          onKlar={(t) => {
            setOppet(null)
            setValda(new Set())
            setIPacklista(t)
          }}
        />
      )}

      {ny && (
        <SakPanel
          rubrik="Ny egen sak"
          onStang={() => setOppet(null)}
          forval={ny}
          onKlar={(sakId) => {
            klar()
            if (sakId) setTillagd({ sakId })
          }}
          onAvbryt={() => oppnaSok()}
        />
      )}

      {iPacklista && (
        <Status onStang={() => setIPacklista(null)}>
          <p className="font-medium">
            {iPacklista.antal === 1 ? '1 sak' : `${iPacklista.antal} saker`} ligger nu i {iPacklista.tur ? 'packningen för' : 'packlistan'} {iPacklista.namn}.
          </p>
          {iPacklista.utanModell && <p>Dina egna saker sparades inte på raderna. Öppna packningen, tryck på raden och välj din.</p>}
          <Link to={iPacklista.lank} className={cn('inline-flex min-h-11 items-center font-medium underline underline-offset-4', fokus)}>
            {iPacklista.tur ? 'Öppna packningen' : 'Öppna packlistan'}
          </Link>
        </Status>
      )}

      {flera !== null && (
        <div role="status" className="rounded-md bg-hjortron-soft px-4 py-2 text-sm text-hjortron-strong">
          <p className="flex min-h-11 items-center font-medium">{sakerText(flera)} ligger nu i ditt förråd.</p>
        </div>
      )}

      {tillagd && dold && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-md bg-hjortron-soft px-4 py-2 text-sm text-hjortron-strong">
          <p className="font-medium">Sparad. Saken döljs av filtret.</p>
          <button type="button" className={cn('min-h-11 font-medium underline decoration-1 underline-offset-4 transition-all hover:decoration-2', fokus)} onClick={() => setVal(utanFilter(val))}>
            Visa alla
          </button>
        </div>
      )}

      {tillagd && !dold && tillagdNamn && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-md bg-hjortron-soft px-4 py-2 text-sm text-hjortron-strong">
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

      {laddfel ? (
        <Laddfel vad="ditt förråd" onForsokIgen={hamtaOm} />
      ) : saker === null ? (
        <Laddar text="Hämtar ditt förråd">
          <Skelett className="h-14 rounded-lg" />
          <Skelett className="h-36 rounded-lg" />
          <Skelett className="h-36 rounded-lg" />
        </Laddar>
      ) : alla.length === 0 ? (
        // Ett tomt förråd börjar med förslagen: de fyra tunga och fler kategorier.
        !ny && (
          <div className="space-y-6">
            <p className="max-w-prose">Börja med de fyra tunga sakerna. De väger mest i ryggsäcken.</p>
            <Forslag saknade={saknade} kategorier={fler} onSaknad={(s) => oppnaSok(s.kategori, s.underkategori)} onKategori={(k) => oppnaSok(k)} />
          </div>
        )
      ) : (
        <div className="space-y-8">
          {visade.length === 0 ? (
            <TomtLage
              kompakt
              text={val.underkategori && !val.sok.trim() ? 'Inga saker i den här underkategorin.' : 'Inga saker i förrådet matchar.'}
              knapp={
                <Button variant="outline" onClick={() => setVal(utanFilter(val))}>
                  Visa hela förrådet
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {delar.map((del) => (
                <Fragment key={del.kategori.nyckel}>
                  {del.kategori.nyckel === 'kok' && egnaKok}
                  <Kategoridel del={del} sortering={val.sortering} {...radhjalp} />
                </Fragment>
              ))}
              {!delar.some((d) => d.kategori.nyckel === 'kok') && egnaKok}
            </div>
          )}
          <Forslag saknade={saknade} kategorier={fler} onSaknad={(s) => oppnaSok(s.kategori, s.underkategori)} onKategori={(k) => oppnaSok(k)} />
        </div>
      )}

      {/* Sammanfattningen står längst ner, så att listan börjar direkt under verktygen. */}
      {alla.length > 0 && (
        <p className="text-muted-foreground">
          <Sammanfattning saker={alla} viktG={summa.viktG} utanVikt={summa.utanVikt} kategorier={summa.grupper.length} />
        </p>
      )}

      {visad && (
        <Sakvy
          sak={visad}
          kokLista={kokLista}
          onVisaKok={(kokId) => {
            detalj.stang()
            detaljKok.oppna(kokId)
          }}
          onAndra={() => {
            // Formuläret öppnas i listan, som förut, när vyn har stängts.
            detalj.stang()
            setOppet({ sakId: visad.id })
          }}
          turer={sakernasTurer}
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

      {visaRad && (
        <Atgardsrad
          antal={valt.antal}
          viktG={valt.viktG}
          ungefar={markerade.some((s) => viktstatus(s) === 'uppskattad')}
          utanVikt={valt.utanVikt}
          onAvmarkera={() => setValda(new Set())}
          onTaBort={() => {
            bort.taBort(markerade.map((s) => s.id))
            setValda(new Set())
          }}
          onPacklista={() => {
            setIPacklista(null)
            setOppet({ packlista: true })
          }}
          angra={bort.vantar.length > 0 ? { text: borttagenText(bort.vantar, sakernasTurer), sekunder: bort.sekunder, onAngra: bort.angra } : null}
        />
      )}
      <Jamforlist dold={visaRad || bort.vantar.length > 0 || uppdaterad !== null} />
      {!visaRad && bort.vantar.length > 0 && <Angrarad text={borttagenText(bort.vantar, sakernasTurer)} sekunder={bort.sekunder} onAngra={bort.angra} />}
      {/* Längst ner på skärmen, eftersom saken kan ligga långt ner i listan. */}
      {uppdaterad && !visaRad && !turfraga && bort.vantar.length === 0 && (
        <div className={fastRad}>
          <p role="status" className="min-w-0 flex-1 text-sm font-medium break-words">
            {uppdaterad}
          </p>
          <IkonKnapp etikett="Stäng" onClick={() => setUppdaterad(null)}>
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
            setUppdaterad(text)
            hamtaOm()
          }}
        />
      )}
      {bort.fel && (
        <p role="alert" className="text-sm text-destructive">
          Det gick inte att ta bort. Sakerna finns kvar. Kontrollera uppkopplingen och försök igen.
        </p>
      )}
    </div>
  )
}

/** Hämtar förrådet med katalogens uppgifter varje gång omgången räknas upp. */
function useHamtaForradet(omgang: number, setSaker: (s: Forradssak[]) => void, setLaddfel: (f: boolean) => void) {
  useEffect(() => {
    supabase
      ?.from('forradssaker')
      .select('id, produkt_id, namn, kategori, underkategori, antal, vikt_g, typ, notering, skapad, storlek, produkter(id, marke, modell, packvikt_g, kontrollerad, granskad, kalla_typ, version, underkategori, minvikt_g, kalla, egenskaper)')
      .then(({ data, error }) => {
        setLaddfel(!!error)
        if (!error) setSaker((data as unknown as Forradssak[] | null) ?? [])
      })
  }, [omgang, setSaker, setLaddfel])
}

/** En ljus statusruta med en stängknapp, för det som just hände. */
function Status({ onStang, children }: { onStang: () => void; children: ReactNode }) {
  return (
    <div role="status" className="flex items-start gap-2 rounded-md bg-hjortron-soft py-1 pr-1 pl-4 text-sm text-hjortron-strong">
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 py-2.5">{children}</div>
      <IkonKnapp etikett="Stäng" onClick={onStang}>
        <X className="size-4" aria-hidden />
      </IkonKnapp>
    </div>
  )
}

/** Den mörkgröna raden när något är markerat, så att den syns tydligt mot listan i både ljust och mörkt läge. */
const valRad = fastRad.replace('border border-border bg-card', 'border border-yta-stark-linje bg-yta-stark text-yta-stark-foreground').replace('shadow-soft', 'shadow-[var(--shadow-lyft)]')

/**
 * Raden när något är markerat: antal och känd vikt, en meny med Avmarkera alla och Ta bort, och Välj packlista.
 * Antal och vikt hålls ihop. Räcker inte bredden står sammanfattningen på en egen rad och knapparna under.
 */
function Atgardsrad({
  antal,
  viktG,
  utanVikt,
  onAvmarkera,
  onTaBort,
  onPacklista,
  angra,
  ungefar,
}: {
  antal: number
  viktG: number
  utanVikt: number
  onAvmarkera: () => void
  onTaBort: () => void
  onPacklista: () => void
  /** En borttagning som går att ångra medan något är markerat. */
  angra: { text: string; sekunder: number; onAngra: () => void } | null
  /** Någon av de valda har uppskattad vikt, så summan visas med ≈. */
  ungefar: boolean
}) {
  return (
    <div role="region" aria-label="Valda saker" className={valRad}>
      <p className="mr-auto min-w-0 py-1 whitespace-nowrap" aria-live="polite">
        <span className="block font-semibold tabular-nums">
          {antal === 1 ? '1 vald' : `${antal} valda`} · {ungefar && <Ungefar />}
          {formateraVikt(viktG)}
        </span>
        {utanVikt > 0 && <span className="block text-xs text-yta-stark-muted">{utanVikt === 1 ? '1 utan vikt ingår inte' : `${utanVikt} utan vikt ingår inte`}</span>}
      </p>
      <div className="ml-auto flex items-center gap-1">
        <Valmeny onAvmarkera={onAvmarkera} onTaBort={onTaBort} />
        <Button variant="hjortron" onClick={onPacklista}>
          <ListPlus className="size-4" aria-hidden />
          Välj packlista
        </Button>
      </div>
      {angra && (
        <div role="status" className="flex w-full items-center justify-between gap-2 border-t border-yta-stark-linje pt-1">
          <p className="min-w-0 text-sm">{angra.text}</p>
          <Button variant="kant-stark" onClick={angra.onAngra}>
            <Undo2 className="size-4" aria-hidden />
            Ångra ({angra.sekunder})
          </Button>
        </div>
      )}
    </div>
  )
}

/** Menyn i raden för valda saker: Avmarkera alla och Ta bort. Stängs med Esc, ett val eller ett tryck utanför. */
function Valmeny({ onAvmarkera, onTaBort }: { onAvmarkera: () => void; onTaBort: () => void }) {
  const id = useId()
  const [oppen, setOppen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!oppen) return
    const utanfor = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOppen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOppen(false)
    document.addEventListener('pointerdown', utanfor)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', utanfor)
      document.removeEventListener('keydown', esc)
    }
  }, [oppen])
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={oppen}
        aria-controls={`${id}-meny`}
        onClick={() => setOppen((o) => !o)}
        className="flex size-11 items-center justify-center rounded-knapp text-yta-stark-muted hover:bg-yta-stark-linje/40 hover:text-yta-stark-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yta-stark-foreground"
      >
        <MoreHorizontal className="size-5" aria-hidden />
        <span className="sr-only">Fler val för valda saker</span>
      </button>
      {oppen && (
        <div id={`${id}-meny`} role="menu" className="absolute right-0 bottom-full mb-2 w-52 rounded-lg border border-border bg-card p-1 text-foreground shadow-[var(--shadow-lyft)]">
          <button
            type="button"
            role="menuitem"
            className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            onClick={() => {
              setOppen(false)
              onAvmarkera()
            }}
          >
            <X className="size-4" aria-hidden />
            Avmarkera alla
          </button>
          <button
            type="button"
            role="menuitem"
            className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm text-destructive hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            onClick={() => {
              setOppen(false)
              onTaBort()
            }}
          >
            <Trash2 className="size-4" aria-hidden />
            Ta bort valda
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * Förslagen längst ner: en tom ruta för var och en av de fyra tunga som saknas, och knappar för kategorier man inte
 * har fyllt på. Visas inte när inget saknas.
 */
function Forslag({
  saknade,
  kategorier,
  onSaknad,
  onKategori,
}: {
  saknade: SaknadGrundsak[]
  kategorier: { nyckel: KategoriNyckel; etikett: string }[]
  onSaknad: (s: SaknadGrundsak) => void
  onKategori: (k: KategoriNyckel) => void
}) {
  if (saknade.length === 0 && kategorier.length === 0) return null
  return (
    <Sektion rubrik="Förslag">
      <div className="space-y-4">
        {saknade.length > 0 && (
          <ul className="grid gap-3 md:grid-cols-2">
            {saknade.map((s) => (
              <li key={s.grupp}>
                <SaknadRuta saknad={s} onValj={() => onSaknad(s)} />
              </li>
            ))}
          </ul>
        )}
        {kategorier.length > 0 && (
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Fyll på fler kategorier</p>
            <ul className="-mx-3 flex flex-wrap gap-x-2">
              {kategorier.map((k) => (
                <li key={k.nyckel}>
                  <Button variant="ghost" className="px-3 text-primary" onClick={() => onKategori(k.nyckel)}>
                    <Plus className="size-4" aria-hidden />
                    <span className="sr-only">Lägg till i </span>
                    {k.etikett}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Sektion>
  )
}

/** En tom ruta för en av de fyra tunga som saknas. Hela rutan är en knapp som öppnar Lägg till utrustning. */
function SaknadRuta({ saknad, onValj }: { saknad: SaknadGrundsak; onValj: () => void }) {
  return (
    <button
      type="button"
      onClick={onValj}
      className={cn(
        'flex h-full w-full items-center gap-4 rounded-lg border-2 border-dashed border-muted-foreground/40 bg-transparent p-4 text-left transition-colors hover:border-primary',
        fokus,
      )}
    >
      <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-md border-2 border-dashed border-hjortron-strong/40 bg-hjortron-soft text-hjortron-strong">
        <Plus className="size-5" />
      </span>
      <span className="min-w-0">
        <span className="block font-semibold break-words">{saknad.rubrik}</span>
        <span className="block text-sm break-words text-muted-foreground">{saknad.hjalp}</span>
      </span>
    </button>
  )
}

/**
 * Den diskreta raden längst ner på sidan: antal saker, kategorier och hela förrådets vikt, med ≈ när någon vikt är
 * uppskattad och "minst … · 3 vikter saknas" när saker saknar vikt, så att summan inte läses som hela vikten.
 */
function Sammanfattning({ saker, viktG, utanVikt, kategorier }: { saker: Forradssak[]; viktG: number; utanVikt: number; kategorier: number }) {
  const uppskattad = saker.some((s) => viktstatus(s) === 'uppskattad')
  return (
    <span className="text-sm tabular-nums">
      {sakerText(saker.length)} · {kategorier === 1 ? '1 kategori' : `${kategorier} kategorier`} ·{' '}
      <span className="font-medium text-foreground">
        {utanVikt > 0 && 'minst '}
        {uppskattad && <Ungefar />}
        {formateraVikt(viktG)}
      </span>
      {utanVikt > 0 && ` · ${vikterSaknas(utanVikt)}`}
    </span>
  )
}

/**
 * Raden under verktygen: Lägg till utrustning, som öppnar panelen med katalogsöket och de andra sätten, och Lägg till
 * i packlista. Utan markerade prylar visar packlistknappen uppmaningen att markera först. Etiketterna får bryta rad
 * på smala skärmar, så att båda knapparna ryms på samma rad och är lika höga.
 */
function Atgardsknappar({ visaPacklista, uppmaning, onLaggTill, onPacklista }: { visaPacklista: boolean; uppmaning: boolean; onLaggTill: () => void; onPacklista: () => void }) {
  const knapp = 'h-auto min-h-11 px-3 py-1.5 leading-tight whitespace-normal'
  return (
    <div className="space-y-1">
      <div className={cn('grid gap-2', visaPacklista && 'grid-cols-2 sm:flex sm:flex-wrap')}>
        <Button aria-haspopup="dialog" onClick={onLaggTill} className={knapp}>
          <Plus className="size-4 shrink-0 text-hjortron-ikon" aria-hidden />
          Lägg till utrustning
        </Button>
        {visaPacklista && (
          <Button variant="outline" onClick={onPacklista} className={knapp}>
            <ListPlus className="size-4 shrink-0" aria-hidden />
            Lägg till i packlista
          </Button>
        )}
      </div>
      <p role="status" className={cn('text-sm font-medium text-accent-strong', !uppmaning && 'sr-only')}>
        {uppmaning && 'Markera de prylar du vill lägga till först.'}
      </p>
    </div>
  )
}

interface Radhjalp {
  /** Ens egna kök, för raden "Används i Sommarköket". */
  kokLista: Kok[]
  oppenSak: string | null
  /** Öppnar saken i detaljvyn. */
  onVisa: (sakId: string) => void
  onKlar: () => void
  onAvbryt: () => void
  /** De markerade sakerna och att markera eller avmarkera några. */
  valda: ReadonlySet<string>
  onVaxla: (ids: string[]) => void
  /** Tar bort en sak från formuläret, med Ångra. */
  onTaBort: (sakId: string) => void
}

/**
 * Verktygsraden: ett ljust sökfält som filtrerar förrådets lista direkt, och bredvid det Filter (kategori och
 * underkategori i en panel), sortering och Viktöversikt. I mobil är de tre bara ikoner, så att allt ryms på en rad.
 * De aktiva filtren står under raden, och när ett filter är på hur mycket som visas.
 */
function Verktygsrad({ val, onVal, onSok, saker, visas, onOversikt }: { val: Listval; onVal: (val: Listval) => void; onSok: (sok: string) => void; saker: Forradssak[]; visas: number; onOversikt: () => void }) {
  const id = useId()
  const [filterOppet, setFilterOppet] = useState(false)
  // Söktexten hålls i fältet medan man skriver, eftersom adressen uppdateras efter fältet. Ändras sökningen
  // utifrån (till exempel Visa hela förrådet) medan fältet inte har fokus följer fältet med.
  const [text, setText] = useState(val.sok)
  const sokdel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!sokdel.current?.contains(document.activeElement)) setText(val.sok)
  }, [val.sok])
  const rensa = () => onVal({ ...valjKategori(val, '', ''), granska: false })
  const underetikett = underkategorivalIForradet(saker, val.kategori, val.underkategori).find((u) => u.nyckel === val.underkategori)?.etikett
  const aktiva: AktivtFilter[] = val.kategori
    ? [
        { nyckel: 'kategori', text: kategoriFor(val.kategori).etikett, onTaBort: rensa },
        ...(val.underkategori ? [{ nyckel: 'underkategori', text: underetikett ?? val.underkategori, onTaBort: () => onVal(valjKategori(val, val.kategori, '')) }] : []),
      ]
    : []
  if (val.granska) aktiva.push({ nyckel: 'granska', text: 'Saknad eller uppskattad vikt', onTaBort: () => onVal({ ...val, granska: false }) })
  const granskbara = saker.filter(behoverGranskas).length
  const sortering = SORTERINGAR.find((s) => s.varde === val.sortering)?.etikett
  return (
    <section aria-label="Sök, filtrera och sortera" className="space-y-2">
      <div className="flex items-center gap-1.5 sm:gap-2">
        <div ref={sokdel} className="min-w-0 flex-1">
          <SokFalt
            etikett="Sök i förrådet"
            doldEtikett
            varde={text}
            onAndra={(t) => {
              setText(t)
              onSok(t)
            }}
            placeholder="Sök i förrådet"
          />
        </div>
        <Filterknapp antal={aktiva.length} onOppna={() => setFilterOppet(true)} kompakt className="max-sm:size-11 max-sm:px-0" />
        {/* I mobil en ikon som öppnar telefonens egen väljare. Den valda sorteringen läses upp och står i title. */}
        <div className="relative shrink-0" title={sortering ? `Sortering: ${sortering}` : undefined}>
          <label htmlFor={`${id}-sortera`} className="sr-only">
            Sortera
          </label>
          <ArrowDownUp className="pointer-events-none absolute top-1/2 left-1/2 size-4 -translate-1/2 sm:hidden" aria-hidden />
          <Select
            id={`${id}-sortera`}
            className="max-sm:w-11 max-sm:appearance-none max-sm:px-0 max-sm:text-transparent sm:w-auto"
            value={val.sortering}
            onChange={(e) => onVal({ ...val, sortering: e.target.value as Listval['sortering'] })}
          >
            {SORTERINGAR.map((s) => (
              <option key={s.varde} value={s.varde} className="text-foreground">
                {s.etikett}
              </option>
            ))}
          </Select>
        </div>
        <Button variant="outline" aria-haspopup="dialog" onClick={onOversikt} className="shrink-0 gap-2 px-3 max-sm:size-11 max-sm:px-0">
          <ChartColumn className="size-4" aria-hidden />
          <span className="max-sm:sr-only">Viktöversikt</span>
        </Button>
      </div>
      <AktivaFilter filter={aktiva} onRensaAllt={rensa} />
      {harFilter(val) && (
        <div className="flex min-h-11 flex-wrap items-center gap-x-4">
          <p role="status" className="text-sm text-muted-foreground">
            Visar {visas} av {saker.length} saker.
          </p>
          <button type="button" onClick={() => onVal(utanFilter(val))} className={cn('min-h-11 text-sm font-medium text-primary underline underline-offset-4 transition-colors hover:text-primary-hover', fokus)}>
            Visa hela förrådet
          </button>
        </div>
      )}
      {filterOppet && (
        <Filterpanel visa="Visa sakerna" onStang={() => setFilterOppet(false)} harFilter={aktiva.length > 0} onRensaAllt={rensa}>
          <Kategorifilter
            kategorier={kategorivalIForradet(saker, val.kategori)}
            underkategorier={underkategorivalIForradet(saker, val.kategori, val.underkategori)}
            kategori={val.kategori}
            underkategori={val.underkategori}
            onAndra={(kategori, underkategori) => onVal(valjKategori(val, kategori, underkategori))}
          />
          {/* Granska vikter: bara saker vars vikt saknas eller är uppskattad. Visas bara när det finns sådana saker. */}
          {(granskbara > 0 || !!val.granska) && (
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <Kryssruta checked={!!val.granska} onChange={(e) => onVal({ ...val, granska: e.target.checked })} />
              <span>
                <span className="block font-medium">Granska vikter</span>
                <span className="block text-sm text-muted-foreground">Bara saker vars vikt saknas eller är uppskattad ({granskbara})</span>
              </span>
            </label>
          )}
        </Filterpanel>
      )}
    </section>
  )
}

/**
 * En kategori i listan: ett kort med en rubrik som fäller ihop och ut gruppen (ikonen, namnet och antalet), och
 * sakerna under. Gruppen är utfälld från början. Sakerna delas upp med små rubriker (kläderna efter plaggtyp, annat efter underkategori) när grupperna är fler än en.
 */
function Kategoridel({ del, sortering, ...radhjalp }: { del: Listdel; sortering: Listval['sortering'] } & Radhjalp) {
  const id = useId()
  const [oppen, setOppen] = useState(true)
  const { kategori, grupp } = del
  if (!grupp) return null
  const lista = sortera(grupp.saker, sortering)
  const grupper = grupperaKategori(kategori.nyckel, lista)
  return (
    <section aria-labelledby={`${id}-rubrik`} className="overflow-hidden rounded-lg border border-border bg-card">
      <h2 id={`${id}-rubrik`} className="font-sans text-base">
        <button
          type="button"
          aria-expanded={oppen}
          aria-controls={`${id}-saker`}
          onClick={() => setOppen((o) => !o)}
          className="flex min-h-14 w-full items-center gap-3 bg-muted/50 px-4 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        >
          <Kategoriikon kategori={kategori.nyckel as KategoriNyckel} storlek={24} />
          <span className="min-w-0 flex-1 font-semibold">
            {kategori.etikett} <span className="font-normal text-muted-foreground tabular-nums">({lista.length})</span>
          </span>
          <ChevronDown className={cn('size-5 shrink-0 text-muted-foreground transition-transform', oppen && 'rotate-180')} aria-hidden />
        </button>
      </h2>
      <div id={`${id}-saker`} hidden={!oppen} className="border-t border-border">
        {/* Sakerna grupperas (kläderna efter plaggtyp, annat efter underkategori) med en liten rubrik per grupp. Blir det bara en grupp räcker kortets rubrik. */}
        {grupper.length > 1 ? (
          grupper.map((g) => (
            <div key={g.nyckel} className="border-t border-border first:border-t-0">
              <h3 id={`${id}-${g.nyckel}`} className="px-4 pt-3 pb-1 font-sans text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {g.etikett}
              </h3>
              <Sakrader saker={g.saker} etikett={`${id}-${g.nyckel}`} gruppRubrik={g.etikett} {...radhjalp} />
            </div>
          ))
        ) : (
          <Sakrader saker={lista} gruppRubrik={grupper[0]?.etikett ?? null} {...radhjalp} />
        )}
      </div>
    </section>
  )
}

/** Sakerna i en kategori eller en plaggtyp, som rader med kryssruta, eller formuläret för den sak som ändras. */
function Sakrader({ saker, etikett, gruppRubrik, ...radhjalp }: { saker: Forradssak[]; etikett?: string; gruppRubrik: string | null } & Radhjalp) {
  return (
    <ul aria-labelledby={etikett} className="divide-y divide-border">
      {saker.map((sak) => (
        <li key={sak.id} className={cn(radhjalp.oppenSak === sak.id && 'p-2')}>
          {radhjalp.oppenSak === sak.id ? (
            <SakFormular sak={sak} onKlar={radhjalp.onKlar} onAvbryt={radhjalp.onAvbryt} onTaBort={() => radhjalp.onTaBort(sak.id)} />
          ) : (
            <Sakrad
              sak={sak}
              kokLista={radhjalp.kokLista}
              gruppRubrik={gruppRubrik}
              vald={radhjalp.valda.has(sak.id)}
              onVaxla={() => radhjalp.onVaxla([sak.id])}
              onVisa={() => radhjalp.onVisa(sak.id)}
            />
          )}
        </li>
      ))}
    </ul>
  )
}

/** En liten rostfärgad prick som säger att något saknas och går att fylla i. Bara en markering, texten bredvid bär betydelsen. */
/** Vikten till höger i raden, med ≈ när den är uppskattad. */
function Radvikt({ sak, egen }: { sak: Forradssak; egen: boolean }) {
  return (
    <span className="shrink-0 text-right">
      {sak.vikt_g === null ? (
        <span className="text-sm text-muted-foreground italic">
          <Prick />
          Ingen vikt
        </span>
      ) : (
        <>
          <span className="block font-bold tabular-nums">
            {viktstatus(sak) === 'uppskattad' && <Ungefar />}
            {formateraVikt(sak.antal * sak.vikt_g)}
          </span>
          {egen ? (
            <span className="block text-xs text-muted-foreground">Egen vikt</span>
          ) : (
            viktstatus(sak) === 'uppskattad' && <span className="block text-xs text-muted-foreground">Uppskattad</span>
          )}
        </>
      )}
    </span>
  )
}

function Prick() {
  return <span aria-hidden className="mr-1.5 inline-block size-2 rounded-full bg-accent align-middle" />
}

const lankKlass = cn(textlankStil, 'text-sm')

/** Saken som den jämförs: som produkten den kommer från. Egna saker som inte kommer från katalogen jämförs inte. */
function jamforsak(sak: Forradssak): Jamforsak | null {
  const p = sak.produkter
  if (!p) return null
  return produktTillSak({ id: p.id, marke: p.marke, modell: p.modell, version: p.version ?? null, kategori: kategoriForUnder(p.underkategori)?.nyckel ?? sak.kategori, underkategori: p.underkategori })
}

/** Hur saken hör till ens kök: ett kök med delar, en del i ett kök, eller inget. */

/**
 * En sak i listan: kryssrutan till vänster, och en knapp med namnet, raden under och vikten till höger. Knappen öppnar
 * saken i detaljvyn. Anteckningen står under namnet.
 */
function Sakrad({
  sak,
  kokLista,
  gruppRubrik,
  vald,
  onVaxla,
  onVisa,
}: {
  sak: Forradssak
  kokLista: Kok[]
  /** Rubriken för gruppen saken står i, så att raden under namnet inte upprepar den. */
  gruppRubrik: string | null
  vald: boolean
  onVaxla: () => void
  onVisa: () => void
}) {
  const id = useId()
  const { egen } = viktjamforelse(sak)
  return (
    <div className={cn('flex items-stretch', vald && 'bg-primary-soft')}>
      <label className="flex min-h-14 w-14 shrink-0 cursor-pointer items-center justify-center">
        <Kryssruta checked={vald} onChange={onVaxla} aria-labelledby={`${id}-namn`} />
      </label>
      <span aria-hidden className="my-3 w-px shrink-0 bg-border" />
      <button
        type="button"
        aria-haspopup="dialog"
        {...{ [DETALJ_ATTRIBUT]: sak.id }}
        onClick={onVisa}
        className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2.5 pr-3 pl-4 text-left transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <span className="min-w-0 flex-1">
          <span id={`${id}-namn`} className="block font-semibold break-words hyphens-manual">
            {/* Hårda bindestreck (U+2011), så att "2-Person" inte delas på två rader. */}
            {listnamn(sak).replaceAll('-', '\u2011')}
            {sak.antal > 1 && <span className="font-normal text-muted-foreground"> × {sak.antal}</span>}
          </span>
          <span className="block text-sm break-words text-muted-foreground">{raddelar(sak, anvandsIText(sak.id, kokLista), gruppRubrik).join(' · ')}</span>
          {sak.notering && (
            <span className="mt-1 flex gap-1.5 text-sm break-words text-muted-foreground italic">
              <NotebookPen className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span className="min-w-0">{sak.notering}</span>
            </span>
          )}
        </span>
        <Radvikt sak={sak} egen={egen} />
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </button>
    </div>
  )
}

/**
 * Detaljvyn för en sak i förrådet: kategorin, storleken och Granskad som brickor, namnet, vikt och antal som nyckeltal,
 * katalogens uppgifter, din anteckning, köket och Finns hos. I foten står bara Ändra, som öppnar formuläret i listan som
 * förut, och Jämför. Ta bort finns längst ner i formuläret.
 */
function Sakvy({
  sak,
  kokLista,
  onVisaKok,
  turer,
  onAndra,
  onAndrad,
  onViktAndrad,
  onByt,
  onStang,
}: {
  sak: Forradssak
  /** Turerna som ens saker ligger i. */
  turer: readonly SakITur[]
  kokLista: Kok[]
  onVisaKok: (kokId: string) => void
  onAndra: () => void
  onAndrad: () => void
  onViktAndrad: () => void
  onByt: (id: string) => void
  onStang: () => void
}) {
  const produkt = sak.produkter
  const bild = utrustningsbild(sak.underkategori)
  const nyckeltal = [
    { etikett: 'Vikt', varde: sak.vikt_g === null ? 'Ingen vikt' : formateraVikt(sak.antal * sak.vikt_g) },
    { etikett: 'Antal', varde: String(sak.antal) },
    ...(sak.antal > 1 && sak.vikt_g !== null ? [{ etikett: 'Per styck', varde: formateraVikt(sak.vikt_g) }] : []),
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
          <Button className="flex-1 sm:flex-none" onClick={onAndra}>
            <Pencil className="size-4" aria-hidden />
            Ändra
          </Button>
          {jamforsak(sak) && <JamforKnapp sak={jamforsak(sak)!} />}
        </div>
      }
    >
      <Sakinnehall key={sak.id} sak={sak} turer={turer} kokLista={kokLista} onAndrad={onAndrad} onViktAndrad={onViktAndrad} onVisaKok={onVisaKok} />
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
  onVisaKok,
}: {
  sak: Forradssak
  turer: readonly SakITur[]
  kokLista: Kok[]
  onAndrad: () => void
  onViktAndrad: () => void
  onVisaKok: (kokId: string) => void
}) {
  const id = useId()
  const minaTurer = liggerI(sak.id, turer)
  const [visaAlla, setVisaAlla] = useState(false)
  const [aterstaller, setAterstaller] = useState(false)
  const [fel, setFel] = useState('')
  const { grund, viktiga, ovriga } = sakdetaljer(sak)
  const { egen, katalogG } = viktjamforelse(sak)
  const produkt = sak.produkter
  const rapportera = produkt ? felrapportLank(produkt) : null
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
      {status !== 'kand' && <VagSjalv sak={sak} saknas={status === 'saknas'} onSparad={onViktAndrad} />}
      <section aria-labelledby={`${id}-katalog`} className="min-w-0 space-y-2">
        <h3 id={`${id}-katalog`} className="text-lg">
          Från katalogen
        </h3>
        {produkt ? (
          <>
            {!granskning(produkt).marke && <p className="text-sm text-muted-foreground">{granskning(produkt).forklaring}</p>}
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
          </>
        ) : (
          <p className="text-sm text-muted-foreground">En egen sak, inte från katalogen.</p>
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

/**
 * Väg själv: ett litet fält i detaljvyn för en sak med uppskattad eller saknad vikt. Vikten per styck sparas direkt,
 * och då försvinner ≈ och saken räknas som känd.
 */
function VagSjalv({ sak, saknas, onSparad }: { sak: Forradssak; saknas: boolean; onSparad: () => void }) {
  const id = useId()
  const [text, setText] = useState('')
  const [fel, setFel] = useState('')
  const [sparar, setSparar] = useState(false)
  const tolkning = visaTolkning(text)

  async function spara(e: FormEvent) {
    e.preventDefault()
    const svar = tolkaVikt(text)
    if (!svar.ok) return setFel(svar.fel)
    if (svar.g === null || svar.g === 0) return setFel('Skriv vad saken väger, till exempel 540 eller 0,54 kg.')
    if (!supabase) return
    setSparar(true)
    setFel('')
    const { error } = await supabase.from('forradssaker').update({ vikt_g: svar.g }).eq('id', sak.id)
    setSparar(false)
    if (error) return setFel('Det gick inte att spara vikten. Kontrollera uppkopplingen och försök igen.')
    onSparad()
  }

  return (
    <form onSubmit={spara} noValidate className="space-y-2 rounded-md bg-hjortron-soft px-4 py-3">
      <p className="flex items-start gap-2 text-sm text-hjortron-strong">
        <Scale className="mt-0.5 size-4 shrink-0" aria-hidden />
        {saknas ? 'Saken saknar vikt. Väg den, så räknas den med i summan.' : 'Vikten är uppskattad. Väg din egen, så blir summan exakt.'}
      </p>
      <label htmlFor={`${id}-vikt`} className="block text-sm font-medium">
        Din vikt per styck
      </label>
      <div className="flex flex-wrap items-start gap-2">
        <div className="min-w-0 flex-1 basis-40">
          <Input
            id={`${id}-vikt`}
            inputMode="decimal"
            autoComplete="off"
            value={text}
            placeholder={sak.vikt_g === null ? 'Till exempel 540' : `Till exempel ${sak.vikt_g}`}
            onChange={(e) => {
              setText(e.target.value)
              setFel('')
            }}
            aria-invalid={fel ? true : undefined}
            aria-describedby={fel ? `${id}-fel` : tolkning ? `${id}-tolkning` : undefined}
          />
          {tolkning && !fel && (
            <p id={`${id}-tolkning`} className="mt-1 text-sm text-muted-foreground">
              {tolkning}
            </p>
          )}
        </div>
        <Button type="submit" disabled={sparar || !text.trim()}>
          {sparar ? 'Sparar …' : 'Spara vikten'}
        </Button>
      </div>
      {fel && (
        <p id={`${id}-fel`} role="alert" className="text-sm text-destructive">
          {fel}
        </p>
      )}
    </form>
  )
}
