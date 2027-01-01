import { House, Plus, Printer } from 'lucide-react'
import { Ikon } from '@/components/ikoner/Ikon'
import { useId, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { TomtLage } from '@/components/app/TomtLage'
import type { Person } from '@/moduler/mat/komponenter/RadPanel'
import { Avbockning } from '@/components/ui/avbockning'
import { Bricka } from '@/components/ui/bricka'
import { knappStil, textlankStil } from '@/components/ui/knappStil'
import { Sektion } from '@/components/ui/sektion'
import { Select } from '@/components/ui/select'
import { Valchips } from '@/components/ui/valchips'
import { AVDELNINGAR, avdelningFor } from '@/moduler/mat/logik/handla'
import { platsText, type Barrad } from '@/moduler/mat/logik/mat'
import { avdelningsgrupper, delaKlara, hemifranText, inkopsraknare, kopradtext, type Handlarad, type Onodigt } from '@/moduler/mat/logik/handlingslista'
import { bokadText, hemma, jamforDatum, ledigaHemma, manadOchAr, senasteDatum, utgangPerPase } from '@/moduler/mat/logik/skafferi'
import { lokaltDatum } from '@/moduler/turer'
import type { Skafferirad } from '@/lib/typer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Varupanel, type Varuandring } from '@/moduler/mat/komponenter/Varupanel'
import { cn, listbredd } from '@/lib/utils'

/**
 * Inköpslistan efter butiksavdelning: en rad per vara eller påse och köpare, med mängden nära namnet ("Köp 15 påsar
 * Krispig granola") och vem som köper till höger. Var och en köper det hen bär. Det ingen bär har länkar till rätterna,
 * där man väljer vem som bär.
 * Ägare och redigerare bockar av åt alla och väljer avdelning för varorna. Var och en, även en läsare, bockar av sitt
 * eget. Det man har hemma i sitt skafferi räknas bara av på ens egna rader, eftersom skafferiet är privat.
 *
 * Ägare och redigerare lägger till varor för hand överst (batterier, tändstickor). Ett tryck på vem som köper öppnar
 * varan, där man väljer att någon tar med den hemifrån, och för en vara för hand namn, mängd och köpare. Det som är
 * köpt eller tas med hemifrån ligger ihopfällt längst ner.
 */
export function Inkopslista({
  rader,
  personer,
  farger,
  kanAndra,
  mittDeltagareId,
  skafferi,
  bokade = new Map(),
  avresa = null,
  utskrift,
  onodiga = [],
  utanBarare = [],
  onValjBarare,
  onBocka,
  onAndra,
  onLaggTill,
  onTaBortHand,
  onTaBortKop,
  onAvdelning,
}: {
  rader: readonly Handlarad[]
  personer: readonly Person[]
  farger: ReadonlyMap<string, string>
  kanAndra: boolean
  /** Den inloggades rad i turen. */
  mittDeltagareId: string | null
  /** Ens eget skafferi. */
  skafferi: readonly Skafferirad[]
  /** Påsar hemma som går till turer före den här. */
  bokade?: ReadonlyMap<string, number>
  /** Turens första dag. Bäst före jämförs med den, eller med i dag när turen saknar datum. */
  avresa?: string | null
  /** Adressen till utskriften. */
  utskrift: string
  /** Det som är köpt men inte behövs längre. */
  onodiga?: readonly Onodigt[]
  /** Rätterna som ingen bär, med en länk till den första platsen där de äts. */
  utanBarare?: readonly Barrad[]
  /** Öppnar rätten i matsedeln, där man väljer vem som bär. */
  onValjBarare?: (rad: Barrad) => void
  onBocka: (rad: Handlarad, klart: boolean) => Promise<boolean>
  /** Sparar det man har valt i varans panel: vem som tar med den hemifrån och, för en vara för hand, resten. */
  onAndra?: (rad: Handlarad, andring: Varuandring) => Promise<boolean>
  /** Lägger till en vara för hand. Bara ägare och redigerare. */
  onLaggTill?: (vara: { namn: string; mangd: string | null; avdelning: string; kopare: string | null }) => Promise<boolean>
  /** Tar bort en vara för hand. Bara ägare och redigerare. */
  onTaBortHand?: (id: string) => Promise<boolean>
  /** Tar bort bocken för något som inte behövs längre. */
  onTaBortKop?: (k: Onodigt) => Promise<boolean>
  onAvdelning: (varaId: string, avdelning: string | null) => Promise<boolean>
}) {
  const [bara, setBara] = useState<'alla' | 'mitt'>('alla')
  const [andraAvdelning, setAndraAvdelning] = useState(false)
  const [fel, setFel] = useState(false)
  const [oppen, setOppen] = useState<string | null>(null)
  // Det som just bockades av ligger kvar en stund, så att man ser bocken innan raden flyttar till Köpt och hemifrån.
  const [nyss, setNyss] = useState<ReadonlySet<string>>(new Set())
  // Mina inköp: det jag köper och det jag tar med hemifrån.
  const visade = bara === 'mitt' && mittDeltagareId ? rader.filter((r) => r.kopare === mittDeltagareId || r.hemifranAv === mittDeltagareId) : rader
  const { kvar, klara: avklarade } = delaKlara(visade, (r) => nyss.has(r.nyckel))
  const ordning = personer.map((p) => p.id)
  const grupper = avdelningsgrupper(kvar, ordning)
  const klaraGrupper = avdelningsgrupper(avklarade, ordning)
  const oppnad = oppen ? rader.find((r) => r.nyckel === oppen) : undefined
  // Räknaren följer det som visas, så att Mina inköp räknar de egna raderna.
  const { klara, totalt } = inkopsraknare(visade)
  const namnFor = (id: string) => personer.find((p) => p.id === id)?.namn ?? 'En tidigare deltagare'

  const idag = lokaltDatum()
  // En påse räknas som hemma om bäst före är på eller efter turens första dag, eller saknas.
  const iSkafferiet = ledigaHemma(hemma(skafferi, jamforDatum(avresa, idag)), bokade)
  const utgangen = utgangPerPase(skafferi, avresa, idag)
  /** Det ens eget skafferi säger om en påse man själv köper: hur många man har hemma, bokade och bäst före. */
  const skafferiFor = (r: Handlarad): Skafferiinfo | null => {
    if (r.typ !== 'pase' || !r.matproduktId || !mittDeltagareId || r.kopare !== mittDeltagareId) return null
    // Med flera datum hemma gäller det senaste, som i utgangPerPase.
    const bastFore = senasteDatum(skafferi.filter((s) => s.matprodukt_id === r.matproduktId))
    const utgang = utgangen.get(r.matproduktId)
    return {
      hemma: iSkafferiet.get(r.matproduktId) ?? 0,
      bokat: bokadText(bokade.get(r.matproduktId) ?? 0),
      bastFore: bastFore && utgang ? `${utgang === 'gatt_ut' ? 'Har gått ut' : 'Går ut före turen'} (bäst före ${manadOchAr(bastFore)})` : null,
    }
  }

  async function gor(fn: () => Promise<boolean>) {
    const ok = await fn()
    setFel(!ok)
    return ok
  }

  async function bocka(r: Handlarad, klart: boolean) {
    const slapp = () => setNyss((n) => new Set([...n].filter((x) => x !== r.nyckel)))
    if (klart) setNyss((n) => new Set(n).add(r.nyckel))
    else slapp()
    const ok = await gor(() => onBocka(r, klart))
    if (klart) setTimeout(slapp, ok ? KVAR_MS : 0)
  }

  /** Ägare och redigerare öppnar alla rader, var och en sina egna. */
  // En vara ur en rätt behöver en köpare, eftersom bocken med vem som tar med den hör till köparen.
  const kanOppna = (r: Handlarad) => !!onAndra && (r.typ === 'hand' || r.kopare !== null) && (kanAndra || (r.kopare !== null && r.kopare === mittDeltagareId))

  const radFor = (r: Handlarad) => (
    <Rad
      key={r.nyckel}
      rad={nyss.has(r.nyckel) ? { ...r, klart: true } : r}
      kanBocka={r.kopare !== null && !r.hemifran && (kanAndra || r.kopare === mittDeltagareId)}
      kopare={bara === 'alla' ? (r.kopare === null ? null : r.kopare === mittDeltagareId ? 'Du' : namnFor(r.kopare)) : undefined}
      kopareFarg={r.kopare ? farger.get(r.kopare) : undefined}
      vem={r.kopare === mittDeltagareId ? 'du' : r.kopare ? namnFor(r.kopare) : 'någon'}
      tarMed={r.hemifranAv ? (r.hemifranAv === mittDeltagareId ? 'du' : namnFor(r.hemifranAv)) : null}
      hemifran={r.hemifran ? hemifranText(r.hemifranAv, r.hemifranAv === mittDeltagareId ? 'Du' : r.hemifranAv ? namnFor(r.hemifranAv) : null) : null}
      skafferi={skafferiFor(r)}
      andraAvdelning={andraAvdelning && kanAndra && r.typ === 'vara'}
      onOppna={kanOppna(r) ? () => setOppen(r.nyckel) : undefined}
      onBocka={(klart) => void bocka(r, klart)}
      onAvdelning={(avd) => gor(() => onAvdelning(r.id, avd))}
    />
  )

  const avdelningar = (lista: typeof grupper) =>
    lista.map((g) => (
      <section key={g.avdelning} aria-label={AVDELNINGAR.find((x) => x.nyckel === g.avdelning)!.etikett} className="space-y-1">
        <h3 className="font-sans text-xs font-semibold tracking-wide text-muted-foreground uppercase">{AVDELNINGAR.find((x) => x.nyckel === g.avdelning)!.etikett}</h3>
        <ul className={cn('divide-y divide-border', listbredd)}>{g.rader.map(radFor)}</ul>
      </section>
    ))

  return (
    <Sektion rubrik="Inköpslista" ikon={<Ikon namn="inkopslista" storlek={28} className="text-primary" />} atgard={totalt > 0 && <span className="text-sm text-muted-foreground tabular-nums">{klara} av {totalt} klara</span>}>
      <div className="space-y-5">
        {kanAndra && onLaggTill && <LaggTillVara mittDeltagareId={mittDeltagareId} onLaggTill={(v) => gor(() => onLaggTill(v))} />}
        {rader.length === 0 ? (
          <TomtLage kompakt text={kanAndra && onLaggTill ? 'Listan fylls på när ni lägger rätter i matsedeln. Annat som ska köpas, till exempel batterier, lägger du till här ovanför.' : 'Listan fylls på när ni lägger rätter i matsedeln.'} />
        ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {mittDeltagareId && (
              <Valchips etikett="Visa inköpen för" alla="Hela gruppen" val={[{ nyckel: 'mitt', namn: 'Mina inköp' }]} vald={bara === 'mitt' ? 'mitt' : ''} onValj={(v) => setBara(v === 'mitt' ? 'mitt' : 'alla')} />
            )}
            <Link to={utskrift} className={cn(knappStil({ variant: 'outline' }), 'ml-auto')}>
              <Printer className="size-4" aria-hidden />
              Skriv ut
            </Link>
          </div>
          {kanAndra && (
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" checked={andraAvdelning} onChange={(e) => setAndraAvdelning(e.target.checked)} className="size-5 accent-primary" />
              Ändra butiksavdelning för varorna
            </label>
          )}
          {fel && (
            <p role="alert" className="text-sm text-destructive">
              Det gick inte att spara. Kontrollera uppkopplingen och försök igen.
            </p>
          )}
          {visade.length === 0 && <p className="text-muted-foreground">Du köper inget än. Välj dig själv under Vem bär i en rätt i matsedeln, så hamnar varorna i din lista.</p>}
          {visade.length > 0 && kvar.length === 0 && <p className="text-muted-foreground">Allt är köpt eller tas med hemifrån.</p>}
          {avdelningar(grupper)}
          {kvar.some((r) => r.kopare === null && r.typ !== 'hand') && (
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">
                Ingen köper det här än, eftersom ingen bär rätten. {onValjBarare && utanBarare.length > 0 ? 'Öppna rätten och välj vem som bär:' : 'Välj vem som bär i rätten i matsedeln.'}
              </p>
              {onValjBarare && utanBarare.length > 0 && (
                <ul className="flex flex-col">
                  {utanBarare.map((r) => (
                    <li key={r.nyckel}>
                      <button type="button" className={cn(textlankStil, 'text-left text-sm')} onClick={() => onValjBarare(r)}>
                        <span className="min-w-0 break-words">
                          {r.namn}, {platsText(r.platser[0]).toLowerCase()}
                          {r.platser.length > 1 && ` med flera`}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {avklarade.length > 0 && (
            <details className="group border-t border-border pt-2">
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 rounded-knapp font-medium transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                <span aria-hidden className="text-muted-foreground transition-transform group-open:rotate-90">›</span>
                Köpt och hemifrån ({avklarade.length})
              </summary>
              <div className="space-y-5 pt-2">{avdelningar(klaraGrupper)}</div>
            </details>
          )}
          {visade.some(kanOppna) && <p className="text-sm text-muted-foreground">Tryck på vem som köper för att ange att någon tar med varan hemifrån.</p>}
          {onodiga.length > 0 && (
            <div className="space-y-1 border-t border-border pt-4">
              <h3 className="text-base">Köpt men behövs inte längre</h3>
              <p className="text-sm text-muted-foreground">Rätten har tagits bort, eller någon annan bär den nu. Ta med det ändå, eller använd det till något annat.</p>
              <ul className={cn('divide-y divide-border', listbredd)}>
                {onodiga.map((k) => {
                  const namn = personer.find((p) => p.id === k.kopare)?.namn ?? 'Någon'
                  return (
                    <li key={k.nyckel} className="flex min-h-11 items-center justify-between gap-3 py-1">
                      <span className="min-w-0 break-words">
                        {k.namn}
                        <span className="block text-sm text-muted-foreground">
                          {k.kopare === mittDeltagareId ? 'Du' : namn} köpte {k.mangd ?? 'det'}
                        </span>
                      </span>
                      {onTaBortKop && (kanAndra || k.kopare === mittDeltagareId) && (
                        <Button variant="ghost" className="shrink-0 px-3 text-muted-foreground" onClick={() => gor(() => onTaBortKop(k))} aria-label={`Ta bort ${k.namn} från listan`}>
                          Ta bort
                        </Button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </>
        )}
      </div>
      {oppnad && onAndra && (
        <Varupanel
          rad={oppnad}
          rubrik={kopradtext(oppnad, null).rubrik}
          personer={personer}
          mittDeltagareId={mittDeltagareId}
          kanAndra={kanAndra}
          onSpara={(a) => onAndra(oppnad, a)}
          onTaBort={oppnad.typ === 'hand' && kanAndra && onTaBortHand ? () => onTaBortHand(oppnad.id) : undefined}
          onStang={() => setOppen(null)}
        />
      )}
    </Sektion>
  )
}

/** Lägg till en vara för hand: namn och mängd på en rad. Den som lägger till köper, och avdelningen gissas från namnet. */
function LaggTillVara({ mittDeltagareId, onLaggTill }: { mittDeltagareId: string | null; onLaggTill: (v: { namn: string; mangd: string | null; avdelning: string; kopare: string | null }) => Promise<boolean> }) {
  const id = useId()
  const [namn, setNamn] = useState('')
  const [mangd, setMangd] = useState('')
  const [sparar, setSparar] = useState(false)

  async function spara(e: FormEvent) {
    e.preventDefault()
    const n = namn.trim()
    if (!n) return
    setSparar(true)
    const ok = await onLaggTill({ namn: n.slice(0, 80), mangd: mangd.trim().slice(0, 40) || null, avdelning: avdelningFor(n, null), kopare: mittDeltagareId })
    setSparar(false)
    if (ok) {
      setNamn('')
      setMangd('')
    }
  }

  return (
    <form onSubmit={spara} className={cn('flex flex-wrap items-end gap-2', listbredd)}>
      <div className="min-w-0 flex-[3_1_10rem] space-y-1">
        <label htmlFor={`${id}-namn`} className="block text-sm font-medium">
          Lägg till vara
        </label>
        <Input id={`${id}-namn`} value={namn} maxLength={80} placeholder="Till exempel batterier" onChange={(e) => setNamn(e.target.value)} />
      </div>
      <div className="min-w-0 flex-[1_1_5rem] space-y-1">
        <label htmlFor={`${id}-mangd`} className="block text-sm font-medium">
          Mängd
        </label>
        <Input id={`${id}-mangd`} value={mangd} maxLength={40} placeholder="4 st" onChange={(e) => setMangd(e.target.value)} />
      </div>
      <Button type="submit" variant="outline" disabled={sparar || !namn.trim()} className="max-sm:w-full">
        <Plus className="size-4" aria-hidden />
        Lägg till
      </Button>
    </form>
  )
}

/** Så länge ligger en avbockad rad kvar innan den flyttar till Köpt och hemifrån. */
const KVAR_MS = 700

/** Det ens eget skafferi säger om en påse man själv köper. */
interface Skafferiinfo {
  hemma: number
  bokat: string | null
  bastFore: string | null
}

/**
 * En vara eller påse: den runda bocken, namnet med mängden ("Köp 15 påsar Krispig granola" eller "Ris, 400 g") och
 * förklaringen under, och till höger vem som köper. vem är "du" eller köparens namn, för texterna om köpet.
 */
function Rad({
  rad,
  kanBocka,
  kopare,
  kopareFarg,
  vem,
  tarMed,
  hemifran,
  skafferi,
  andraAvdelning,
  onOppna,
  onBocka,
  onAvdelning,
}: {
  rad: Handlarad
  kanBocka: boolean
  /** "Du", köparens namn, null när ingen köper, eller undefined när köparen inte visas (Mina inköp). */
  kopare?: string | null
  /** Köparens personfärg, för pricken i etiketten. */
  kopareFarg?: string
  vem: string
  /** "du" eller namnet på den som tar med raden hemifrån, även när mängden har ökat sedan dess. */
  tarMed: string | null
  /** "Ebba tar med hemifrån", när någon tar med raden hemifrån. */
  hemifran: string | null
  skafferi: Skafferiinfo | null
  andraAvdelning: boolean
  /** Öppnar varans panel. Saknas för den som inte får ändra raden. */
  onOppna?: () => void
  onBocka: (klart: boolean) => void
  onAvdelning: (avdelning: string | null) => void
}) {
  const id = useId()
  const text = kopradtext(rad, skafferi ? skafferi.hemma : null)
  // Märke och originalnamn under en påse med svenskt namn, och märket under en påse utan.
  const ursprung = rad.pase ? [rad.pase.marke, rad.pase.svenskt_namn && rad.pase.svenskt_namn.toLowerCase() !== rad.pase.namn.toLowerCase() ? rad.pase.namn : null].filter(Boolean).join(', ') : null
  const innehall = (
    <span className="min-w-0 flex-1 py-1.5">
      <span className={cn('block font-medium break-words transition-colors duration-300', rad.klart && !hemifran && 'text-muted-foreground')}>
        <span className="stryks" data-struken={(rad.klart && !hemifran) || undefined}>
          {text.rubrik}
        </span>
        {rad.klart && !kanBocka && !hemifran && <span className="sr-only">, köpt</span>}
      </span>
      {ursprung && <span className="block text-xs text-muted-foreground">{ursprung}</span>}
      {hemifran && <span className="block text-sm text-muted-foreground">{hemifran}</span>}
      {text.under && <span className="block text-sm text-muted-foreground tabular-nums">{text.under}</span>}
    </span>
  )
  const markering =
    kopare === undefined ? null : kopare === null ? (
      rad.hemifranAv ? null : (
        <span className="shrink-0 rounded-full border border-dashed border-accent px-2.5 py-0.5 text-xs font-medium text-accent-strong">Ingen köper än</span>
      )
    ) : (
      <Bricka className="shrink-0">
        {kopareFarg && <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: kopareFarg }} />}
        {kopare} köper
      </Bricka>
    )
  // Med en panel att öppna blir etiketten en knapp. Utan etikett (Mina inköp) står det Ändra.
  const etikett = onOppna ? (
    <button type="button" onClick={onOppna} className="flex min-h-11 shrink-0 items-center rounded-knapp px-1 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
      {markering ?? <span className="px-2 text-sm font-medium text-primary">Ändra</span>}
      <span className="sr-only">, ändra {rad.namn}</span>
    </button>
  ) : (
    markering
  )
  return (
    <li className="py-0.5">
      <div className="flex min-h-11 items-center gap-2">
        {hemifran ? (
          <p className="flex min-w-0 flex-1 items-center gap-3">
            <House className="size-6 shrink-0 text-primary" aria-hidden />
            {innehall}
          </p>
        ) : kanBocka ? (
          <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3">
            <Avbockning checked={rad.klart} onChange={(e) => onBocka(e.target.checked)} />
            {innehall}
          </label>
        ) : (
          <p className="flex min-w-0 flex-1 items-center gap-3 pl-9">{innehall}</p>
        )}
        {etikett}
      </div>
      {rad.kopTill && (
        <p className="pb-2 pl-9 text-sm font-medium text-accent-strong">
          Köp {rad.kopTill} till
          <span className="block font-normal text-muted-foreground">
            {tarMed ? `${tarMed === 'du' ? 'Du' : tarMed} tar med ${rad.kopt} hemifrån, och ${rad.mangd} behövs nu.` : `${vem === 'du' ? 'Du' : vem} har köpt ${rad.kopt}, och ${rad.mangd} behövs nu.`}
          </span>
        </p>
      )}
      {rad.andradFran !== null && (
        <p className="pb-2 pl-9 text-sm font-medium text-accent-strong">
          {`Mängden har ändrats sedan ${vem} bockade av${rad.andradFran ? ` (var ${rad.andradFran})` : ''}`}
        </p>
      )}
      {skafferi && (skafferi.bokat || skafferi.bastFore) && (
        <p className="pb-2 pl-9 text-sm">
          {skafferi.bokat && <span className="block text-muted-foreground">{skafferi.bokat}</span>}
          {skafferi.bastFore && <span className="block font-medium text-accent-strong">{skafferi.bastFore}</span>}
        </p>
      )}
      {andraAvdelning && (
        <div className="space-y-1 pb-2 pl-9">
          <label htmlFor={`${id}-avdelning`} className="block text-sm text-muted-foreground">
            Butiksavdelning för {rad.namn}
          </label>
          <Select id={`${id}-avdelning`} value={rad.avdelningVald ? rad.avdelning : ''} onChange={(e) => onAvdelning(e.target.value || null)}>
            {/* Tomt val låter appen gissa avdelningen utifrån namnet igen. */}
            <option value="">Gissa åt mig ({AVDELNINGAR.find((a) => a.nyckel === rad.avdelning)!.etikett})</option>
            {AVDELNINGAR.map((a) => (
              <option key={a.nyckel} value={a.nyckel}>
                {a.etikett}
              </option>
            ))}
          </Select>
        </div>
      )}
    </li>
  )
}
