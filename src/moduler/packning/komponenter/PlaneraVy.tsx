import { ArrowDownUp, ChevronDown, ClipboardList, Plus } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { TomtLage } from '@/components/app/TomtLage'
import { Button } from '@/components/ui/button'
import { Segmentval } from '@/components/ui/segmentval'
import { Select } from '@/components/ui/select'
import { AlltidMedIPacklistan } from '@/moduler/packning/komponenter/AlltidMedIPacklistan'
import { BorjaMedTyngsta } from '@/moduler/packning/komponenter/BorjaMedTyngsta'
import { Kategoriband } from '@/moduler/packning/komponenter/Kategoriband'
import { MinListaInbjudan } from '@/moduler/packning/komponenter/MinLista'
import { Merrader, type Merrad } from '@/moduler/packning/komponenter/Merrader'
import { Packlistestart } from '@/moduler/packning/komponenter/Packlistestart'
import { Packrad } from '@/moduler/packning/komponenter/Packrad'
import { Packsummering } from '@/moduler/packning/komponenter/Packsummering'
import { Viktgrans } from '@/moduler/packning/komponenter/Viktgrans'
import { Viktuppgifter, type Matlage, type Personvikt } from '@/moduler/packning/komponenter/ViktPanel'
import { Saknasrad } from '@/moduler/packning/komponenter/Saknasrad'
import { PACKLISTRUBRIK_ID } from '@/moduler/packning/logik/radandring'
import type { AlltidMedSak } from '@/moduler/packning/logik/alltidMed'
import { kanFylla } from '@/moduler/packning/logik/byt'
import { antalstext, attPacka, bandvikt, behoverInte, borjaMed, filtrera, minaVal, perKategori, tolkaPackordning, tyngstForst, type Packfilter, type Packordning, type Saknas } from '@/moduler/packning/logik/packlista'
import type { DeltagareRad, PackradRad, PackstatusRad } from '@/lib/typer'
import { cn } from '@/lib/utils'

const FILTER: readonly { varde: Packfilter; namn: string; forklaring: string }[] = [
  { varde: 'min', namn: 'Mitt', forklaring: 'Det du själv bär' },
  { varde: 'gemensamt', namn: 'Gemensamt', forklaring: 'En person bär det åt gruppen' },
  { varde: 'alla', namn: 'Hela gruppen', forklaring: 'Allt i turen, och vem som bär det' },
]

/** Två kolumner från 48rem, med en tunn linje mellan. */
const KOLUMNER = 'gap-0 @3xl:columns-2 @3xl:[column-rule:1px_solid_var(--color-border)]'

/** Det som öppnas ovanpå packlistan. */
export type Packpanel = { typ: 'lagg-till' } | { typ: 'fran-mall' } | { typ: 'spara-mall' } | { typ: 'packlistor' } | { typ: 'min-lista' }

