import { Check, ChevronDown, ChevronLeft, Plus } from 'lucide-react'
import { Kategoriikon } from '@/moduler/utrustning/komponenter/Kategoriikon'
import { Sidflikar } from '@/components/app/Sidflikar'
import { Katalogbild } from '@/components/app/Katalogbild'
import { useEffect, useId, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { IngaTraffar } from '@/moduler/utrustning/komponenter/IngaTraffar'
import { Granskad } from '@/moduler/utrustning/komponenter/Granskad'
import { KOLUMNER, PassarMed, type Kokval } from '@/moduler/utrustning/komponenter/PassarMed'
import { SakPanel } from '@/moduler/utrustning/komponenter/SakPanel'
import { Bricka } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { JamforKnapp, Jamforlist, produktTillSak } from '@/moduler/jamfor'
import { DETALJ_ATTRIBUT, DetaljVy, FinnsHos } from '@/components/ui/detaljvy'
import { KommerSnartEtikett } from '@/components/ui/kommerSnart'
import { Sokruta } from '@/components/ui/sokruta'
import { Select } from '@/components/ui/select'
import { Specrutor } from '@/components/ui/specrutor'
import { Valchips } from '@/components/ui/valchips'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { useApp } from '@/hooks/useApp'
import { useSidtitel } from '@/hooks/useSidtitel'
import { finnsHos } from '@/lib/detaljvy'
import { arKategori, arUnderkategori, katalogvikt, KATEGORIER, kategoriFor, MAX_NAMN, produktdetaljer, underkategoriFor, underkategorierFor, type Forval, type KategoriNyckel } from '@/moduler/utrustning/logik/forrad'
import { forradsadress } from '@/moduler/utrustning/logik/forradslista'
import { versionOchViktstorlek } from '@/moduler/utrustning/logik/produktegenskaper'
import { gArAttSoka, sokfilter } from '@/moduler/utrustning/logik/katalogsokning'
import { katalogvalFranAdress, katalogvalTillAdress } from '@/moduler/utrustning/logik/katalogval'
import {
  forvaldVariant,
  forvalFranProdukt,
  grupperaModeller,
  variantnamn,
  varianterEfterModellval,
  varianterText,
  iForradetText,
  markenMedAntal,
  ingaTraffarText,
  modellMedProdukt,
  produktnamn,
  sorteraModeller,
  sorteraTraffar,
  visasText,
  type Modell,
  type Sortering,
} from '@/moduler/utrustning/logik/produktsok'
import { supabase } from '@/lib/supabase'
import type { Katalogprodukt } from '@/lib/typer'
import { cn } from '@/lib/utils'
import { kategoribildKlass, utrustningsbild } from '@/lib/kategoribilder'

// Kort som visas åt gången. "Visa fler" visar lika många till.
const SIDA = 100
// Supabase lämnar högst 1 000 rader per fråga, så träffarna hämtas i omgångar. Katalogen är liten (runt 1 300
// produkter), så alla träffar hämtas: de rangordnas och grupperas till modeller här, och det går inte att göra
// sida för sida i databasen. Se docs/att-ta-senare.md.
const OMGANG = 1000
const MAX_OMGANGAR = 10
const FORDROJNING_MS = 250
// Allt som visas i detaljpanelen hämtas i samma fråga, så att det inte blir en fråga per kort.
type Lage = { nyckel: string; modeller: Modell<Katalogprodukt>[] } | { nyckel: string; fel: true } | null

/** Produkt-id mot produktens version (storlek), för de produkter man har i förrådet. */
type IForradetKarta = ReadonlyMap<string, string | null>

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/**
 * Hämtar vilka produkter ur katalogen man har i förrådet, med storlek. RLS gör att bara ens egna saker kommer
 * tillbaka. Hela förrådet hämtas, eftersom det är litet, i stället för att skicka alla träffarnas id i adressen.
 */
async function hamtaIForradet(): Promise<IForradetKarta> {
  if (!supabase) return new Map()
  const { data } = await supabase.from('forradssaker').select('produkt_id, produkter(version)').not('produkt_id', 'is', null)
  const rader = (data as unknown as { produkt_id: string; produkter: { version: string | null } | null }[] | null) ?? []
  return new Map(rader.map((s) => [s.produkt_id, s.produkter?.version ?? null]))
}

/**
 * Utrustningskatalogen: sök och filtrera bland produkterna i katalogen och se vikten. Ett tryck på ett kort öppnar
 * en detaljpanel med specifikationerna, och produkten går att lägga i förrådet därifrån. Den öppna produkten står i
 * adressen (?produkt=<id>), så att bakåtknappen stänger panelen och en länk kan öppna den direkt.
 * Jämförelse sida vid sida kommer senare.
 */
export function Utrustningskatalog() {
  useSidtitel('Utrustningskatalog')
  const { modellval } = useApp()
  const id = useId()
  // Kategorin och sorten står i adressen, så att valet finns kvar när sidan laddas om eller länken delas.
  const [parametrar, setParametrar] = useSearchParams()
  const { kategori, underkategori } = katalogvalFranAdress(parametrar)
  // Det man redan har sökt på, när man kommer från Hem (?sok=).
  const [text, setText] = useState(() => parametrar.get('sok') ?? '')
  const [marke, setMarke] = useState('')
  const [sortering, setSortering] = useState<Sortering>('traff')
  const [antal, setAntal] = useState<number | null>(null)
  const [lage, setLage] = useState<Lage>(null)
  // Hur många kort som visas, för sökningen i nyckel. En ny sökning börjar om från en sida.
  const [visas, setVisas] = useState<{ nyckel: string; antal: number }>({ nyckel: '', antal: SIDA })
  // Räknas upp av Försök igen, så att sökningen görs igen.
  const [forsok, setForsok] = useState(0)
  // Produkterna i träfflistan som finns i ens förråd, med produktens version (storlek). Hämtas med en fråga per träfflista.
  const [iForradet, setIForradet] = useState<IForradetKarta>(new Map())
  // Produkten som läggs i förrådet just nu, i formuläret.
  const [laggTill, setLaggTill] = useState<Katalogprodukt | null>(null)
  // En egen produkt som skapas från en sökning utan träffar, med det man skrev som namn.
  const [egen, setEgen] = useState<Forval | null>(null)
  // Söktexten som en egen produkt sparades från, så att bekräftelsen försvinner vid nästa sökning.
  const [egenSparad, setEgenSparad] = useState<string | null>(null)
  // Kokkärlen man har lagt till i "Ditt kök" för en brännare. Ligger kvar när man öppnar ett kokkärl och går tillbaka.
  const [kok, setKok] = useState<Kokval | null>(null)
  // En produkt som öppnas från en länk och inte finns i träfflistan hämtas för sig, med sin modells alla storlekar.
  const [direkt, setDirekt] = useState<{ for: string; modeller: Modell<Katalogprodukt>[]; iForradet: IForradetKarta } | null>(null)

  const detalj = useDetaljParam('produkt')
  const navigate = useNavigate()
  const produktId = detalj.id

  function valjKategori(k: string, u: string) {
    const ny = arKategori(k) ? k : ''
    setParametrar((p) => katalogvalTillAdress({ kategori: ny, underkategori: u }, p), { replace: true })
    // Märket hör till kategorin och sorten, så det nollställs.
    setMarke('')
  }

  const harText = gArAttSoka(text)
  const sokbar = harText || kategori !== ''
  const nyckel = `${kategori}|${underkategori}|${text}`

  useEffect(() => {
    supabase
      ?.from('produkter')
      .select('id', { count: 'exact', head: true })
      .then(({ count }) => setAntal(count ?? null))
  }, [])

  useEffect(() => {
    if (!supabase || !sokbar) return
    const klient = supabase
    let avbruten = false
    const timer = window.setTimeout(async () => {
      // Alla träffar, i omgångar. Ordningen på id gör att ingen rad hamnar i två omgångar eller faller bort.
      const alla: Katalogprodukt[] = []
      let fel = false
      for (let i = 0; i < MAX_OMGANGAR; i++) {
        let fraga = klient.from('produkter').select(KOLUMNER)
        if (kategori) fraga = fraga.eq('kategori', kategori)
        if (underkategori) fraga = fraga.eq('underkategori', underkategori)
        if (harText) for (const filter of sokfilter(text)) fraga = fraga.or(filter)
        const { data, error } = await fraga.order('id').range(i * OMGANG, (i + 1) * OMGANG - 1)
        if (avbruten) return
        if (error) {
          fel = true
          break
        }
        alla.push(...((data as Katalogprodukt[] | null) ?? []))
        if ((data?.length ?? 0) < OMGANG) break
      }
      const produkter = alla
      const egna = fel ? new Map<string, string | null>() : await hamtaIForradet()
      if (avbruten) return
      setIForradet(egna)
      setLage(fel ? { nyckel, fel: true } : { nyckel, modeller: grupperaModeller(sorteraTraffar(produkter, harText ? text : '')) })
    }, FORDROJNING_MS)
    return () => {
      avbruten = true
      window.clearTimeout(timer)
    }
  }, [text, kategori, underkategori, harText, sokbar, nyckel, forsok])

  const aktuellt = sokbar && lage?.nyckel === nyckel ? lage : null
  // Förra träfflistan ligger kvar, dämpad, tills nästa kommer. Då hoppar inte sidan medan man skriver.
  const allaModeller = sokbar && lage && 'modeller' in lage ? lage.modeller : null
  // Märkena i träffarna, för märkesvalet. Visas när en kategori är vald, som i Lägg till i förrådet.
  const markeslista = kategori && allaModeller ? markenMedAntal(allaModeller) : []
  const valtMarke = markeslista.some((m) => m.marke === marke) ? marke : ''
  const avMarket = allaModeller && valtMarke ? allaModeller.filter((m) => m.marke === valtMarke) : allaModeller
  const modeller = useMemo(() => avMarket && sorteraModeller(avMarket, sortering), [avMarket, sortering])
  const gammal = !aktuellt
  const visningsnyckel = `${nyckel}|${valtMarke}|${sortering}`
  const antalVisas = visas.nyckel === visningsnyckel ? visas.antal : SIDA
  const synliga = modeller?.slice(0, antalVisas) ?? null

  // Den öppna produkten: ur träfflistan, annars den som hämtades för sig.
  const iListan = produktId && modeller ? modellMedProdukt(modeller, produktId) : null
  const fraanLank = produktId && !iListan && direkt?.for === produktId ? modellMedProdukt(direkt.modeller, produktId) : null
  // Medan en produkt som inte finns i träfflistan hämtas visas den förra, så att panelen inte försvinner och kommer tillbaka.
  const behoverHamtasNu = !!produktId && !iListan && direkt?.for !== produktId
  const hittad = iListan ?? fraanLank
  const [senast, setSenast] = useState<typeof hittad>(null)
  if (hittad && hittad.produkt.id !== senast?.produkt.id) setSenast(hittad)
  const oppen = hittad ?? (behoverHamtasNu ? senast : null)
  const oppenIForradet = iListan ? iForradet : (direkt?.iForradet ?? iForradet)

  // En länk till en produkt som inte finns i träfflistan: hämta produkten och sedan modellens alla storlekar.
  const behoverHamtas = behoverHamtasNu
  useEffect(() => {
    if (!supabase || !produktId || !behoverHamtas) return
    const klient = supabase
    let avbruten = false
    ;(async () => {
      const { data: en } = await klient.from('produkter').select(KOLUMNER).eq('id', produktId).maybeSingle()
      const p = en as Katalogprodukt | null
      const { data: alla } = p ? await klient.from('produkter').select(KOLUMNER).eq('marke', p.marke).eq('modell', p.modell) : { data: null }
      const produkter = (alla as Katalogprodukt[] | null) ?? []
      const egna = await hamtaIForradet()
      if (!avbruten) setDirekt({ for: produktId, modeller: grupperaModeller(produkter), iForradet: egna })
    })()
    return () => {
      avbruten = true
    }
  }, [produktId, behoverHamtas])

  /** Markerar produkter som finns i förrådet efter att de har lagts dit, utan att hämta om träfflistan. */
  function markeraIForradet(produkter: Katalogprodukt[]) {
    const nytt = (s: IForradetKarta) => new Map([...s, ...produkter.map((p) => [p.id, p.version] as const)])
    setIForradet(nytt)
    setDirekt((d) => (d ? { ...d, iForradet: nytt(d.iForradet) } : d))
  }

  /** Bläddrar på dator till modellen på ett annat kort, med dess första storlek. */
  function bytTillModell(nyckel: string) {
    const m = modeller?.find((x) => x.nyckel === nyckel)
    if (m) detalj.byt(forvaldVariant(m, modellval).id)
  }

  return (
    <div className="space-y-6">
      <Sidflikar sida="forrad" />
      <Sokruta
        rubrik="Vad letar du efter?"
        rad={antal ? `Sök bland ${antal.toLocaleString('sv-SE')} produkter och se vad de väger.` : null}
        sok={text}
        onSok={setText}
        etikett="Sök på märke, modell eller version"
        placeholder="Till exempel Hilleberg Akto"
      />
      {/*
        Filtret ligger direkt på sidan, så att träffarna ändras medan man väljer: kategorierna som en rad knappar,
        sorterna i kategorin under, och märket bredvid antalet träffar.
      */}
      <section aria-label="Filter" className="space-y-3">
        <Valchips
          etikett="Kategori"
          alla="Alla"
          // Katalogen har inga hundsaker än.
          val={KATEGORIER.filter((k) => k.nyckel !== 'hund').map((k) => ({ nyckel: k.nyckel, namn: k.etikett, ikon: <Kategoriikon kategori={k.nyckel} storlek={18} className="size-4" /> }))}
          vald={kategori}
          onValj={(k) => valjKategori(k, '')}
        />
        {kategori && underkategorierFor(kategori).length > 1 && (
          <Valchips
            etikett={`Sort i ${kategoriFor(kategori).etikett.toLowerCase()}`}
            alla={`Alla ${kategoriFor(kategori).etikett.toLowerCase()}`}
            val={underkategorierFor(kategori).map((u) => ({ nyckel: u.nyckel, namn: u.etikett }))}
            vald={underkategori}
            onValj={(u) => valjKategori(kategori, u)}
            liten
          />
        )}
      </section>

      {!sokbar && <p className="text-sm text-muted-foreground">Skriv minst två tecken eller välj en kategori.</p>}
      {sokbar && !aktuellt && !modeller && (
        <Laddar text="Hämtar produkter" className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <Skelett className="h-28 rounded-lg" />
          <Skelett className="h-28 rounded-lg" />
        </Laddar>
      )}
      {aktuellt && 'fel' in aktuellt && <Laddfel vad="produkterna" onForsokIgen={() => setForsok((n) => n + 1)} />}
      {!gammal &&
        modeller?.length === 0 &&
        (harText ? (
          <IngaTraffar
            sok={text}
            kategoriVald={kategori !== ''}
            onForslag={(f) => {
              setText(f.text)
              if (f.allaKategorier && kategori) valjKategori('', '')
            }}
            onEgen={() => setEgen({ namn: text.trim().slice(0, MAX_NAMN), kategori: kategori || undefined, underkategori: arUnderkategori(kategori, underkategori) ? underkategori : undefined })}
          />
        ) : (
          <TomtLage kompakt text={ingaTraffarText({ kategori, underkategori })} />
        ))}
      <div role="status">
        {egenSparad !== null && egenSparad === text && (
          <p className="flex flex-wrap items-center gap-x-3 rounded-md bg-primary-soft px-3 text-sm font-medium text-primary">
            <span className="flex items-center gap-2 py-2">
              <Check className="size-4 shrink-0" aria-hidden />
              Din egna produkt ligger nu i ditt förråd.
            </span>
            <Link to="/forrad" className={cn('inline-flex min-h-11 items-center underline underline-offset-4 transition-colors hover:text-foreground', fokus)}>
              Visa i Mitt förråd
            </Link>
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div aria-live="polite" className="text-sm">
          {!gammal && modeller && modeller.length > 0 && <p className="font-medium">{visasText(Math.min(antalVisas, modeller.length), modeller.length)}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {markeslista.length > 1 && (
            <div className="flex items-center gap-2">
              <label htmlFor={`${id}-marke`} className="text-sm text-muted-foreground">
                Märke
              </label>
              <Select id={`${id}-marke`} className="w-auto" value={valtMarke} onChange={(e) => setMarke(e.target.value)}>
                <option value="">Alla märken</option>
                {markeslista.map((m) => (
                  <option key={m.marke} value={m.marke}>
                    {m.marke} ({m.antal})
                  </option>
                ))}
              </Select>
            </div>
          )}
          {modeller && modeller.length > 1 && (
            <div className="flex items-center gap-2">
              <label htmlFor={`${id}-sortera`} className="text-sm text-muted-foreground">
                Sortera
              </label>
              <Select id={`${id}-sortera`} className="w-auto" value={sortering} onChange={(e) => setSortering(e.target.value as Sortering)}>
                <option value="traff">{harText ? 'Bäst träff' : 'Namn'}</option>
                <option value="lattast">Lättast först</option>
              </Select>
            </div>
          )}
        </div>
      </div>

      {synliga && synliga.length > 0 && (
        <ul aria-busy={gammal} className={cn('grid gap-3 transition-opacity md:grid-cols-2 xl:grid-cols-3', gammal && 'opacity-60')}>
          {synliga.map((m) => (
            <Produktkort key={m.nyckel} modell={m} iForradet={iForradet} onOppna={() => detalj.oppna(forvaldVariant(m, modellval).id)} />
          ))}
        </ul>
      )}

      {!gammal && modeller && modeller.length > antalVisas && (
        <Button variant="outline" onClick={() => setVisas({ nyckel: visningsnyckel, antal: antalVisas + SIDA })}>
          Visa fler
        </Button>
      )}

      {oppen && (
        <Produktpanel
          modell={oppen.modell}
          vald={oppen.produkt}
          iForradet={oppenIForradet}
          onValj={detalj.byt}
          onLaggTill={setLaggTill}
          onOppna={(id) => detalj.oppna(id, produktnamn(oppen.modell))}
          onByt={bytTillModell}
          onSparat={markeraIForradet}
          kok={kok}
          onKok={setKok}
          tillbaka={detalj.fran}
          onTillbaka={() => navigate(-1)}
          onStang={detalj.stang}
        />
      )}

      {laggTill && (
        <SakPanel
            rubrik="Lägg i Mitt förråd"
            onStang={() => setLaggTill(null)}
            forval={forvalFranProdukt(laggTill)}
            onKlar={() => {
              markeraIForradet([laggTill])
              setLaggTill(null)
            }}
          />
      )}

      {egen && (
        <SakPanel
          rubrik="Skapa egen produkt"
          onStang={() => setEgen(null)}
          forval={egen}
          onKlar={() => {
            setEgenSparad(text)
            setEgen(null)
          }}
        />
      )}

      <Jamforlist />
    </div>
  )
}

/** Vilka storlekar av modellen man har i förrådet, med texten och produkten som länken till Mitt förråd utgår från. */
function iForradetFor(modell: Modell<Katalogprodukt>, iForradet: IForradetKarta): { produkt: Katalogprodukt; text: string } | null {
  const egna = modell.varianter.filter((v) => iForradet.has(v.id))
  return egna.length ? { produkt: egna[0], text: iForradetText(egna.map((v) => iForradet.get(v.id) ?? null)) } : null
}

/**
 * En modell i katalogen: namn, kategori, vikten och storlekarna om det finns flera. Ett tryck öppnar detaljpanelen.
 * Kortet ändras inte när panelen öppnas, så rutnätet står still.
 */
function Produktkort({ modell, iForradet, onOppna }: { modell: Modell<Katalogprodukt>; iForradet: IForradetKarta; onOppna: () => void }) {
  const { modellval } = useApp()
  const forsta = modell.varianter[0]
  const { etikett } = kategoriFor(forsta.kategori)
  const flera = modell.varianter.length > 1
  const finns = iForradetFor(modell, iForradet)
  const bild = utrustningsbild(forsta.underkategori)
  const vikt = (
    <span className="font-heading text-lg font-semibold tabular-nums">
      {flera && forsta.packvikt_g !== null && <span className="font-sans text-sm font-normal text-muted-foreground">från </span>}
      {katalogvikt(forsta.packvikt_g)}
    </span>
  )
  return (
    <li className="flex h-full flex-col rounded-lg border border-border bg-card">
      <button
        type="button"
        aria-haspopup="dialog"
        {...{ [DETALJ_ATTRIBUT]: modell.nyckel }}
        onClick={onOppna}
        className="flex w-full flex-1 flex-col gap-2 rounded-lg p-4 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        {/*
          Namnet får hela bredden, högst två rader och utan att ord bryts mitt i. Från 24rem står vikten till höger om
          namnet, annars under det, bredvid kategorin.
        */}
        <span className="@container flex w-full items-start gap-3">
          {bild ? (
            <span className="size-14 shrink-0 overflow-hidden rounded-xl bg-muted">
              <img src={`/katalog/${bild}-160.webp`} alt="" loading="lazy" decoding="async" className={cn('size-full object-contain', kategoribildKlass(bild))} />
            </span>
          ) : (
            <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <Kategoriikon kategori={forsta.kategori as KategoriNyckel} />
            </span>
          )}
          <span className="min-w-0 flex-1 space-y-0.5">
            <span className="flex items-start gap-3">
              <span className="line-clamp-2 min-w-0 flex-1 font-semibold [overflow-wrap:normal]">{produktnamn(modell).replaceAll('-', '‑')}</span>
              <span className="hidden shrink-0 @[24rem]:block">{vikt}</span>
            </span>
            <span className="flex items-start justify-between gap-3">
              <span className="min-w-0 text-sm text-muted-foreground">
                {flera
                  ? `${etikett}, ${varianterText(modell, katalogvikt)}`
                  : [etikett, ...versionOchViktstorlek(forsta.version, forsta.underkategori, forsta.egenskaper)].filter(Boolean).join(', ')}
              </span>
              <span className="shrink-0 @[24rem]:hidden">{vikt}</span>
            </span>
          </span>
        </span>
        {flera && (
          <span className="block w-full space-y-0.5 border-t border-border pt-2 text-sm">
            {varianterEfterModellval(modell, modellval).map((v) => (
              <span key={v.id} className="flex justify-between gap-3">
                <span className="min-w-0 break-words text-muted-foreground">{variantnamn(v)}</span>
                <span className="shrink-0 tabular-nums">{katalogvikt(v.packvikt_g)}</span>
              </span>
            ))}
          </span>
        )}
      </button>
      <div className="flex items-end justify-between gap-3 px-4 pt-2 pb-4">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-2">
          <Granskad produkt={forsta} />
          {finns && <IForradet finns={finns} />}
        </div>
        <JamforKnapp liten sak={produktTillSak(forsta)} className="shrink-0" />
      </div>
    </li>
  )
}

/**
 * Detaljvyn för en modell: kategorin, namnet, versionen, vikten och priset som nyckeltal, vad man har i förrådet,
 * storlekarna, specifikationerna som rutor, Passar med, granskningen och Finns hos. Knapparna står fast i foten. Allt
 * gäller den valda storleken. Vyn är densamma när man byter storlek eller bläddrar, och innehållet börjar om när
 * modellen byts.
 */
function Produktpanel({
  modell,
  vald,
  iForradet,
  onValj,
  onLaggTill,
  onOppna,
  onByt,
  onSparat,
  kok,
  onKok,
  tillbaka,
  onTillbaka,
  onStang,
}: {
  modell: Modell<Katalogprodukt>
  vald: Katalogprodukt
  iForradet: IForradetKarta
  onValj: (id: string) => void
  onLaggTill: (p: Katalogprodukt) => void
  onOppna: (id: string) => void
  /** Bläddrar till modellen på ett annat kort i listan. */
  onByt: (nyckel: string) => void
  onSparat: (produkter: Katalogprodukt[]) => void
  kok: Kokval | null
  onKok: (k: Kokval) => void
  /** Namnet på produkten man kom från via "Passar med", för knappen tillbaka dit. */
  tillbaka?: string
  onTillbaka: () => void
  onStang: () => void
}) {
  const { grund, viktiga, ovriga } = produktdetaljer(vald)
  const finns = iForradetFor(modell, iForradet)
  const kategori = kategoriFor(vald.kategori)
  const under = underkategoriFor(vald.kategori, vald.underkategori)
  const undertitel = versionOchViktstorlek(vald.version, vald.underkategori, vald.egenskaper).join(', ')
  const bild = utrustningsbild(vald.underkategori)
  return (
    <DetaljVy
      id={modell.nyckel}
      rubrik={produktnamn(modell)}
      onByt={onByt}
      onStang={onStang}
      bilder={bild ? [<Katalogbild key={bild} namn={bild} />] : []}
      ikon={<Kategoriikon kategori={vald.kategori as KategoriNyckel} storlek={96} className="text-muted-foreground" />}
      fore={
        tillbaka && (
          <button type="button" onClick={onTillbaka} className={cn('-ml-1 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary transition-colors hover:text-primary-hover hover:underline underline-offset-4', fokus)}>
            <ChevronLeft className="size-4 shrink-0" aria-hidden />
            Tillbaka till {tillbaka}
          </button>
        )
      }
      brickor={
        <>
          <Bricka>{kategori.etikett}</Bricka>
          {under && under.etikett !== kategori.etikett && <Bricka>{under.etikett}</Bricka>}
          <Granskad produkt={vald} />
        </>
      }
      undertitel={undertitel || null}
      nyckeltal={grund}
      fot={
        <div className="flex flex-wrap items-center gap-2">
          <Button className="flex-1 sm:flex-none" onClick={() => onLaggTill(vald)}>
            <Plus className="size-4" aria-hidden />
            Lägg i Mitt förråd
          </Button>
          <JamforKnapp vy="produkt" rad={modell.nyckel} sak={produktTillSak(vald)} />
          <Button variant="outline" disabled>
            Lägg på önskelistan
            <KommerSnartEtikett />
          </Button>
        </div>
      }
    >
      {finns && <IForradet finns={finns} />}
      {modell.varianter.length > 1 && (
        <div role="group" aria-label="Storlek" className="flex flex-wrap gap-2">
          {modell.varianter.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={v.id === vald.id}
              onClick={() => onValj(v.id)}
              className={cn(
                'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm transition-colors',
                fokus,
                v.id === vald.id ? 'border-primary bg-primary-soft font-semibold text-primary' : 'border-border bg-card hover:bg-muted',
              )}
            >
              {/* En prick på den valda storleken, utöver den ljusblå markeringen. */}
              {v.id === vald.id && <span aria-hidden className="size-2 shrink-0 rounded-full bg-primary" />}
              {variantnamn(v)}
              <span className="tabular-nums opacity-80">{katalogvikt(v.packvikt_g)}</span>
            </button>
          ))}
        </div>
      )}

      <Specifikationer viktiga={viktiga} ovriga={ovriga} />

      <PassarMed produkt={vald} brannarenFinns={iForradet.has(vald.id)} kok={kok} onKok={onKok} onOppna={onOppna} onSparat={onSparat} />

      <FinnsHos lankar={finnsHos([{ url: vald.kalla, typ: vald.kalla_typ === 'butik' ? 'butik' : 'tillverkare' }])} />
    </DetaljVy>
  )
}

/** Specifikationerna som rutor: de viktiga direkt och resten bakom Visa alla specifikationer. */
function Specifikationer({ viktiga, ovriga }: { viktiga: ReturnType<typeof produktdetaljer>['viktiga']; ovriga: ReturnType<typeof produktdetaljer>['ovriga'] }) {
  const id = useId()
  const [visaAlla, setVisaAlla] = useState(false)
  if (viktiga.length === 0 && ovriga.length === 0) return <p className="text-sm text-muted-foreground">Inga fler uppgifter om den här produkten än.</p>
  return (
    <>
      {viktiga.length > 0 && <Specrutor rader={viktiga} />}
      {ovriga.length > 0 && (
        <div className="space-y-3">
          <button
            type="button"
            aria-expanded={visaAlla}
            aria-controls={`${id}-alla`}
            onClick={() => setVisaAlla((v) => !v)}
            className={cn('inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary transition-colors hover:text-primary-hover hover:underline underline-offset-4', fokus)}
          >
            {visaAlla ? 'Dölj specifikationerna' : 'Visa alla specifikationer'}
            <ChevronDown className={cn('size-4 transition-transform', visaAlla && 'rotate-180')} aria-hidden />
          </button>
          <div id={`${id}-alla`} hidden={!visaAlla}>
            <Specrutor rader={ovriga} />
          </div>
        </div>
      )}
    </>
  )
}

/** Vilka storlekar av modellen man har i förrådet, med en länk dit, filtrerat på produktens kategori och underkategori. */
function IForradet({ finns }: { finns: { produkt: Katalogprodukt; text: string } }) {
  return (
    <p className="flex flex-wrap items-center gap-x-3 text-sm">
      <Bricka ton="gron" className="text-sm">
        <Check className="size-4 shrink-0" aria-hidden />
        {finns.text}
      </Bricka>
      <Link
        to={forradsadress(finns.produkt.kategori, finns.produkt.underkategori)}
        className={cn('inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4 transition-colors hover:text-primary-hover', fokus)}
      >
        Visa i Mitt förråd
      </Link>
    </p>
  )
}
