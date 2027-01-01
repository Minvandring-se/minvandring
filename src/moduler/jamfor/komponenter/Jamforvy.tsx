import { Check, Plus, X } from 'lucide-react'
import { Fragment, useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { TomtLage } from '@/components/app/TomtLage'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { KOLUMNER, SakPanel, formateraVikt, katalogvikt, forvalFranProdukt, gArAttSoka, sokfilter } from '@/moduler/utrustning'
import { Sortikon } from '@/moduler/jamfor/komponenter/Sortikon'
import { LaggISkafferi, useMatkatalog, useNaringsrader, type Naringsrad, useVarufavoriter, laggISkafferi, useSkafferi, monsterForDatabasen, naringForLivsmedel, naringForVara, varumonster, pasnamn } from '@/moduler/mat'
import { Bricka } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { kortet } from '@/components/ui/detaljkort'
import { Panel } from '@/components/ui/panel'
import { SokFalt } from '@/components/ui/sokfalt'
import { useJamfor } from '@/moduler/jamfor/hookar/useJamfor'
import { egnaAvSorten, egnaVikter, INTE_ANGETT, MAX_JAMFOR, livsmedelTillSak, naringsjamforelse, paseTillSak, pasrader, produktrader, produktTillSak, sortnamn, varaTillSak, type Jamforrad, type Jamforsak, type Jamforsort, type Naringsdata } from '@/moduler/jamfor/logik/jamfor'
import type { Detaljlage } from '@/hooks/useDetaljParam'
import { supabase } from '@/lib/supabase'
import { uppraknade } from '@/lib/texter'
import type { Katalogprodukt, Matprodukt } from '@/lib/typer'
import { FavoritKnapp } from '@/components/ui/favoritKnapp'
import { ikonKnappStil } from '@/components/ui/knappStil'
import { cn } from '@/lib/utils'

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
/** Samma kolumner överallt i vyn: etiketten i en egen kolumn på dator, och två eller tre lika breda kolumner för sakerna. */
const rutnat = (antal: number) =>
  antal > 2 ? 'grid grid-cols-3 gap-x-2 md:grid-cols-[8rem_repeat(3,minmax(0,1fr))] md:gap-x-6' : 'grid grid-cols-2 gap-x-3 md:grid-cols-[10rem_repeat(2,minmax(0,1fr))] md:gap-x-6'

/** Knapparna i foten. Med tre kolumner i mobil står ikonen ovanför texten, så att orden får plats. */
const fotknapp = (antal: number) => cn('h-auto min-h-11 w-full px-3 py-2 whitespace-normal', antal > 2 && 'max-md:flex-col max-md:gap-1 max-md:px-1 max-md:text-sm')

/** Om minst två är valda och alla är hämtade, så att de går att jämföra. */
function allaFinns<T>(lista: (T | null)[]): lista is T[] {
  return lista.length > 1 && lista.every((x) => x !== null)
}

/** Det som visas överst i en kolumn. */
interface Kolumn {
  sak: Jamforsak
  namn: string
  tillverkare: string
}

/**
 * Jämförelsen av två eller tre saker av samma sort, i samma skal som detaljvyn men bred. Huvudet med kolumnerna står fast
 * överst, med ett kryss och Byt för varje sak. Under kommer raderna, med etiketten till vänster på dator och ovanför
 * värdet i mobil. Foten har en knapp med kant under varje kolumn.
 */
export function Jamforvy({ saker, onStang }: { saker: Jamforsak[]; onStang: () => void }) {
  const sort = saker[0].sort
  if (sort.typ === 'pase') return <Pasjamforelse saker={saker} onStang={onStang} />
  if (sort.typ === 'vara' || sort.typ === 'livsmedel') return <Naringsjamforelse saker={saker} sort={sort} onStang={onStang} />
  return <Produktjamforelse saker={saker} sort={sort} onStang={onStang} />
}

/** Knappen i listen som öppnar jämförelsen: Jämför, eller Välj en till när bara en är vald. */
export const LISTKNAPP = 'jamforlist-oppna'

/** Platsen som fylls från sökningen. */
interface Byter {
  index: number
  /** Vyn öppnades för att välja den andra saken, så valet är första steget: inget att avbryta, och inget tangentbord som skymmer listan. */
  forst: boolean
  onKlar: () => void
}

/** Skalet: rubriken, kolumnernas huvud, raderna eller sökningen, och foten. */
function Skal({
  sort,
  kolumner,
  rader,
  laddar,
  fel,
  fot,
  onStang,
  sok,
}: {
  sort: Jamforsort
  kolumner: (Kolumn | null)[]
  rader: Jamforrad[] | null
  laddar: boolean
  fel: string | null
  fot: ReactNode
  onStang: () => void
  /** Sökningen när en sak byts eller läggs till. Den visas i stället för raderna. */
  sok: (byter: Byter) => ReactNode
}) {
  const j = useJamfor()
  const uid = useId()
  // Är bara en sak vald öppnas vyn med valet av den andra.
  const [byter, setByter] = useState<number | null>(kolumner[1] ? null : 1)
  const [forst, setForst] = useState(byter !== null)
  // Öppnades vyn från en saks vy går fokus tillbaka till sakens rad eller kort, annars till knappen i listen. Läses när
  // vyn öppnas, eftersom adressen redan är en annan när den stängs.
  const { state } = useLocation()
  const [rad] = useState(() => (state as Partial<Detaljlage> | null)?.rad)

  // Medan man väljer en tredje visas en tom plats för den.
  const platser = byter === kolumner.length ? [...kolumner, null] : kolumner

  /** Fokus till den första knappen i en kolumn, när det som hade fokus försvinner. Finns inte kolumnen går det till Lägg till en till. */
  function fokusera(i: number) {
    requestAnimationFrame(() => (document.getElementById(`${uid}-kolumn-${i}`)?.querySelector<HTMLElement>('button') ?? document.getElementById(`${uid}-fler`) ?? document.getElementById(`${uid}-kolumn-0`)?.querySelector<HTMLElement>('button'))?.focus())
  }

  function taBort(id: string) {
    // Den sista saken tas bort: då finns inget att jämföra, och vyn stängs.
    if (j.saker.length === 1) {
      onStang()
      j.taBort(id)
      return
    }
    j.taBort(id)
    // Sökningen kan gälla platsen som just försvann.
    oppnaSok(null)
    fokusera(0)
  }

  function oppnaSok(i: number | null) {
    setForst(false)
    setByter(i)
  }

  function stangSok(i: number) {
    oppnaSok(null)
    fokusera(i)
  }

  return (
    <Panel
      bred
      etikett={`Jämför ${sortnamn(sort)}`}
      onStang={onStang}
      aterfokus={() => (rad ? kortet(rad) : null) ?? document.getElementById(LISTKNAPP)}
      rubrik={<h2 className="text-2xl">Jämför {sortnamn(sort)}</h2>}
      underRubrik={
        <div className={cn(rutnat(platser.length), 'mt-3')}>
          <div aria-hidden className="hidden md:block" />
          {platser.map((k, i) =>
            k ? (
              <div key={k.sak.id} id={`${uid}-kolumn-${i}`} className="min-w-0 space-y-1">
                <div className="flex items-start gap-2">
                  <span className="hidden size-12 shrink-0 items-center justify-center rounded-ruta bg-muted sm:flex">
                    <Sortikon sort={k.sak.sort} storlek={28} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn('line-clamp-3 font-semibold break-words hyphens-auto', platser.length > 2 && 'max-md:text-sm')}>{k.namn}</span>
                    <span className="block text-sm text-muted-foreground">{k.tillverkare}</span>
                  </span>
                </div>
                <div className={cn('flex flex-wrap items-center', platser.length > 2 ? 'md:gap-x-1' : 'gap-x-1')}>
                  <Button variant="ghost" className={cn('px-3', platser.length > 2 && 'min-w-11 max-md:px-1.5')} aria-pressed={byter === i} onClick={() => oppnaSok(byter === i ? null : i)}>
                    Byt
                    <span className="sr-only"> {k.namn}</span>
                  </Button>
                  <button
                    type="button"
                    aria-label={`Ta bort ${k.namn} ur jämförelsen`}
                    onClick={() => taBort(k.sak.id)}
                    className={ikonKnappStil()}
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </div>
              </div>
            ) : (
              <div key={`tom-${i}`} id={`${uid}-kolumn-${i}`} className="flex min-w-0 flex-col items-start gap-2 rounded-ruta border border-dashed border-muted-foreground/40 p-3">
                <span className="text-sm text-muted-foreground">Välj en till att jämföra med</span>
                {byter !== i && (
                  <Button variant="outline" className="px-3" onClick={() => oppnaSok(i)}>
                    <Plus className="size-4" aria-hidden />
                    Välj
                  </Button>
                )}
              </div>
            ),
          )}
        </div>
      }
      fot={byter === null && rader ? fot : undefined}
    >
      {byter !== null ? (
        // Ny sökning för varje plats, så att fältet är tomt och får fokus.
        <Fragment key={byter}>{sok({ index: byter, forst, onKlar: () => stangSok(byter) })}</Fragment>
      ) : fel ? (
        <p role="alert" className="text-destructive">
          {fel}
        </p>
      ) : laddar ? (
        <Laddar text="Hämtar uppgifterna" className="space-y-3">
          <Skelett className="h-12 rounded-lg" />
          <Skelett className="h-12 rounded-lg" />
          <Skelett className="h-12 rounded-lg" />
        </Laddar>
      ) : rader ? (
        <div className="space-y-2">
          {kolumner.length < MAX_JAMFOR && (
            <Button id={`${uid}-fler`} variant="outline" className="w-full sm:w-auto" onClick={() => oppnaSok(kolumner.length)}>
              <Plus className="size-4" aria-hidden />
              Lägg till en till
            </Button>
          )}
          <Rader rader={rader} />
        </div>
      ) : (
        <p className="text-muted-foreground">Välj en till, så visas uppgifterna sida vid sida.</p>
      )}
    </Panel>
  )
}