/** Planera: startvikten, packlistan med vem som tar med vad, och raderna som öppnar resten (Merrader). */
export function PlaneraVy({
  rader,
  status,
  deltagare,
  namn,
  mittId,
  kanAndra,
  utanNat,
  agare,
  turId,
  onBorjat,
  sparar,
  personvikter,
  egnaSaker,
  saknas,
  onTaMed,
  onOppnaRad,
  onVisaBehov,
  onVisaVikt,
  onSattGrans,
  bred,
  matinfo,
  merrader,
  ordning,
  onOrdning,
  onOppna,
}: {
  rader: readonly PackradRad[]
  status: ReadonlyMap<string, PackstatusRad>
  deltagare: readonly DeltagareRad[]
  namn: ReadonlyMap<string, string>
  mittId: string | null
  kanAndra: boolean
  utanNat: boolean
  /** Ägaren väljer packlistan som gruppen utgår från när listan är tom. */
  agare: boolean
  turId: string
  onBorjat: (fel: string | null) => Promise<void>
  sparar: boolean
  personvikter: readonly Personvikt[]
  egnaSaker: readonly AlltidMedSak[]
  saknas: Saknas | null
  onTaMed: (rad: PackradRad) => void
  onOppnaRad: (rad: PackradRad) => void
  onVisaBehov: () => void
  onVisaVikt: () => void
  onSattGrans: (id: string, kg: number | null) => Promise<boolean>
  /** Så bred skärm att vikterna får plats bredvid listan. */
  bred: boolean
  matinfo: { mat: Matlage; reservmat: boolean; utanBarare: readonly PackradRad[] }
  merrader: readonly Merrad[]
  ordning: Packordning
  onOrdning: (ordning: Packordning) => void
  onOppna: (panel: Packpanel) => void
}) {
  const [filter, setFilter] = useState<Packfilter>(mittId && deltagare.length > 1 ? 'min' : 'alla')
  // Ensam finns inget att filtrera på, och vikten är bara ens egen.
  const ensam = deltagare.length < 2
  const jag = personvikter.find((p) => p.jag)
  const visaVikt = rader.length > 0 && personvikter.length > 0
  // Räknaren för gruppens förslag hör till det egna.
  const val = filter === 'min' || ensam ? minaVal(rader, status, mittId) : null
  const synliga = filtrera(rader, filter, mittId, status)
  const behovsInte = filter === 'min' && mittId ? rader.filter((r) => behoverInte(r, status, mittId)) : []
  // Den som har gått med och inte har något eget i listan än kan lägga in sin egen packlista.
  const bjudInLista = !agare && mittId !== null && !utanNat && val?.valda === 0 && behovsInte.length === 0 && !rader.some((r) => r.bars_av === mittId)

  // Innan jag har valt något säger startvikten inget, så då står det vad man kan börja med. Finns någon vikt att visa, till
  // exempel de andras eller matens, står den kvar.
  const borja = utanNat || bjudInLista ? [] : borjaMed(rader, status, mittId)
  const baraBorja = borja.length > 0 && personvikter.every((p) => p.vikt.start === 0)

  const packrad = (r: PackradRad, className?: string) => (
    <Packrad key={r.id} rad={r} mittId={mittId} status={status} namn={namn} bararMitt={filter === 'min'} kanFyllas={kanFylla(r, mittId, kanAndra)} onOppna={() => onOppnaRad(r)} className={className} />
  )

  const laggTill = kanAndra && mittId && (
    <Button className="shrink-0 max-sm:px-4" onClick={() => onOppna({ typ: 'lagg-till' })}>
      <Plus className="size-4" aria-hidden />
      <span>
        Lägg till<span className="max-sm:sr-only"> utrustning</span>
      </span>
    </Button>
  )

  // Bara i ens egen vy: sakerna läses från profilen och kopieras aldrig till packlistan, som alla ser.
  const alltidMed = mittId && egnaSaker.length > 0 && (filter === 'min' || ensam || rader.length === 0) && <AlltidMedIPacklistan saker={egnaSaker} />
  const iKolumnerna = synliga.length > 0 && ordning === 'kategori'

  return (
    <>
      {/* På breda skärmar står vikten bredvid listan, och Lägg till på listans egen rad. */}
      {borja.length > 0 && !bred && (
        <section aria-label="Börja med det tyngsta" className="rounded-yta border border-border bg-card p-4 sm:px-6">
          <BorjaMedTyngsta rader={borja} onOppna={onOppnaRad} />
        </section>
      )}
      {rader.length > 0 && !bred && (
        <div className="flex items-center justify-between gap-3">
          {visaVikt && !baraBorja ? <Packsummering person={personvikter[0]} mat={matinfo.mat} onOppna={onVisaVikt} /> : <span />}
          {laggTill}
        </div>
      )}
      {rader.length > 0 && !bred && jag && (jag.grans != null || jag.kanSattaGrans) && (
        <section aria-label="Din maxvikt" className="rounded-yta border border-border bg-card px-4 py-2 sm:px-6">
          <Viktgrans person={jag} ofullstandig={jag.vikt.saknas > 0 || matinfo.mat !== 'klar'} onSatt={onSattGrans} />
        </section>
      )}

      <div className={cn('flex items-start gap-5', bred && '3xl:gap-6')}>
        <div className="min-w-0 flex-1 space-y-4 sm:space-y-5">
          <section aria-label="Packlistan" className="@container overflow-hidden rounded-yta border border-border bg-card">
            <h2 id={PACKLISTRUBRIK_ID} tabIndex={-1} className="sr-only">
              Packlistan
            </h2>
            {rader.length > 0 && (
              <div className="space-y-1 px-3 pt-3 pb-2 sm:px-6 sm:pt-4">
                {(!ensam || (bred && laggTill)) && (
                  <div className="flex flex-wrap items-center gap-3">
                    {!ensam && (
                      <Segmentval
                        aria-label="Visa"
                        className="min-w-72 flex-1"
                        segment={FILTER.filter((f) => f.varde !== 'min' || mittId)}
                        vald={filter}
                        onValj={setFilter}
                      />
                    )}
                    {bred && laggTill}
                  </div>
                )}
                <Listinfo text={ensam ? antalstext(rader.length, mittId ? attPacka(rader, mittId, status).length : rader.length, egnaSaker.length) : FILTER.find((f) => f.varde === filter)!.forklaring} val={val}>
                  {rader.length > 1 && <Ordningsval ordning={ordning} onOrdning={onOrdning} />}
                </Listinfo>
              </div>
            )}

            {bjudInLista && <MinListaInbjudan onOppna={() => onOppna({ typ: 'min-lista' })} />}

            {saknas && !bjudInLista && <Saknasrad saknas={saknas} kanTaMed={mittId !== null} kanFyllas={(r) => kanFylla(r, mittId, kanAndra)} sparar={sparar} onTaMed={onTaMed} onValj={onOppnaRad} onVisa={onVisaBehov} />}

            {rader.length === 0 && agare && laggTill ? (
              <Packlistestart turId={turId} mittId={mittId} flera={!ensam} onKlar={onBorjat} onTom={() => onOppna({ typ: 'lagg-till' })} />
            ) : rader.length === 0 ? (
              <div className="space-y-4 p-4 sm:p-6">
                <TomtLage kompakt text={kanAndra && mittId ? 'Packlistan är tom. Lägg till utrustning ur ditt förråd. Den som äger turen kan välja en packlista som hela gruppen utgår från.' : 'Packlistan är tom än så länge.'} />
                {laggTill && (
                  <div className="flex flex-wrap gap-2">
                    {laggTill}
                    <Button variant="outline" onClick={() => onOppna({ typ: 'fran-mall' })}>
                      <ClipboardList className="size-4" aria-hidden />
                      Från packlista
                    </Button>
                  </div>
                )}
              </div>
            ) : synliga.length === 0 ? (
              <div className="p-4 sm:p-6">
                <TomtLage kompakt text={filter === 'gemensamt' ? 'Inget gemensamt än.' : 'Du har inget i packlistan än.'} />
              </div>
            ) : ordning === 'tyngst' ? (
              // En enda ordning, så på breda skärmar läser man ner i den första kolumnen och sedan den andra.
              <ul className={cn('border-t border-border', KOLUMNER)}>{tyngstForst(synliga, status, mittId).map((r) => packrad(r, 'break-inside-avoid border-b border-border px-4 sm:px-6'))}</ul>
            ) : (
              // Två kolumner på breda skärmar, så att raderna inte blir för långa. En kategori delas aldrig mellan dem.
              <div className={KOLUMNER}>
                {perKategori(synliga).map((k) => (
                  <div key={k.nyckel} className="break-inside-avoid">
                    <Kategoriband hoger={bandvikt(k.rader, status, mittId)}>
                      {k.etikett}
                    </Kategoriband>
                    <ul className="mx-4 divide-y divide-border sm:mx-6">{k.rader.map((r) => packrad(r))}</ul>
                  </div>
                ))}
                {alltidMed}
              </div>
            )}

            {!iKolumnerna && alltidMed}

            {behovsInte.length > 0 && (
              <details className="group border-t border-border">
                <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 px-4 text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-6 [&::-webkit-details-marker]:hidden">
                  Behövs inte för dig ({behovsInte.length})
                  <ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <ul className="mx-4 divide-y divide-border sm:mx-6">{behovsInte.map((r) => packrad(r))}</ul>
              </details>
            )}
          </section>

          <Merrader rader={merrader} />
        </div>

        {visaVikt && bred && (
          <aside aria-label="Startvikt" className="sticky top-[4.75rem] max-h-[calc(100dvh-6rem)] w-72 shrink-0 tunn-scroll overflow-y-auto rounded-yta border border-border bg-card p-5">
            <h2 className={baraBorja ? 'sr-only' : 'pb-3 text-xl'}>Startvikt</h2>
            <div className="space-y-5">
              {borja.length > 0 && <BorjaMedTyngsta rader={borja} onOppna={onOppnaRad} />}
              {!baraBorja && <Viktuppgifter personer={personvikter} {...matinfo} onOppnaRad={onOppnaRad} onSattGrans={onSattGrans} />}
            </div>
          </aside>
        )}
      </div>
    </>
  )
}

