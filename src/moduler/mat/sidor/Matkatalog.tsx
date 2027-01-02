import { Star } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { kategoribildKlass, PASBILD } from '@/lib/kategoribilder'
import { Ikon } from '@/components/ikoner/Ikon'
import { JamforKnapp, Jamforlist, livsmedelTillSak, paseTillSak, varaTillSak } from '@/moduler/jamfor'
import { Kostfilterval } from '@/moduler/mat/komponenter/Kostfilterval'
import { Matflikar } from '@/moduler/mat/komponenter/Matflikar'
import { Bricka } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { Delval } from '@/components/ui/delval'
import { DETALJ_ATTRIBUT } from '@/components/ui/detaljvy'
import { AktivaFilter, Filterpanel, Sokrad, Sokruta, type AktivtFilter } from '@/components/ui/sokruta'
import { Naringsvy } from '@/moduler/mat/komponenter/Naringsvy'
import { Pasvy } from '@/moduler/mat/komponenter/Pasvy'
import { PasNamn } from '@/moduler/mat/komponenter/PasNamn'
import { TorkaSjalv } from '@/moduler/mat/komponenter/TorkaSjalv'
import { Select } from '@/components/ui/select'
import { useMatkatalog } from '@/moduler/mat/hookar/useMatplan'
import { useFavoritkort, useGruppantal, useKatalogantal, useNaringskatalog } from '@/moduler/mat/hookar/useNaringskatalog'
import { useVarufavoriter } from '@/moduler/mat/hookar/useVarufavoriter'
import { useSkafferi } from '@/moduler/mat/hookar/useSkafferi'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { useSidtitel } from '@/hooks/useSidtitel'
import { kortbild } from '@/moduler/mat/logik/naringsvy'
import { antalNaringsfilter, BRA, filtreraNaring, harNaringsfilter, naringsfilterFranAdress, naringsfilterTillAdress, ORDNINGAR, sorteraNaring, TOMT_NARINGSFILTER, vaxla, type Naringsfilter, type Ordning } from '@/moduler/mat/logik/naringsfilter'
import { formateraVikt } from '@/lib/viktformat'
import { allergenetikett, arMatallergen, kostvalsetikett, type Kostfilter, type Kostinfo } from '@/moduler/mat/logik/kost'
import { HUVUDGRUPPER } from '@/moduler/mat/logik/livsmedelsgrupper'
import { formateraKcal, kcalPer100g, namnUnder, svensktNamn } from '@/moduler/mat/logik/mat'
import {
  antalPerMaltid,
  bytDel,
  delFranAdress,
  filterFranAdress,
  filtretsSpar,
  filterTillAdress,
  katalogbild,
  KATALOGDELAR,
  KATALOGMALTIDER,
  kostbrickor,
  kostetiketter,
  marken,
  mestEnergi,
  naringPer100,
  pristext,
  SIDSTORLEK,
  MAX_SOK,
  sokFranAdress,
  sokPasar,
  sokTillAdress,
  visaPasar,
  SORTERINGAR,
  type Katalogdel,
  type Katalogfilter,
  type Naringskort } from '@/moduler/mat/logik/matkatalog'
import type { Matprodukt } from '@/lib/typer'
import { KATEGORIETIKETT } from '@/moduler/mat/logik/varukatalog'
import { FavoritKnapp } from '@/components/ui/favoritKnapp'
import { cn } from '@/lib/utils'
import { uppraknade } from '@/lib/texter'

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
/** Ett val i filtret byter adressen utan ett nytt steg i historiken, och sidan visas från toppen. */
const BYT: { replace: true; state?: { kvar: true } } = { replace: true }
/** Ett tryck på en ruta: sidan ligger kvar, och useRullaTillTraffar rullar till träffarna. */
const BYT_KVAR: typeof BYT = { replace: true, state: { kvar: true } }

const tal = (n: number) => n.toLocaleString('sv-SE')

