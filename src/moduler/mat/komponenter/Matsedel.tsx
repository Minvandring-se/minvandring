import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { Angra, Dagvy } from '@/moduler/mat/komponenter/Dagvy'
import { Maltidskolumn, type Maltidsatgarder } from '@/moduler/mat/komponenter/Maltidskolumn'
import type { Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { Matrutnat } from '@/moduler/mat/komponenter/Matrutnat'
import { Mobildag } from '@/moduler/mat/komponenter/Mobildag'
import { HelaTurenBand, type Turband } from '@/moduler/mat/komponenter/HelaTurenBand'
import { Personfilter } from '@/moduler/mat/komponenter/Personfilter'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { useMinBredd } from '@/hooks/useMinBredd'
import { MALTIDER, maltidsrutaId, type Matdag, type Naring } from '@/moduler/mat/logik/mat'
import { dagsstatus, dagtext, grannmaltid, kortnamn, RESERVTEXT, rutnyckel, tolkaDagvy } from '@/moduler/mat/logik/matsedel'
import type { Maltid, Maltidsrad } from '@/lib/typer'

const maltidsnamn = (maltid: Maltid) => MALTIDER.find((m) => m.nyckel === maltid)!.etikett

/** Det som togs bort senast, för Ångra: raden, de som åt den och rättens namn. */
interface Borttagen {
  rad: Maltidsrad
  atare: string[]
  namn: string
}

/**
 * Matsedeln: ett rutnät med dagar och måltider på dator och en dag i taget i mobil. En ruta, dagens namn och statusraden
 * öppnar dagvyn (?dagen=2, eller ?dagen=2-lunch med lunchen markerad). I mobil öppnar en ruta ett blad med bara
 * måltiden. Snacks och fika (Hela turen i koden) står under dagarna och före reservdagarna, och i mobil är den knappen Fika (?dag=turen). Den visade dagen i mobil är ?dag=, och ?visa= är personen i personfiltret (gamla ?min=1 är den inloggade). Den utfällda rätten och Ångra
 * hålls här, så att de står kvar när planen hämtas om efter en ändring.
 */
export function Matsedel({
  dagar,
  data,
  datum,
  jag,
  markerad = null,
  perPortion,
  ingredienser,
  atgarder,
  onAterstall,
  energi,
  helaTuren,
  turband,
}: {
  dagar: readonly Matdag[]
  data: Matsedelsdata
  datum: (dag: Matdag) => string | null
  /** Den inloggades rad i turen. */
  jag: string | null
  /** Rätten som statusraden ledde till (utfallningsnyckel). n gör att samma rätt kan markeras igen. */
  markerad?: { nyckel: string; n: number } | null
  perPortion: ReadonlyMap<string, Naring>
  ingredienser: ReadonlyMap<string, readonly string[]>
  /** onTaBort svarar om det gick, så att Ångra bara visas då. */
  atgarder: Omit<Maltidsatgarder, 'onTaBort'> & { onTaBort: (rad: Maltidsrad) => Promise<boolean> }
  /** Lägger tillbaka det som togs bort. */
  onAterstall: (rad: Maltidsrad, atare: readonly string[]) => Promise<boolean>
  /** Energin per person för en dag, i snitt, för dagvyns huvud. */
  energi: (dag: Matdag) => { kcal: number; minst: boolean } | null
  /** Hela turen, med eller utan rubrik (i mobil står rubriken ovanför). */
  helaTuren?: (utanRubrik: boolean) => ReactNode
  /** Hela turen som bandet under dagens måltider, i dagvyn och i mobil. */
  turband?: Turband
}) {
  const dator = useMinBredd(64)
  const [sok, setSok] = useSearchParams()
  const { state } = useLocation()
  const dagen = useDetaljParam('dagen')
  const oppen = tolkaDagvy(dagen.id, dagar)
  const vandring = dagar.filter((d) => !d.reserv)
  const reserv = dagar.filter((d) => d.reserv)
  const [reservOppen, setReservOppen] = useState(false)
  // Rätterna som är utfällda. Varje rätt fälls ut och ihop för sig, och inget stängs av sig självt.
  const [utfalld, setUtfalld] = useState<ReadonlySet<string>>(() => new Set(markerad ? [markerad.nyckel] : []))
  const vaxla = (nyckel: string) =>
    setUtfalld((u) => {
      const ny = new Set(u)
      if (ny.has(nyckel)) ny.delete(nyckel)
      else ny.add(nyckel)
      return ny
    })
  const [borttagen, setBorttagen] = useState<Borttagen | null>(null)
  const [aterstaller, setAterstaller] = useState(false)

  // Statusraden fäller ut rätten den leder till, utöver de som redan är öppna (n räknas upp).
  const [settMarkering, setSettMarkering] = useState(markerad?.n ?? 0)
  if (markerad && markerad.n !== settMarkering) {
    setSettMarkering(markerad.n)
    setUtfalld((u) => new Set(u).add(markerad.nyckel))
  }

  // Dagen i mobil: den öppna, den i adressen, annars den första där något saknas.
  const valdDag = oppen?.dag ?? dagar.find((d) => String(d.dag) === sok.get('dag')) ?? vandring.find((d) => !dagsstatus(d, data).klar) ?? dagar[0]

  function andraSok(namn: string, varde: string | null) {
    const p = new URLSearchParams(sok)
    if (varde === null) p.delete(namn)
    else p.set(namn, varde)
    setSok(p, { replace: true, state })
  }

  function oppnaDag(nyckel: string) {
    if (dagen.id) dagen.byt(nyckel)
    else dagen.oppna(nyckel)
  }
  function stang() {
    setBorttagen(null)
    dagen.stang()
  }
  function bytDag(d: Matdag, maltid: Maltid | null = null) {
    setBorttagen(null)
    dagen.byt(maltid ? rutnyckel(d.dag, maltid) : dagtext(d.dag))
  }

  async function taBort(rad: Maltidsrad) {
    const atare = data.atare.filter((a) => a.maltid_id === rad.id).map((a) => a.deltagare_id)
    const ratt = data.uppslag.ratter.get(rad.ratt_id)
    if (!(await atgarder.onTaBort(rad))) return
    setBorttagen({ rad, atare, namn: ratt ? kortnamn(ratt, data.uppslag.pasar) : 'Rätten' })
  }
  async function angra() {
    if (!borttagen) return
    setAterstaller(true)
    const ok = await onAterstall(borttagen.rad, borttagen.atare)
    setAterstaller(false)
    if (ok) {
      setBorttagen(null)
      // Ångra försvinner, så fokus går till dagvyn eller bladet.
      document.querySelector<HTMLElement>('dialog[open]')?.focus()
    }
  }
  // Knappen Ta bort försvinner med rätten, så fokus går till Ångra.
  const senastBorttagen = useRef<string | null>(null)
  useEffect(() => {
    if (borttagen && senastBorttagen.current !== borttagen.rad.id) document.querySelector<HTMLElement>('dialog[open] [data-angra] button')?.focus()
    senastBorttagen.current = borttagen?.rad.id ?? null
  }, [borttagen])
  const angraRad = borttagen && (
    <div data-angra>
      <Angra namn={borttagen.namn} onAngra={angra} sparar={aterstaller} />
    </div>
  )
  const meddelande = borttagen ? `${borttagen.namn} togs bort.` : ''
  const kolumnAtgarder: Maltidsatgarder = { ...atgarder, onTaBort: (rad) => void taBort(rad) }

  // Fokus tillbaka till rutan man öppnade från, eller till dagens första ruta. Från bandet går fokus till Hela turen.
  const tillTuren = useRef(false)
  const aterfokus = () => {
    if (tillTuren.current) {
      tillTuren.current = false
      return document.getElementById('hela-turen')?.closest('section')?.querySelector<HTMLElement>('button') ?? null
    }
    return oppen ? document.getElementById(maltidsrutaId(oppen.dag.dag, oppen.maltid ?? 'frukost')) : null
  }

  // Personfiltret, när turen har fler än en person.
  const flera = data.personer.length > 1
  function valjPerson(id: string | null) {
    const p = new URLSearchParams(sok)
    p.delete('min')
    if (id) p.set('visa', id)
    else p.delete('visa')
    setSok(p, { replace: true, state })
  }
  const filter = flera && (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
      <Personfilter personer={data.personer} farger={data.farger} jag={jag} vald={data.visa} onValj={valjPerson} />
    </div>
  )

  if (!dator) {
    const band = turband && <HelaTurenBand band={turband} data={data} onOppna={() => andraSok('dag', 'turen')} />
    const blad = oppen?.maltid ? { dag: oppen.dag, maltid: oppen.maltid } : null
    const fore = blad && grannmaltid(dagar, blad.dag.dag, blad.maltid, -1)
    const efter = blad && grannmaltid(dagar, blad.dag.dag, blad.maltid, 1)
    return (
      <>
        <div className="space-y-4">
          {filter}
          <Mobildag
            dagar={dagar}
            dag={valdDag}
            data={data}
            datum={datum}
            turen={helaTuren && { vald: !oppen && sok.get('dag') === 'turen', onValj: () => andraSok('dag', 'turen'), innehall: helaTuren(true) }}
            onDag={(d) => andraSok('dag', String(d.dag))}
            onOppna={(d, maltid) => oppnaDag(rutnyckel(d.dag, maltid))}
            onSnabbLagg={(d, maltid) => atgarder.onLaggTill(d, maltid)}
            band={band}
          />
        </div>
        {blad && (
          <Panel
            etikett={`${maltidsnamn(blad.maltid)} ${blad.dag.namn.toLowerCase()}`}
            onStang={stang}
            aterfokus={aterfokus}
            rubrik={
              <div>
                <p className="text-sm text-muted-foreground">{[blad.dag.namn, datum(blad.dag)].filter(Boolean).join(', ')}</p>
                <h2 id="oppen-maltid" tabIndex={-1} className="text-2xl outline-none">
                  {maltidsnamn(blad.maltid)}
                </h2>
              </div>
            }
            fot={
              <div className="space-y-3">
                {angraRad}
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" aria-disabled={!fore || undefined} onClick={() => fore && bytDag(fore.dag, fore.maltid)} className={cn(!fore && 'cursor-default opacity-50 hover:bg-card')}>
                    <ChevronLeft className="size-4" aria-hidden />
                    {fore && <span className="sr-only">Föregående måltid: </span>}
                    {fore ? maltidsnamn(fore.maltid) : 'Första måltiden'}
                  </Button>
                  <Button variant="outline" aria-disabled={!efter || undefined} onClick={() => efter && bytDag(efter.dag, efter.maltid)} className={cn(!efter && 'cursor-default opacity-50 hover:bg-card')}>
                    {efter && <span className="sr-only">Nästa måltid: </span>}
                    {efter ? maltidsnamn(efter.maltid) : 'Sista måltiden'}
                    <ChevronRight className="size-4" aria-hidden />
                  </Button>
                </div>
              </div>
            }
          >
            <p role="status" className="sr-only">
              {meddelande}
            </p>
            <Maltidskolumn
              utanRubrik
              dag={blad.dag}
              maltid={blad.maltid}
              data={data}
              perPortion={perPortion}
              ingredienser={ingredienser}
              atgarder={kolumnAtgarder}
              utfalld={utfalld}
              markerad={markerad?.nyckel ?? null}
              onUtfall={vaxla}
            />
          </Panel>
        )}
      </>
    )
  }

  const rutnat = {
    data,
    datum,
    oppen: oppen?.maltid ? { dag: oppen.dag, maltid: oppen.maltid } : null,
    onOppna: (d: Matdag, maltid: Maltid) => oppnaDag(rutnyckel(d.dag, maltid)),
    onDagen: (d: Matdag) => oppnaDag(dagtext(d.dag)),
    onSnabbLagg: (d: Matdag, maltid: Maltid) => atgarder.onLaggTill(d, maltid),
  }
  const antalReserv = new Set(data.maltider.filter((m) => reserv.some((d) => d.dag === m.dag) && data.uppslag.ratter.has(m.ratt_id)).map((m) => `${m.dag}:${m.maltid}`)).size
  return (
    <div className="space-y-4">
      {filter}
      <Matrutnat dagar={vandring} {...rutnat} />
      {helaTuren?.(false)}
      {reserv.length > 0 && (
        <details open={reservOppen || !!oppen?.dag.reserv} onToggle={(e) => setReservOppen(e.currentTarget.open)} className="group rounded-ruta border border-dashed border-reserv-linje bg-reserv-soft">
          <summary className="flex min-h-14 cursor-pointer items-center gap-4 rounded-ruta px-4 py-2 transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
            <span className="shrink-0 font-heading text-lg font-semibold">{reserv.length === 1 ? 'Reservdag' : 'Reservdagar'}</span>
            <span className="min-w-0 flex-1 text-sm text-muted-foreground">
              {antalReserv === 0 ? 'Tom.' : antalReserv === 1 ? '1 måltid planerad.' : `${antalReserv} måltider planerade.`} {RESERVTEXT}
            </span>
            <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="border-t border-border p-4">
            <Matrutnat dagar={reserv} {...rutnat} rubriker={false} />
          </div>
        </details>
      )}
      {oppen && (
        <Dagvy
          dagar={dagar}
          dag={oppen.dag}
          maltid={oppen.maltid}
          data={data}
          datum={datum}
          perPortion={perPortion}
          ingredienser={ingredienser}
          atgarder={kolumnAtgarder}
          utfalld={utfalld}
          markerad={markerad?.nyckel ?? null}
          onUtfall={vaxla}
          fot={angraRad || undefined}
          band={
            turband && (
              <HelaTurenBand
                band={turband}
                data={data}
                onOppna={() => {
                  // Dagvyn stängs, och fokus och sidan går till Hela turen under dagarna.
                  tillTuren.current = true
                  stang()
                }}
              />
            )
          }
          energi={energi(oppen.dag)}
          meddelande={meddelande}
          aterfokus={aterfokus}
          onByt={(d) => bytDag(d)}
          onStang={stang}
        />
      )}
    </div>
  )
}