/** Vad man tittar på, i det egna hur många av gruppens förslag man har valt sin sak på, och sorteringen. */
function Listinfo({ text, val, children }: { text: string; val: { valda: number; totalt: number } | null; children: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center gap-2 pl-1">
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="flex flex-wrap justify-between gap-x-3 text-sm">
          <span className="text-muted-foreground">{text}</span>
          {val && <span className="font-medium tabular-nums">{val.valda === val.totalt ? 'Allt är valt' : `${val.valda} av ${val.totalt} valda`}</span>}
        </p>
        {val && val.valda < val.totalt && (
          <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${(100 * val.valda) / val.totalt}%` }} />
          </div>
        )}
      </div>
      {children}
    </div>
  )
}

/** Sorteringen. I mobil en ikon som öppnar telefonens egen väljare, som i Mitt förråd. */
function Ordningsval({ ordning, onOrdning }: { ordning: Packordning; onOrdning: (ordning: Packordning) => void }) {
  const id = useId()
  return (
    <div className="relative shrink-0">
      <label htmlFor={id} className="sr-only">
        Sortera
      </label>
      <ArrowDownUp className="pointer-events-none absolute top-1/2 left-1/2 size-4 -translate-1/2 sm:hidden" aria-hidden />
      <Select
        id={id}
        className="max-sm:w-11 max-sm:border-transparent max-sm:bg-transparent max-sm:appearance-none max-sm:px-0 max-sm:text-transparent sm:w-auto"
        value={ordning}
        onChange={(e) => onOrdning(tolkaPackordning(e.target.value))}
      >
        <option value="kategori" className="text-foreground">
          Efter kategori
        </option>
        <option value="tyngst" className="text-foreground">
          Tyngst först
        </option>
      </Select>
    </div>
  )
}