/** De aktiva filtren som etiketter: kostvalen, allergenerna och märket (bara för påsar). */
function aktivaKostfilter(f: Katalogfilter, del: Katalogdel, andra: (a: Partial<Katalogfilter>) => void): AktivtFilter[] {
  // Kostfiltret gäller inte Torka själv, där kost och allergener inte är kända.
  if (del === 'torka') return []
  return [
    ...f.val.map((v) => ({ nyckel: `val-${v}`, text: kostvalsetikett(v), onTaBort: () => andra({ val: f.val.filter((x) => x !== v) }) })),
    ...f.utan.map((a) => ({ nyckel: `utan-${a}`, text: `Utan ${allergenetikett(a).toLowerCase()}`, onTaBort: () => andra({ utan: f.utan.filter((x) => x !== a) }) })),
    ...(del === 'pasar' && f.marke ? [{ nyckel: 'marke', text: f.marke, onTaBort: () => andra({ marke: '' }) }] : []),
  ]
}
/** Grupperna, det som är bra för packningen, märket och Bara favoriter som etiketter, för Livsmedel och Butiksvaror. */
function aktivaNaringsfilter(f: Naringsfilter, del: 'varor' | 'livsmedel', andra: (a: Partial<Naringsfilter>) => void): AktivtFilter[] {
  const rutor = naringsrutor(del)
  return [
    ...f.grupper.map((g) => ({ nyckel: `grupp-${g}`, text: rutor.find((r) => r.nyckel === g)?.etikett ?? g, onTaBort: () => andra({ grupper: f.grupper.filter((x) => x !== g) }) })),
    ...f.bra.map((b) => ({ nyckel: `bra-${b}`, text: BRA.find((x) => x.nyckel === b)!.etikett, onTaBort: () => andra({ bra: f.bra.filter((x) => x !== b) }) })),
    ...(f.marke ? [{ nyckel: 'marke', text: f.marke, onTaBort: () => andra({ marke: '' }) }] : []),
    ...(f.favoriter ? [{ nyckel: 'favoriter', text: 'Bara favoriter', onTaBort: () => andra({ favoriter: false }) }] : []),
  ]
}


/**
 * Matkatalogen i fyra delar: påsar, butiksvaror, livsmedel och Torka själv (recept och råvaror att torka hemma). Överst en mörkblå ruta med sökfältet,
 * sedan delarna, filtret och måltiderna eller grupperna som rutor. Listan är tom tills man har sökt eller valt en ruta.
 * Delen, måltiden, gruppen, filtret och sorteringen står i adressen.
 *
 * Ett tryck på en påse öppnar en panel med näring, tillagning, allergener och pris. Den öppna påsen står i adressen
 * (?pase=<id>), så att bakåtknappen stänger panelen och en länk kan öppna den direkt.
 */
export function Matkatalog() {
  useSidtitel('Matkatalog')
  const [filterOppet, setFilterOppet] = useState(false)
  const [parametrar, setParametrar] = useSearchParams()
  // Sökordet står också i adressen, så att det finns kvar när sidan laddas om eller länken delas. Fältet har ett eget
  // tillstånd, eftersom adressen uppdateras efter att man har skrivit nästa bokstav, och skrivs till adressen efteråt.
  const [sok, setSok] = useState(() => sokFranAdress(parametrar))
  useEffect(() => {
    if (sokFranAdress(parametrar) === sok.slice(0, MAX_SOK)) return
    setParametrar((p) => sokTillAdress(sok, p), { replace: true })
  }, [sok, parametrar, setParametrar])
  const del = delFranAdress(parametrar)
  const filter = useMemo(() => filterFranAdress(parametrar), [parametrar])
  const naring = useMemo(() => naringsfilterFranAdress(parametrar, del === 'pasar' || del === 'torka' ? [] : naringsrutor(del).map((r) => r.nyckel)), [parametrar, del])
  const kost = useMemo(() => ({ val: filter.val, utan: filter.utan }), [filter.val, filter.utan])
  const antal = useKatalogantal()
  const arNaring = del === 'varor' || del === 'livsmedel'
  const aktivaFilter = arNaring ? antalNaringsfilter(naring, kost) : filter.val.length + filter.utan.length + (del === 'pasar' && filter.marke ? 1 : 0)

  function andraFilter(andring: Partial<Katalogfilter>, byt: typeof BYT = BYT) {
    setParametrar(filterTillAdress({ ...filter, ...andring }, parametrar), byt)
  }

  function andraNaring(andring: Partial<Naringsfilter>, byt: typeof BYT = BYT) {
    setParametrar(naringsfilterTillAdress({ ...naring, ...andring }, parametrar), byt)
  }

  /** Tar bort alla filter på en gång, i ett steg i adressen. */
  function rensaAllt() {
    const p = filterTillAdress({ ...filter, val: [], utan: [], marke: '' }, parametrar)
    setParametrar(arNaring ? naringsfilterTillAdress(TOMT_NARINGSFILTER, p) : p, { replace: true })
  }

  return (
    <div className="space-y-6">
      <Matflikar />
      <Sokruta
        rubrik="Vad vill ni äta?"
        rad={antal && `${uppraknade([`${tal(antal.pasar)} påsar`, `${tal(antal.varor)} butiksvaror`, `${tal(antal.livsmedel)} livsmedel`])}.`}
        sok={sok}
        onSok={setSok}
        placeholder={del === 'torka' ? 'Till exempel linschili eller äpple' : 'Till exempel viltgryta eller gröt'}
      />

      <Sokrad
        flikar={<Delval etikett="Sök bland" delar={KATALOGDELAR} vald={del} onValj={(d) => setParametrar(bytDel(d, parametrar), { replace: true })} />}
        antalFilter={aktivaFilter}
        onFilter={del === 'torka' ? undefined : () => setFilterOppet(true)}
        kompakt
      />
      <AktivaFilter filter={[...(arNaring ? aktivaNaringsfilter(naring, del, andraNaring) : []), ...aktivaKostfilter(filter, del, andraFilter)]} onRensaAllt={rensaAllt} />

      {del === 'pasar' && <Pasdel sok={sok} filter={filter} andraFilter={andraFilter} filterOppet={filterOppet} onStangFilter={() => setFilterOppet(false)} />}
      {(del === 'varor' || del === 'livsmedel') && (
        <Naringsdel
          del={del}
          sok={sok}
          filter={naring}
          andraFilter={andraNaring}
          kost={kost}
          andraKost={(k) => andraFilter({ val: [...k.val], utan: k.utan.filter(arMatallergen) })}
          filterOppet={filterOppet}
          onStangFilter={() => setFilterOppet(false)}
          onRensaAllt={rensaAllt}
        />
      )}
      {del === 'torka' && <TorkaSjalv sok={sok} />}
      <Jamforlist />
    </div>
  )
}