/** Raderna: samma egenskap på samma plats. Lika värden står svagare, och den som är bäst får en bricka i hjortron. */
function Rader({ rader }: { rader: Jamforrad[] }) {
  return (
    <div className="divide-y divide-border">
      {rader.map((r) => (
        <div key={r.etikett} role="group" aria-label={r.etikett} className={cn(rutnat(r.varden.length), 'py-3')}>
          <div className="hidden text-sm text-muted-foreground md:block">{r.etikett}</div>
          {r.varden.map((v, i) => (
            <div key={i} className="min-w-0">
              <div className="text-xs text-muted-foreground md:hidden">{r.etikett}</div>
              <div className={cn('break-words hyphens-auto tabular-nums', r.varden.length > 2 && 'max-md:text-sm', r.lika || v === INTE_ANGETT ? 'text-muted-foreground' : 'font-semibold')}>{v}</div>
              {r.basta?.kolumner.includes(i) && (
                <Bricka ton="hjortron" className="mt-1">
                  {r.basta.marke}
                </Bricka>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

/** En träff i sökningen, som en knapp. */
function Traff({ namn, text, onValj }: { namn: string; text: string; onValj: () => void }) {
  return (
    <li>
      <button type="button" onClick={onValj} className={cn('flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2 text-left transition-colors hover:bg-muted', fokus, 'focus-visible:-outline-offset-2')}>
        <span className="min-w-0 font-medium break-words">{namn}</span>
        <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{text}</span>
      </button>
    </li>
  )
}

/** Träffarna i en lista, med en rubrik när de är delade i egna och katalogens. */
function Traffdel({ rubrik, children }: { rubrik: string | null; children: ReactNode }) {
  return (
    <section aria-label={rubrik ?? 'Träffar'} className="space-y-2">
      {rubrik && <h4 className="text-base">{rubrik}</h4>}
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">{children}</ul>
    </section>
  )
}

/** Sökningen i samma sort, för att byta en sak eller lägga till den andra. */
function Sokning({ text, onText, sortText, traffar, forst, onAvbryt }: { text: string; onText: (t: string) => void; sortText: string; traffar: ReactNode; forst: boolean; onAvbryt: () => void }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg">Välj bland {sortText}</h3>
        {!forst && (
          <Button variant="ghost" onClick={onAvbryt}>
            Avbryt
          </Button>
        )}
      </div>
      <SokFalt etikett={`Sök bland ${sortText}`} doldEtikett varde={text} onAndra={onText} placeholder="Sök på märke eller modell" autofokus={!forst} />
      {traffar}
    </div>
  )
}

function Produktjamforelse({ saker, sort, onStang }: { saker: Jamforsak[]; sort: Extract<Jamforsort, { typ: 'produkt' }>; onStang: () => void }) {
  const j = useJamfor()
  const ids = saker.map((s) => s.id).join(',')
  const [data, setData] = useState<{ ids: string; produkter: Map<string, Katalogprodukt>; iForradet: Set<string>; egna: Map<string, number> } | 'fel' | null>(null)
  const [omgang, setOmgang] = useState(0)
  const [laggTill, setLaggTill] = useState<Katalogprodukt | null>(null)

  useEffect(() => {
    if (!supabase) return
    const klient = supabase
    const lista = ids.split(',')
    let avbruten = false
    ;(async () => {
      const [p, f] = await Promise.all([
        klient.from('produkter').select(KOLUMNER).in('id', lista),
        klient.from('forradssaker').select('produkt_id, vikt_g').in('produkt_id', lista),
      ])
      if (avbruten) return
      if (p.error || f.error) return setData('fel')
      const produkter = new Map(((p.data as Katalogprodukt[] | null) ?? []).map((x) => [x.id, x]))
      const mina = (f.data as { produkt_id: string; vikt_g: number | null }[] | null) ?? []
      setData({ ids, produkter, iForradet: new Set(mina.map((x) => x.produkt_id)), egna: egnaVikter(mina, produkter) })
    })()
    return () => {
      avbruten = true
    }
  }, [ids, omgang])

  const aktuell = data && data !== 'fel' && data.ids === ids ? data : null
  const produkter = saker.map((s) => aktuell?.produkter.get(s.id) ?? null)
  const saknas = aktuell ? saker.filter((_, i) => !produkter[i]) : []
  const kolumner: (Kolumn | null)[] = Array.from({ length: Math.max(2, saker.length) }, (_, i) => {
    const s = saker[i]
    if (!s) return null
    const p = produkter[i]
    return { sak: s, namn: p ? [p.modell, p.version].filter(Boolean).join(', ') : s.namn, tillverkare: p?.marke ?? '' }
  })
  const rader = allaFinns(produkter) ? produktrader(produkter, aktuell?.egna) : null

  return (
    <>
      <Skal
        sort={sort}
        kolumner={kolumner}
        rader={rader}
        laddar={saker.length > 1 && !aktuell && data !== 'fel'}
        fel={data === 'fel' ? 'Det gick inte att hämta produkterna. Kontrollera uppkopplingen och försök igen.' : saknas.length > 0 ? `${uppraknade(saknas.map((s) => s.namn))} finns inte längre i katalogen. Ta bort ${saknas.length > 1 ? 'dem' : 'den'} ur jämförelsen.` : null}
        onStang={onStang}
        sok={({ index, forst, onKlar }) => (
          <Produktsok
            sort={sort}
            utan={saker.map((s) => s.id)}
            forst={forst}
          onAvbryt={onKlar}
            onValj={(p) => {
              const ny = produktTillSak(p)
              if (saker[index]) j.ersatt(saker[index].id, ny)
              else j.lagg(ny)
              onKlar()
            }}
          />
        )}
        fot={
          <div className={rutnat(saker.length)}>
            <div aria-hidden className="hidden md:block" />
            {produkter.map((p, i) =>
              !p ? null : aktuell?.iForradet.has(p.id) ? (
                <p key={p.id} className="flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary transition-colors hover:text-primary-hover hover:underline underline-offset-4">
                  <Check className="size-4 shrink-0" aria-hidden />
                  Finns i Mitt förråd
                </p>
              ) : (
                <Button key={p.id} variant="outline" className={fotknapp(saker.length)} onClick={() => setLaggTill(p)}>
                  <Plus className="size-4 shrink-0" aria-hidden />
                  Lägg i Mitt förråd
                  <span className="sr-only">: {kolumner[i]?.namn}</span>
                </Button>
              ),
            )}
          </div>
        }
      />
      {laggTill && (
        <SakPanel
            rubrik="Lägg i Mitt förråd"
            onStang={() => setLaggTill(null)}
            forval={forvalFranProdukt(laggTill)}
            onKlar={() => {
              setLaggTill(null)
              setOmgang((n) => n + 1)
            }}
          />
      )}
    </>
  )
}

/** Valet bland produkter i samma kategori och underkategori: ens egna i Mitt förråd först, sedan resten av katalogen. */
function Produktsok({ sort, utan, forst, onValj, onAvbryt }: { sort: Extract<Jamforsort, { typ: 'produkt' }>; utan: string[]; forst: boolean; onValj: (p: Katalogprodukt) => void; onAvbryt: () => void }) {
  const [text, setText] = useState('')
  const [traffar, setTraffar] = useState<{ text: string; lista: Katalogprodukt[] } | 'fel' | null>(null)

  useEffect(() => {
    if (!supabase) return
    const klient = supabase
    let avbruten = false
    const timer = window.setTimeout(async () => {
      let fraga = klient.from('produkter').select(KOLUMNER).eq('kategori', sort.kategori).eq('underkategori', sort.underkategori)
      if (gArAttSoka(text)) for (const filter of sokfilter(text)) fraga = fraga.or(filter)
      const { data, error } = await fraga.order('marke').order('modell').limit(60)
      if (avbruten) return
      setTraffar(error ? 'fel' : { text, lista: (data as Katalogprodukt[] | null) ?? [] })
    }, 250)
    return () => {
      avbruten = true
      window.clearTimeout(timer)
    }
  }, [text, sort.kategori, sort.underkategori])

  // Går förrådet inte att hämta visas bara katalogen.
  const [forrad, setForrad] = useState<{ vikt_g: number | null; produkter: Katalogprodukt | null }[] | null>(null)
  useEffect(() => {
    let avbruten = false
    void supabase
      ?.from('forradssaker')
      .select(`vikt_g, produkter(${KOLUMNER})`)
      .not('produkt_id', 'is', null)
      .then(({ data }) => {
        if (!avbruten) setForrad((data as unknown as typeof forrad) ?? [])
      })
    return () => {
      avbruten = true
    }
  }, [])

  const egna = egnaAvSorten(forrad ?? [], sort, utan, text)
  const egnaIds = new Set(egna.map((e) => e.produkt.id))
  // Listan väntar på båda, så att den inte flyttar sig när man ska trycka.
  const lista = traffar && traffar !== 'fel' && forrad ? traffar.lista.filter((p) => !utan.includes(p.id) && !egnaIds.has(p.id)) : null
  return (
    <Sokning
      text={text}
      onText={setText}
      sortText={sortnamn(sort)}
      forst={forst}
      onAvbryt={onAvbryt}
      traffar={
        traffar === 'fel' ? (
          <p role="alert" className="text-destructive">
            Det gick inte att söka. Kontrollera uppkopplingen och försök igen.
          </p>
        ) : !lista ? (
          <Laddar text="Söker" className="space-y-2">
            <Skelett className="h-12 rounded-lg" />
          </Laddar>
        ) : lista.length === 0 && egna.length === 0 ? (
          <TomtLage kompakt text={text.trim() ? 'Inget passar sökningen.' : 'Det finns inget mer av samma sort i katalogen.'} />
        ) : (
          <div className="space-y-5">
            {egna.length > 0 && (
              <Traffdel rubrik="I ditt förråd">
                {egna.map(({ produkt: p, vikt_g }) => (
                  <Traff key={p.id} namn={produktTillSak(p).namn} text={katalogvikt(vikt_g ?? p.packvikt_g)} onValj={() => onValj(p)} />
                ))}
              </Traffdel>
            )}
            {lista.length > 0 && (
              <Traffdel rubrik={egna.length > 0 ? 'I katalogen' : null}>
                {lista.map((p) => (
                  <Traff key={p.id} namn={produktTillSak(p).namn} text={katalogvikt(p.packvikt_g)} onValj={() => onValj(p)} />
                ))}
              </Traffdel>
            )}
          </div>
        )
      }
    />
  )
}

function Pasjamforelse({ saker, onStang }: { saker: Jamforsak[]; onStang: () => void }) {
  const j = useJamfor()
  const { katalog } = useMatkatalog()
  const { skafferi, laddaOm } = useSkafferi()
  const [skafferiFor, setSkafferiFor] = useState<Matprodukt | null>(null)
  const lista = Array.isArray(katalog) ? katalog : null
  const pasar = saker.map((s) => lista?.find((p) => p.id === s.id) ?? null)
  const saknas = lista ? saker.filter((_, i) => !pasar[i]) : []
  const egna = skafferi && skafferi !== 'fel' ? skafferi : null
  const kolumner: (Kolumn | null)[] = Array.from({ length: Math.max(2, saker.length) }, (_, i) => {
    const s = saker[i]
    if (!s) return null
    const p = pasar[i]
    return { sak: s, namn: p?.namn ?? s.namn, tillverkare: p?.marke ?? '' }
  })
  const rader = allaFinns(pasar) ? pasrader(pasar) : null

  return (
    <Skal
      sort={{ typ: 'pase' }}
      kolumner={kolumner}
      rader={rader}
      laddar={saker.length > 1 && katalog === null}
      fel={katalog === 'fel' ? 'Det gick inte att hämta påsarna. Kontrollera uppkopplingen och försök igen.' : saknas.length > 0 ? `${uppraknade(saknas.map((s) => s.namn))} finns inte längre i katalogen. Ta bort ${saknas.length > 1 ? 'dem' : 'den'} ur jämförelsen.` : null}
      onStang={onStang}
      sok={({ index, forst, onKlar }) => (
        <Passok
          katalog={katalog}
          utan={saker.map((s) => s.id)}
          forst={forst}
          onAvbryt={onKlar}
          onValj={(p) => {
            const ny = paseTillSak(p)
            if (saker[index]) j.ersatt(saker[index].id, ny)
            else j.lagg(ny)
            onKlar()
          }}
        />
      )}
      fot={
        <div className="space-y-3">
          {skafferiFor && egna && saker.some((s) => s.id === skafferiFor.id) && (
            <LaggISkafferi
              key={skafferiFor.id}
              namn={pasnamn(skafferiFor)}
              hemma={egna.rader.reduce((s, r) => s + (r.matprodukt_id === skafferiFor.id ? r.antal : 0), 0)}
              onSpara={async (antal, bastFore) => {
                const ny = await laggISkafferi(skafferiFor.id, egna.rader, antal, bastFore)
                if (ny) await laddaOm()
                return ny
              }}
              onKlar={() => setSkafferiFor(null)}
            />
          )}
          <div className={rutnat(saker.length)}>
            <div aria-hidden className="hidden md:block" />
            {pasar.map((p, i) =>
              p ? (
                <Button
                  key={p.id}
                  variant="outline"
                  aria-expanded={skafferiFor?.id === p.id}
                  disabled={!egna}
                  className={fotknapp(saker.length)}
                  onClick={() => setSkafferiFor(skafferiFor?.id === p.id ? null : p)}
                >
                  <Plus className="size-4 shrink-0" aria-hidden />
                  Lägg i skafferiet
                  <span className="sr-only">: {kolumner[i]?.namn}</span>
                </Button>
              ) : null,
            )}
          </div>
        </div>
      }
    />
  )
}

/** Sökningen bland påsarna i matkatalogen. */
function Passok({ katalog, utan, forst, onValj, onAvbryt }: { katalog: Matprodukt[] | 'fel' | null; utan: string[]; forst: boolean; onValj: (p: Matprodukt) => void; onAvbryt: () => void }) {
  const [text, setText] = useState('')
  const traffar = useMemo(() => {
    const ord = text.trim().toLowerCase()
    return (Array.isArray(katalog) ? katalog : [])
      .filter((p) => !utan.includes(p.id))
      .filter((p) => !ord || [p.marke, p.namn, p.svenskt_namn ?? '', ...p.andra_namn].join(' ').toLowerCase().includes(ord))
      .sort((a, b) => a.namn.localeCompare(b.namn, 'sv'))
      .slice(0, 60)
  }, [katalog, utan, text])
  return (
    <Sokning
      text={text}
      onText={setText}
      sortText="påsar"
      forst={forst}
      onAvbryt={onAvbryt}
      traffar={
        katalog === 'fel' ? (
          <p role="alert" className="text-destructive">
            Det gick inte att hämta påsarna. Kontrollera uppkopplingen och försök igen.
          </p>
        ) : katalog === null ? (
          <Laddar text="Hämtar påsarna" className="space-y-2">
            <Skelett className="h-12 rounded-lg" />
          </Laddar>
        ) : traffar.length === 0 ? (
          <TomtLage kompakt text="Inget passar sökningen." />
        ) : (
          <ul aria-label="Träffar" className="divide-y divide-border rounded-lg border border-border">
            {traffar.map((p) => (
              <Traff key={p.id} namn={paseTillSak(p).namn} text={formateraVikt(p.vikt_torr_g)} onValj={() => onValj(p)} />
            ))}
          </ul>
        )
      }
    />
  )
}

/** Det som jämförs för en rad ur varukatalogen eller livsmedelsdatabasen. */
function naringsdata(r: Naringsrad): Naringsdata {
  return r.del === 'varor' ? { naring: naringForVara(r.rad), allergener: r.rad.allergener, fler_allergener: r.rad.fler_allergener } : { naring: naringForLivsmedel(r.rad), allergener: r.rad.allergener, fler_allergener: r.rad.fler_allergener }
}

/** Butiksvaror eller livsmedel: näringen per 100 g och allergenerna. Foten har Favorit under varje kolumn. */
function Naringsjamforelse({ saker, sort, onStang }: { saker: Jamforsak[]; sort: Extract<Jamforsort, { typ: 'vara' | 'livsmedel' }>; onStang: () => void }) {
  const j = useJamfor()
  const favoriter = useVarufavoriter()
  const del = sort.typ === 'vara' ? 'varor' : 'livsmedel'
  const hamtat = useNaringsrader(del, saker.map((s) => s.id))
  const rader = Array.isArray(hamtat) ? hamtat : null
  const saknas = rader ? saker.filter((_, i) => !rader[i]) : []
  const kolumner: (Kolumn | null)[] = Array.from({ length: Math.max(2, saker.length) }, (_, i) => {
    const s = saker[i]
    if (!s) return null
    const r = rader?.[i]
    return { sak: s, namn: r?.rad.namn ?? s.namn, tillverkare: r ? (r.del === 'varor' ? r.rad.marke : (r.rad.grupp ?? '')) : '' }
  })
  const visade = saker.map((_, i) => rader?.[i] ?? null)

  return (
    <Skal
      sort={sort}
      kolumner={kolumner}
      rader={allaFinns(visade) ? naringsjamforelse(visade.map(naringsdata)) : null}
      laddar={saker.length > 1 && hamtat === null}
      fel={hamtat === 'fel' ? 'Det gick inte att hämta uppgifterna. Kontrollera uppkopplingen och försök igen.' : saknas.length > 0 ? `${uppraknade(saknas.map((s) => s.namn))} finns inte längre i katalogen. Ta bort ${saknas.length > 1 ? 'dem' : 'den'} ur jämförelsen.` : null}
      onStang={onStang}
      sok={({ index, forst, onKlar }) => (
        <Naringssok
          del={del}
          utan={saker.map((s) => s.id)}
          forst={forst}
          onAvbryt={onKlar}
          onValj={(ny) => {
            if (saker[index]) j.ersatt(saker[index].id, ny)
            else j.lagg(ny)
            onKlar()
          }}
        />
      )}
      fot={
        <div className={rutnat(saker.length)}>
          <div aria-hidden className="hidden md:block" />
          {saker.map((s, i) => {
            const favorit = favoriter.ar(del, s.id)
            return (
              <FavoritKnapp
                key={s.id}
                medText
                favorit={favorit}
                namn={kolumner[i]?.namn ?? s.namn}
                disabled={!favoriter.laddad}
                className={fotknapp(saker.length)}
                onVaxla={() => void favoriter.vaxla(del, s.id)}
              />
            )
          })}
        </div>
      }
    />
  )
}

/** Sökningen bland butiksvarorna eller livsmedlen, för att byta en sak eller lägga till den andra. */
function Naringssok({ del, utan, forst, onValj, onAvbryt }: { del: 'varor' | 'livsmedel'; utan: string[]; forst: boolean; onValj: (sak: Jamforsak) => void; onAvbryt: () => void }) {
  const [text, setText] = useState('')
  const [traffar, setTraffar] = useState<{ sak: Jamforsak; kcal: number | null }[] | 'fel' | null>(null)

  useEffect(() => {
    if (!supabase) return
    const klient = supabase
    let avbruten = false
    const timer = window.setTimeout(async () => {
      if (del === 'varor') {
        const monster = varumonster(text)
        let fraga = klient.from('varukatalog').select('id, marke, namn, kcal_per_100g')
        // Mönstret består bara av bokstäver och siffror, så det går att sätta in i filtret som det är.
        if (monster) fraga = fraga.or(`namn.ilike.%${monster}%,marke.ilike.%${monster}%`)
        const { data, error } = await fraga.order('marke').order('namn').limit(60)
        if (avbruten) return
        const rader = (data as { id: string; marke: string; namn: string; kcal_per_100g: number }[] | null) ?? []
        setTraffar(error ? 'fel' : rader.map((r) => ({ sak: varaTillSak(r), kcal: r.kcal_per_100g })))
      } else {
        const monster = monsterForDatabasen(text)
        let fraga = klient.from('livsmedel').select('nummer, namn, kcal_per_100g')
        if (monster) fraga = fraga.or(monster.map((m) => `namn.ilike.%${m}%`).join(','))
        const { data, error } = await fraga.order('namn').limit(60)
        if (avbruten) return
        const rader = (data as { nummer: number; namn: string; kcal_per_100g: number | null }[] | null) ?? []
        setTraffar(error ? 'fel' : rader.map((r) => ({ sak: livsmedelTillSak(r), kcal: r.kcal_per_100g })))
      }
    }, 250)
    return () => {
      avbruten = true
      window.clearTimeout(timer)
    }
  }, [del, text])

  const lista = Array.isArray(traffar) ? traffar.filter((t) => !utan.includes(t.sak.id)) : null
  return (
    <Sokning
      text={text}
      onText={setText}
      sortText={del === 'varor' ? 'butiksvaror' : 'livsmedel'}
      forst={forst}
      onAvbryt={onAvbryt}
      traffar={
        traffar === 'fel' ? (
          <p role="alert" className="text-destructive">
            Det gick inte att söka. Kontrollera uppkopplingen och försök igen.
          </p>
        ) : !lista ? (
          <Laddar text="Söker" className="space-y-2">
            <Skelett className="h-12 rounded-lg" />
          </Laddar>
        ) : lista.length === 0 ? (
          <TomtLage kompakt text="Inget passar sökningen." />
        ) : (
          <ul aria-label="Träffar" className="divide-y divide-border rounded-lg border border-border">
            {lista.map((t) => (
              <Traff key={t.sak.id} namn={t.sak.namn} text={t.kcal === null ? '' : `${t.kcal} kcal per 100 g`} onValj={() => onValj(t.sak)} />
            ))}
          </ul>
        )
      }
    />
  )
}