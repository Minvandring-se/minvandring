import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { Dagbyte, Dagmaltider, Dagpanel } from '@/moduler/mat/komponenter/Dagpanel'
import { Dagoversikt } from '@/moduler/mat/komponenter/Dagoversikt'
import { Dagvy } from '@/moduler/mat/komponenter/Dagvy'
import { Maltidsinnehall, type Maltidsatgarder } from '@/moduler/mat/komponenter/Maltidsinnehall'
import type { Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { Matrutnat } from '@/moduler/mat/komponenter/Matrutnat'
import { Button } from '@/components/ui/button'
import { Delval } from '@/components/ui/delval'
import { textknappStil } from '@/components/ui/knappStil'
import { Panel } from '@/components/ui/panel'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { useMinBredd } from '@/hooks/useMinBredd'
import { MALTIDER, maltidsrutaId, type Matdag, type Naring } from '@/moduler/mat/logik/mat'
import { dagsstatus, dagtext, grannmaltid, RESERVTEXT, rutnyckel, tolkaDagtext, tolkaRutnyckel } from '@/moduler/mat/logik/matsedel'
import type { Maltid } from '@/lib/typer'
import { cn } from '@/lib/utils'

const maltidsnamn = (maltid: Maltid) => MALTIDER.find((m) => m.nyckel === maltid)!.etikett

/**
 * Matsedeln: ett rutnät med dagar och måltider på dator och en dag i taget i mobil. Den öppna måltiden står i adressen
 * (?ruta=2-lunch). Från 1440 px ligger dagen bredvid rutnätet, på mindre skärmar öppnas den i en panel från höger, och i
 * mobil ett blad med bara måltiden. Den visade dagen i mobil är ?dag=, och ?min=1 visar bara den egna maten.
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
}: {
  dagar: readonly Matdag[]
  data: Matsedelsdata
  datum: (dag: Matdag) => string | null
  /** Den inloggades rad i turen. */
  jag: string | null
  /** Rätten som statusraden ledde till. Den markeras i den öppnade måltiden. */
  markerad?: { rattId: string; n: number } | null
  perPortion: ReadonlyMap<string, Naring>
  ingredienser: ReadonlyMap<string, readonly string[]>
  atgarder: Maltidsatgarder
}) {
  const dator = useMinBredd(64)
  const bredvid = useMinBredd(90)
  const [sok, setSok] = useSearchParams()
  const { state } = useLocation()
  const detalj = useDetaljParam('ruta')
  const dagen = useDetaljParam('dagen')
  const helDag = dator ? tolkaDagtext(dagen.id, dagar) : null
  const oppen = tolkaRutnyckel(detalj.id, dagar)
  const vandring = dagar.filter((d) => !d.reserv)
  const reserv = dagar.filter((d) => d.reserv)
  const [reservOppen, setReservOppen] = useState(false)

  // Dagen i mobil: den öppna måltidens, den i adressen, annars den första där något saknas.
  const valdDag = oppen?.dag ?? dagar.find((d) => String(d.dag) === sok.get('dag')) ?? vandring.find((d) => !dagsstatus(d, data).klar) ?? dagar[0]

  function andraSok(namn: string, varde: string | null) {
    const p = new URLSearchParams(sok)
    if (varde === null) p.delete(namn)
    else p.set(namn, varde)
    setSok(p, { replace: true, state })
  }

  function oppna(dag: Matdag, maltid: Maltid) {
    const nyckel = rutnyckel(dag.dag, maltid)
    if (detalj.id === nyckel) detalj.stang()
    else if (detalj.id) detalj.byt(nyckel)
    else detalj.oppna(nyckel)
  }
  const byt = (dag: Matdag, maltid: Maltid) => detalj.byt(rutnyckel(dag.dag, maltid))

  // När panelen bredvid stängs försvinner knappen som hade fokus, och då går fokus tillbaka till rutan.
  const senast = useRef<string | null>(null)
  const oppenId = oppen && maltidsrutaId(oppen.dag.dag, oppen.maltid)
  useEffect(() => {
    if (!oppenId && senast.current && document.activeElement === document.body) document.getElementById(senast.current)?.focus()
    senast.current = oppenId
  }, [oppenId])

  // Hela gruppen eller bara den egna maten, och en rad som säger att bara ens egen mat visas.
  const filter = jag && data.personer.length > 1 && (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <Delval
        etikett="Visa"
        delar={[
          { nyckel: 'alla', namn: 'Hela gruppen' },
          { nyckel: 'min', namn: 'Bara min mat' },
        ]}
        vald={data.baraMin ? 'min' : 'alla'}
        onValj={(v) => andraSok('min', v === 'min' ? '1' : null)}
        className="w-full sm:w-80"
      />
      {/* Finns alltid, så att skärmläsare säger till när bara ens egen mat visas. */}
      <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground" role="status">
        {data.baraMin && (
          <>
            Visar bara din mat.
            <button type="button" onClick={() => andraSok('min', null)} className={textknappStil}>
              Visa hela gruppen
            </button>
          </>
        )}
      </p>
    </div>
  )
  const innehall = oppen && (
    <Maltidsinnehall key={rutnyckel(oppen.dag.dag, oppen.maltid)} markerad={markerad} dag={oppen.dag} maltid={oppen.maltid} data={data} perPortion={perPortion} ingredienser={ingredienser} atgarder={atgarder} />
  )
  // Fokus tillbaka till måltiden som visas sist, också när man har bläddrat.
  const aterfokus = () => (oppenId ? document.getElementById(oppenId) : null)

  if (!dator) {
    const fore = oppen && grannmaltid(dagar, oppen.dag.dag, oppen.maltid, -1)
    const efter = oppen && grannmaltid(dagar, oppen.dag.dag, oppen.maltid, 1)
    return (
      <>
        <div className="space-y-4">
          {filter}
          <Dagvy dagar={dagar} dag={valdDag} data={data} datum={datum} onDag={(d) => andraSok('dag', String(d.dag))} onOppna={oppna} />
        </div>
        {oppen && (
          <Panel
            etikett={`${maltidsnamn(oppen.maltid)} ${oppen.dag.namn.toLowerCase()}`}
            onStang={detalj.stang}
            aterfokus={aterfokus}
            rubrik={
              <div>
                <p className="text-sm text-muted-foreground">{[oppen.dag.namn, datum(oppen.dag)].filter(Boolean).join(', ')}</p>
                <h2 id="oppen-maltid" tabIndex={-1} className="text-2xl outline-none">
                  {maltidsnamn(oppen.maltid)}
                </h2>
              </div>
            }
            fot={
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" disabled={!fore} onClick={() => fore && byt(fore.dag, fore.maltid)}>
                  <ChevronLeft className="size-4" aria-hidden />
                  {fore && <span className="sr-only">Föregående måltid: </span>}
                  {fore ? maltidsnamn(fore.maltid) : 'Första måltiden'}
                </Button>
                <Button variant="outline" disabled={!efter} onClick={() => efter && byt(efter.dag, efter.maltid)}>
                  {efter && <span className="sr-only">Nästa måltid: </span>}
                  {efter ? maltidsnamn(efter.maltid) : 'Sista måltiden'}
                  <ChevronRight className="size-4" aria-hidden />
                </Button>
              </div>
            }
          >
            {innehall}
          </Panel>
        )}
      </>
    )
  }

  const rutnat = { data, datum, oppen, onOppna: oppna, onDagen: (d: Matdag) => dagen.oppna(dagtext(d.dag)) }
  const antalReserv = new Set(data.maltider.filter((m) => reserv.some((d) => d.dag === m.dag) && data.uppslag.ratter.has(m.ratt_id)).map((m) => `${m.dag}:${m.maltid}`)).size
  return (
    <div className={cn('grid items-start gap-5', oppen && bredvid && 'grid-cols-[minmax(0,1fr)_20rem]')}>
      <div className="min-w-0 space-y-4">
        {filter}
        <Matrutnat dagar={vandring} {...rutnat} />
        {reserv.length > 0 && (
          <details
            open={reservOppen || !!oppen?.dag.reserv}
            onToggle={(e) => setReservOppen(e.currentTarget.open)}
            className="group rounded-ruta border border-border bg-card"
          >
            <summary className="flex min-h-14 cursor-pointer items-center gap-4 rounded-ruta px-4 py-2 transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
              <span className="shrink-0 font-heading text-lg font-semibold">{reserv.length === 1 ? 'Reservdag' : 'Reservdagar'}</span>
              <span className="min-w-0 flex-1 text-sm text-muted-foreground">
                {antalReserv === 0 ? 'Inget planerat.' : antalReserv === 1 ? '1 måltid planerad.' : `${antalReserv} måltider planerade.`} {RESERVTEXT}
              </span>
              <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <div className="border-t border-border p-4">
              <Matrutnat dagar={reserv} {...rutnat} rubriker={false} />
            </div>
          </details>
        )}
      </div>
      {helDag && (
        <Dagoversikt
          dagar={dagar}
          dag={helDag}
          data={data}
          datum={datum(helDag)}
          perPortion={perPortion}
          ingredienser={ingredienser}
          atgarder={atgarder}
          onByt={(d) => dagen.byt(dagtext(d.dag))}
          onStang={dagen.stang}
        />
      )}
      {oppen && bredvid && (
        <Dagpanel dagar={dagar} oppen={oppen} data={data} datum={datum(oppen.dag)} onByt={byt} onStang={detalj.stang}>
          {innehall}
        </Dagpanel>
      )}
      {oppen && !bredvid && (
        <Panel
          etikett={`${oppen.dag.namn}, måltiderna`}
          onStang={detalj.stang}
          aterfokus={aterfokus}
          rubrik={<Dagbyte dagar={dagar} oppen={oppen} datum={datum(oppen.dag)} onByt={byt} />}
        >
          <Dagmaltider oppen={oppen} data={data} onByt={byt}>
            {innehall}
          </Dagmaltider>
        </Panel>
      )}
    </div>
  )
}