/** Innehållet i filterpanelen: märke för påsarna, och kost och allergener. */
function Filterinnehall({ kost, onKost, marke }: { kost: Kostfilter; onKost: (f: Kostfilter) => void; marke?: ReactNode }) {
  return (
    <>
      {marke}
      <section aria-labelledby="kost-och-allergener" className="space-y-3">
        <h3 id="kost-och-allergener" className="text-lg">
          Kost och allergener
        </h3>
        <Kostfilterval filter={kost} onAndra={onKost} />
        <p className="text-sm text-muted-foreground">Det som saknar uppgiften visas inte när du filtrerar. Varor med spår visas, och då står det på kortet. Läs alltid på förpackningen.</p>
      </section>
    </>
  )
}

/** Texten på Visa-knappen i filterpanelen. */
const VISA: Record<Exclude<Katalogdel, 'torka'>, string> = { pasar: 'Visa påsarna', varor: 'Visa varorna', livsmedel: 'Visa livsmedlen' }

/**
 * En ruta för en måltid eller grupp: bild, namn och antal. Vald när den är tryckt. Bilden är 5:3 med motivet i mitten
 * och visas som 5:2 på dator, där den tomma bakgrunden över och under skärs bort.
 */
function Ruta({ bild, namn, antal, vald, onValj }: { bild: string; namn: string; antal: string | null; vald: boolean; onValj: () => void }) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={vald}
        onClick={onValj}
        className={cn(
          'lyft flex h-full w-full flex-col overflow-hidden rounded-lg border bg-card text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          vald ? 'border-primary ring-1 ring-primary' : 'border-border',
        )}
      >
        <img
          src={`/katalog/${bild}-480.webp`}
          srcSet={`/katalog/${bild}-480.webp 480w, /katalog/${bild}-960.webp 960w`}
          sizes="(min-width: 768px) 25vw, 50vw"
          alt=""
          loading="lazy"
          decoding="async"
          className="aspect-[5/3] w-full object-cover md:aspect-[5/2]"
        />
        <span className="flex flex-1 flex-col gap-0.5 px-3 py-2.5">
          <span className="font-semibold break-words">{namn}</span>
          {antal && <span className="text-sm text-muted-foreground tabular-nums">{antal}</span>}
        </span>
      </button>
    </li>
  )
}

function Rutor({ rubrik, children }: { rubrik: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="text-lg">
        {rubrik}
      </h2>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">{children}</ul>
    </section>
  )
}

/**
 * Rullar till träffarna när man har tryckt på en ruta, som annars kan hamna nedanför skärmen. Väntar tills träffarna är
 * hämtade, och låter sidan ligga när de redan syns. rot sätts runt träffarna, och rulla anropas när en ruta väljs.
 */
function useRullaTillTraffar(klar: boolean) {
  const rot = useRef<HTMLDivElement>(null)
  const [begart, setBegart] = useState(0)
  const gjort = useRef(0)
  useEffect(() => {
    if (!klar || begart === gjort.current) return
    gjort.current = begart
    const topp = rot.current?.getBoundingClientRect().top
    if (topp === undefined || topp < window.innerHeight / 2) return
    rot.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [klar, begart])
  return { rot, rulla: () => setBegart((n) => n + 1) }
}

const antalText = (n: number | undefined, en: string, flera: string) => (n === undefined ? null : `${n.toLocaleString('sv-SE')} ${n === 1 ? en : flera}`)

/** Påsarna ur matkatalogen. Hela katalogen hämtas en gång och söks i appen. */
function Pasdel({
  sok,
  filter,
  andraFilter,
  filterOppet,
  onStangFilter,
}: {
  sok: string
  filter: Katalogfilter
  andraFilter: (f: Partial<Katalogfilter>, byt?: typeof BYT) => void
  filterOppet: boolean
  onStangFilter: () => void
}) {
  const id = useId()
  const { katalog, forsokIgen } = useMatkatalog()
  const { skafferi, laddaOm } = useSkafferi()
  const detalj = useDetaljParam('pase')
  const paseId = detalj.id
  const lista = useMemo(() => (Array.isArray(katalog) ? katalog : []), [katalog])
  const traffar = useMemo(() => sokPasar(lista, sok, filter), [lista, sok, filter])
  const perMaltid = useMemo(() => antalPerMaltid(lista), [lista])
  const markeslista = useMemo(() => marken(lista), [lista])
  const basta = mestEnergi(traffar)
  const oppen = paseId ? lista.find((p) => p.id === paseId) : undefined
  const visa = visaPasar(sok, filter)
  const { rot, rulla } = useRullaTillTraffar(visa)
  const egna = skafferi && skafferi !== 'fel' ? skafferi : null

  const harFilter = filter.val.length > 0 || filter.utan.length > 0 || filter.marke !== ''
  const filterpanel = filterOppet && (
    <Filterpanel visa={VISA.pasar} onStang={onStangFilter} harFilter={harFilter} onRensaAllt={() => andraFilter({ val: [], utan: [], marke: '' })}>
      <Filterinnehall
        kost={{ val: filter.val, utan: filter.utan }}
        onKost={(f) => andraFilter({ val: [...f.val], utan: f.utan.filter(arMatallergen) })}
        marke={
          <div className="space-y-1">
            <label htmlFor={`${id}-marke`} className="block font-medium">
              Märke
            </label>
            <Select id={`${id}-marke`} value={markeslista.find((m) => m.toLowerCase() === filter.marke.toLowerCase()) ?? ''} onChange={(e) => andraFilter({ marke: e.target.value })}>
              <option value="">Alla märken</option>
              {markeslista.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Select>
          </div>
        }
      />
    </Filterpanel>
  )

  if (katalog === null)
    return (
      <Laddar text="Hämtar katalogen" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Skelett className="h-32 rounded-lg" />
        <Skelett className="h-32 rounded-lg" />
      </Laddar>
    )
  if (katalog === 'fel') return <Laddfel vad="katalogen" onForsokIgen={forsokIgen} />
  if (lista.length === 0) return <TomtLage kompakt text="Det finns inga påsar i katalogen än." />

  return (
    <>
      <Rutor rubrik="Eller välj en måltid">
        {KATALOGMALTIDER.map((m) => (
          <Ruta
            key={m.nyckel}
            bild={katalogbild('pasar', m.nyckel)}
            namn={m.etikett}
            antal={antalText(perMaltid[m.nyckel], 'påse', 'påsar')}
            vald={filter.maltid === m.nyckel}
            onValj={() => {
              andraFilter({ maltid: filter.maltid === m.nyckel ? '' : m.nyckel }, BYT_KVAR)
              if (filter.maltid !== m.nyckel) rulla()
            }}
          />
        ))}
      </Rutor>

      {!visa && <TomtLage kompakt text="Sök, välj en måltid eller filtrera, så visas påsarna här." />}

      <div ref={rot} className="empty:hidden">
        {visa && (
          <section aria-labelledby={`${id}-traffar`} className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id={`${id}-traffar`} aria-live="polite" className="text-base font-medium">
                {traffar.length === 0 ? 'Inga påsar' : traffar.length === 1 ? 'En påse' : `${traffar.length} påsar`}
              </h2>
              {traffar.length > 1 && (
                <div className="w-full space-y-1 sm:w-64">
                  <label htmlFor={`${id}-sortering`} className="block text-sm font-medium">
                    Sortera
                  </label>
                  <Select id={`${id}-sortering`} value={filter.sortering} onChange={(e) => andraFilter({ sortering: e.target.value as Katalogfilter['sortering'] })}>
                    {SORTERINGAR.map((s) => (
                      <option key={s.nyckel} value={s.nyckel}>
                        {s.etikett}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
            </div>
            {traffar.length === 0 && <TomtLage kompakt text="Inga påsar passar sökningen och filtret." />}
            {traffar.length > 0 && (
              <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {traffar.map((p) => (
                  <Paskort key={p.id} pase={p} mestEnergi={p.id === basta} favorit={!!egna?.favoriter.has(p.id)} visaPris={filter.sortering === 'pris'} utan={filter.utan} onOppna={() => detalj.oppna(p.id)} />
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      {filterpanel}
      {oppen && <Pasvy pase={oppen} skafferi={skafferi} laddaOm={laddaOm} onByt={detalj.byt} onStang={detalj.stang} />}
    </>
  )
}

const NARINGSDEL = {
  varor: { rubrik: 'Eller välj kategorier', grupp: 'Kategori', tom: 'Sök, välj en kategori eller filtrera, så visas varorna här.', en: 'vara', flera: 'varor', ingen: 'Inga varor' },
  livsmedel: { rubrik: 'Eller välj grupper', grupp: 'Grupp', tom: 'Sök, välj en grupp eller filtrera, så visas livsmedlen här.', en: 'livsmedel', flera: 'livsmedel', ingen: 'Inga livsmedel' },
} as const

const VARURUTOR = Object.entries(KATEGORIETIKETT).map(([nyckel, etikett]) => ({ nyckel, etikett }))

/** Varornas kategorier eller livsmedlens huvudgrupper, som rutorna. */
const naringsrutor = (del: 'varor' | 'livsmedel') => (del === 'varor' ? VARURUTOR : HUVUDGRUPPER)

/** Ett val i filtret som går att slå på och av, som kostvalen. */
function Valknapp({ vald, onVaxla, children }: { vald: boolean; onVaxla: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={vald}
      onClick={onVaxla}
      className={cn(
        'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm transition-colors',
        fokus,
        vald ? 'border-primary bg-primary-soft font-semibold text-primary' : 'border-border bg-card hover:bg-muted',
      )}
    >
      {children}
    </button>
  )
}

function Filterdel({ rubrik, hjalp, children }: { rubrik: string; hjalp?: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h3 id={id} className="text-lg">
        {rubrik}
      </h3>
      {children}
      {hjalp && <p className="text-sm text-muted-foreground">{hjalp}</p>}
    </section>
  )
}

/**
 * Butiksvarorna eller livsmedlen. Databasen söker och filtrerar på grupperna, och resten av filtret görs här: det som är
 * bra för packningen, kostvalen och allergenerna, märket och bara favoriter. Listan visas en sida i taget och sorteras
 * efter namn, energi eller protein. Ett tryck på ett kort öppnar det i detaljvyn (?vara=<id> eller ?livsmedel=<nummer>).
 * Filtret ligger i en panel, där Visa säger hur många det blir.
 */
function Naringsdel({
  del,
  sok,
  filter,
  andraFilter,
  kost,
  andraKost,
  filterOppet,
  onStangFilter,
  onRensaAllt,
}: {
  del: 'varor' | 'livsmedel'
  sok: string
  filter: Naringsfilter
  andraFilter: (a: Partial<Naringsfilter>, byt?: typeof BYT) => void
  kost: Kostfilter
  andraKost: (k: Kostfilter) => void
  filterOppet: boolean
  onStangFilter: () => void
  onRensaAllt: () => void
}) {
  const id = useId()
  const text = NARINGSDEL[del]
  const rutor = naringsrutor(del)
  const antal = useGruppantal(del)
  const favoriter = useVarufavoriter()
  const detalj = useDetaljParam(del === 'varor' ? 'vara' : 'livsmedel')
  const harSok = sok.trim().length >= 2
  const visa = harSok || harNaringsfilter(filter, kost)
  // Bara favoriter: listan är favoriterna, och grupperna och sökningen gäller bland dem. Annars hämtas grupperna och
  // sökningen i databasen, eller hela delen när bara andra filter är valda.
  const sokta = useNaringskatalog(del, filter.favoriter ? '' : sok, filter.favoriter ? [] : filter.grupper, visa && !filter.favoriter && !harSok && filter.grupper.length === 0)
  const favoritkort = useFavoritkort(del, favoriter.idn(del), filter.favoriter)
  const kort = filter.favoriter ? favoritkort : sokta
  const { rot, rulla } = useRullaTillTraffar(visa && kort !== null)
  const ord = sok.trim().toLocaleLowerCase('sv-SE')
  const bas = useMemo(
    () =>
      Array.isArray(kort)
        ? filter.favoriter
          ? kort.filter((k) => (!filter.grupper.length || (k.nyckel !== null && filter.grupper.includes(k.nyckel))) && (!ord || `${k.marke ?? ''} ${k.namn}`.toLocaleLowerCase('sv-SE').includes(ord)))
          : kort
        : [],
    [kort, filter.favoriter, filter.grupper, ord],
  )
  const traffar = useMemo(() => sorteraNaring(filtreraNaring(bas, filter, kost, (k) => favoriter.ar(del, k)), filter.ordning), [bas, filter, kost, favoriter, del])
  const markeslista = useMemo(() => (del === 'varor' ? [...new Set(bas.flatMap((k) => (k.marke ? [k.marke] : [])))].sort((a, b) => a.localeCompare(b, 'sv')) : []), [bas, del])
  const nyckel = `${del}|${sok}|${JSON.stringify(filter)}|${kost.val.join()}|${kost.utan.join()}`
  const [sidor, setSidor] = useState({ nyckel: '', antal: 1 })
  // En ny sökning, grupp eller ett nytt filter börjar om på första sidan.
  const visade = (sidor.nyckel === nyckel ? sidor.antal : 1) * SIDSTORLEK
  const visaText = !visa || !Array.isArray(kort) ? (del === 'varor' ? 'Visa varorna' : 'Visa livsmedlen') : `Visa ${antalText(traffar.length, text.en, text.flera)}`
  const bra = del === 'varor' ? BRA.filter((b) => b.nyckel !== 'torrt') : BRA

  return (
    <>
      <Rutor rubrik={text.rubrik}>
        {rutor.map((r) => (
          <Ruta
            key={r.nyckel}
            bild={katalogbild(del, r.nyckel)}
            namn={r.etikett}
            antal={antalText(antal[r.nyckel], text.en, text.flera)}
            vald={filter.grupper.includes(r.nyckel)}
            onValj={() => {
              andraFilter({ grupper: vaxla(filter.grupper, r.nyckel) }, BYT_KVAR)
              // Bara för den första gruppen, så att det går att välja flera i rad.
              if (filter.grupper.length === 0) rulla()
            }}
          />
        ))}
      </Rutor>

      {!visa && <TomtLage kompakt text={text.tom} />}
      <div ref={rot} className="empty:hidden">
        {visa && kort === null && (
          <Laddar text="Söker" className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <Skelett className="h-28 rounded-lg" />
            <Skelett className="h-28 rounded-lg" />
          </Laddar>
        )}
        {visa && kort === 'fel' && (
          <p role="alert" className="text-destructive">
            Det gick inte att söka. Kontrollera uppkopplingen och försök igen.
          </p>
        )}

        {visa && Array.isArray(kort) && (
          <section aria-labelledby={`${id}-traffar`} className="space-y-4">
            <h2 id={`${id}-traffar`} aria-live="polite" className="text-base font-medium">
              {traffar.length === 0 ? text.ingen : antalText(traffar.length, text.en, text.flera)}
            </h2>
            {traffar.length === 0 && (
              <TomtLage
                kompakt
                text={filter.favoriter && kort.length === 0 ? `Du har inga favoriter bland ${del === 'varor' ? 'butiksvarorna' : 'livsmedlen'} än. Tryck på stjärnan på ett kort för att spara det.` : 'Inget passar sökningen och filtret.'}
              />
            )}
            {traffar.length > 0 && (
              <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {traffar.slice(0, visade).map((k) => (
                  <Naringskortet
                    key={k.id}
                    del={del}
                    kort={k}
                    utan={kost.utan}
                    favorit={favoriter.ar(del, k.id)}
                    kanSpara={favoriter.laddad}
                    onFavorit={() => void favoriter.vaxla(del, k.id)}
                    onOppna={() => detalj.oppna(k.id)}
                  />
                ))}
              </ul>
            )}
            {traffar.length > visade && (
              <Button variant="outline" onClick={() => setSidor({ nyckel, antal: visade / SIDSTORLEK + 1 })}>
                Visa fler
              </Button>
            )}
          </section>
        )}
      </div>

      {filterOppet && (
        <Filterpanel visa={visaText} onStang={onStangFilter} harFilter={antalNaringsfilter(filter, kost) > 0 || filter.ordning !== 'namn'} onRensaAllt={onRensaAllt}>
          <Filterdel rubrik={text.grupp}>
            <div role="group" aria-label={text.grupp} className="flex flex-wrap gap-2">
              {rutor.map((r) => (
                <Valknapp key={r.nyckel} vald={filter.grupper.includes(r.nyckel)} onVaxla={() => andraFilter({ grupper: vaxla(filter.grupper, r.nyckel) })}>
                  {r.etikett}
                </Valknapp>
              ))}
            </div>
          </Filterdel>

          <Filterdel rubrik="Bra för packningen" hjalp={bra.map((b) => `${b.etikett}: ${b.hjalp.toLocaleLowerCase('sv-SE')}`).join('. ') + '.'}>
            <div role="group" aria-label="Bra för packningen" className="flex flex-wrap gap-2">
              {bra.map((b) => (
                <Valknapp key={b.nyckel} vald={filter.bra.includes(b.nyckel)} onVaxla={() => andraFilter({ bra: vaxla(filter.bra, b.nyckel) })}>
                  {b.etikett}
                </Valknapp>
              ))}
            </div>
          </Filterdel>

          {del === 'varor' && markeslista.length > 1 && (
            <div className="space-y-1">
              <label htmlFor={`${id}-marke`} className="block font-medium">
                Märke
              </label>
              <Select id={`${id}-marke`} value={markeslista.find((m) => m.toLowerCase() === filter.marke.toLowerCase()) ?? ''} onChange={(e) => andraFilter({ marke: e.target.value })}>
                <option value="">Alla märken</option>
                {markeslista.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <Filterinnehall kost={kost} onKost={andraKost} />

          <Filterdel rubrik="Favoriter">
            <Valknapp vald={filter.favoriter} onVaxla={() => andraFilter({ favoriter: !filter.favoriter })}>
              <Star className={cn('size-4', filter.favoriter && 'fill-primary')} aria-hidden />
              Bara favoriter
            </Valknapp>
          </Filterdel>

          <div className="space-y-1">
            <label htmlFor={`${id}-ordning`} className="block font-medium">
              Sortera
            </label>
            <Select id={`${id}-ordning`} value={filter.ordning} onChange={(e) => andraFilter({ ordning: e.target.value as Ordning })}>
              {ORDNINGAR.map((o) => (
                <option key={o.nyckel} value={o.nyckel}>
                  {o.etikett}
                </option>
              ))}
            </Select>
          </div>
        </Filterpanel>
      )}

      {detalj.id && <Naringsvy del={del} id={detalj.id} onByt={detalj.byt} onStang={detalj.stang} />}
    </>
  )
}


/**
 * En butiksvara eller ett livsmedel: bilden för kategorin eller huvudgruppen överst, märket, namnet, kategorin eller
 * gruppen, näringen och kostbrickorna. Ett tryck öppnar detaljvyn. Stjärnan och Jämför ligger utanför den knappen.
 */
function Naringskortet({
  del,
  kort,
  utan,
  favorit,
  kanSpara,
  onFavorit,
  onOppna,
}: {
  del: 'varor' | 'livsmedel'
  kort: Naringskort
  utan: readonly string[]
  favorit: boolean
  kanSpara: boolean
  onFavorit: () => void
  onOppna: () => void
}) {
  const naring = naringPer100(kort)
  const brickor = kostbrickor(kort.kost)
  const bild = kortbild(del, kort.nyckel)
  const sak = del === 'varor' ? varaTillSak({ id: kort.id, marke: kort.marke ?? '', namn: kort.namn }) : livsmedelTillSak({ nummer: Number(kort.id), namn: kort.namn })
  return (
    <li className="lyft relative flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <button
        type="button"
        aria-haspopup="dialog"
        {...{ [DETALJ_ATTRIBUT]: kort.id }}
        onClick={onOppna}
        className="flex w-full flex-1 flex-col text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        {bild ? (
          <span className="block aspect-[5/2] w-full bg-muted">
            <img src={`/katalog/${bild}-480.webp`} srcSet={`/katalog/${bild}-480.webp 480w, /katalog/${bild}-960.webp 960w`} sizes="(min-width: 768px) 33vw, 100vw" alt="" loading="lazy" decoding="async" className={cn('size-full object-cover', kategoribildKlass(bild))} />
          </span>
        ) : (
          <span aria-hidden className="flex aspect-[5/2] w-full items-center justify-center bg-muted text-muted-foreground">
            <Ikon namn={del === 'varor' ? 'inkopslista' : 'matplanering'} storlek={48} />
          </span>
        )}
        <span className="flex flex-1 flex-col gap-2 p-4">
          <span className="space-y-0.5">
            {kort.marke && <span className="block text-sm text-muted-foreground">{kort.marke}</span>}
            <span className="block font-semibold break-words">{kort.namn}</span>
            {kort.grupp && <span className="block text-sm text-muted-foreground">{kort.grupp}</span>}
          </span>
          {naring && <span className="text-sm tabular-nums">{naring}</span>}
          {brickor.length > 0 && (
            <span className="flex flex-wrap gap-1.5">
              {brickor.map((b) => (
                <Bricka key={b}>{b}</Bricka>
              ))}
            </span>
          )}
          <Sparrad spar={kort.kost.spar} utan={utan} />
        </span>
      </button>
      <FavoritKnapp yta="paBild" className="absolute top-2 right-2" favorit={favorit} namn={kort.namn} disabled={!kanSpara} onVaxla={onFavorit} />
      <div className="flex justify-end px-4 pb-4">
        <JamforKnapp liten sak={sak} />
      </div>
    </li>
  )
}

/** Spår av det man har filtrerat bort. Kända spår i rost, okända dämpat. */
function Sparrad({ spar, utan }: { spar: Kostinfo['spar']; utan: readonly string[] }) {
  const rad = filtretsSpar(spar, utan)
  return rad && <span className={cn('text-sm', rad.okant ? 'text-muted-foreground' : 'font-semibold text-accent-strong')}>{rad.text}</span>
}

/** En påse i katalogen: namn, märke, vikt och energi, och kostetiketterna. Ett tryck öppnar panelen. */
/** Ett kort i påslistan. Med visaPris (sorteringen Lägst pris) står priset på kortet, så att ordningen går att förstå. */
function Paskort({ pase, mestEnergi, favorit, visaPris, utan, onOppna }: { pase: Matprodukt; mestEnergi: boolean; favorit: boolean; visaPris: boolean; utan: readonly string[]; onOppna: () => void }) {
  const per100 = kcalPer100g(pase.kcal, pase.vikt_torr_g)
  const etiketter = kostetiketter(pase)
  return (
    <li className="lyft flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <button
        type="button"
        aria-haspopup="dialog"
        {...{ [DETALJ_ATTRIBUT]: pase.id }}
        onClick={onOppna}
        className="flex w-full flex-1 flex-col text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        {PASBILD && (
          <span className="block aspect-[5/2] w-full bg-muted">
            <img src={`/katalog/${PASBILD}-480.webp`} srcSet={`/katalog/${PASBILD}-480.webp 480w, /katalog/${PASBILD}-960.webp 960w`} sizes="(min-width: 768px) 33vw, 100vw" alt="" loading="lazy" decoding="async" className={cn('size-full object-cover', kategoribildKlass(PASBILD))} />
          </span>
        )}
        <span className="flex flex-1 flex-col gap-2 p-4">
          {mestEnergi && (
            <Bricka ton="hjortron" className="text-sm font-semibold">
              Mest energi
            </Bricka>
          )}
          <span className="flex w-full items-start gap-3">
            <PasNamn marke={pase.marke} namn={svensktNamn(pase)} ettAnnat={namnUnder(pase)} className="flex-1" namnKlass="font-semibold" />
            {favorit && <Star className="mt-0.5 size-5 shrink-0 fill-primary text-primary" role="img" aria-label="Favorit" />}
          </span>
          <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
            <span>{formateraVikt(pase.vikt_torr_g)}</span>
            <span>{formateraKcal(pase.kcal)}</span>
            {per100 !== null && <span className="font-semibold">{per100} kcal per 100 g</span>}
            {visaPris && <span className={pase.pris_sek_ca === null ? 'text-muted-foreground' : 'font-semibold'}>{pristext(pase) ?? 'Pris saknas'}</span>}
          </span>
          {etiketter.length > 0 && (
            <span className="flex flex-wrap gap-1.5">
              {etiketter.map((e) => (
                <Bricka key={e}>{e}</Bricka>
              ))}
            </span>
          )}
          <Sparrad spar={pase.spar} utan={utan} />
        </span>
      </button>
      <div className="flex justify-end px-4 pb-4">
        <JamforKnapp liten sak={paseTillSak(pase)} />
      </div>
    </li>
  )
}
