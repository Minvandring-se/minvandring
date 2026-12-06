import { Printer } from 'lucide-react'
import { Ikon } from '@/components/ikoner/Ikon'
import { useId, useState } from 'react'
import { Link } from 'react-router'
import { TomtLage } from '@/components/app/TomtLage'
import type { Person } from '@/moduler/mat/komponenter/RadPanel'
import { Avbockning } from '@/components/ui/avbockning'
import { Bricka } from '@/components/ui/bricka'
import { knappStil, textlankStil } from '@/components/ui/knappStil'
import { Sektion } from '@/components/ui/sektion'
import { Select } from '@/components/ui/select'
import { Valchips } from '@/components/ui/valchips'
import { AVDELNINGAR } from '@/moduler/mat/logik/handla'
import { platsText, type Barrad } from '@/moduler/mat/logik/mat'
import { avdelningsgrupper, inkopsraknare, kopradtext, type Handlarad, type Onodigt } from '@/moduler/mat/logik/handlingslista'
import { bokadText, hemma, jamforDatum, ledigaHemma, manadOchAr, utgangPerPase } from '@/moduler/mat/logik/skafferi'
import { lokaltDatum } from '@/moduler/turer'
import type { Skafferirad } from '@/lib/typer'
import { Button } from '@/components/ui/button'
import { cn, listbredd } from '@/lib/utils'

/**
 * Inköpslistan efter butiksavdelning: en rad per vara eller påse och köpare, med mängden nära namnet ("Köp 15 påsar
 * Krispig granola") och vem som köper till höger. Var och en köper det hen bär. Det ingen bär har länkar till rätterna,
 * där man väljer vem som bär.
 * Ägare och redigerare bockar av åt alla och väljer avdelning för varorna. Var och en, även en läsare, bockar av sitt
 * eget. Det man har hemma i sitt skafferi räknas bara av på ens egna rader, eftersom skafferiet är privat.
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
  /** Tar bort bocken för något som inte behövs längre. */
  onTaBortKop?: (k: Onodigt) => Promise<boolean>
  onAvdelning: (varaId: string, avdelning: string | null) => Promise<boolean>
}) {
  const [bara, setBara] = useState<'alla' | 'mitt'>('alla')
  const [andraAvdelning, setAndraAvdelning] = useState(false)
  const [fel, setFel] = useState(false)
  const visade = bara === 'mitt' && mittDeltagareId ? rader.filter((r) => r.kopare === mittDeltagareId) : rader
  const grupper = avdelningsgrupper(
    visade,
    personer.map((p) => p.id),
  )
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
    const rad = skafferi.find((s) => s.matprodukt_id === r.matproduktId)
    const utgang = utgangen.get(r.matproduktId)
    return {
      hemma: iSkafferiet.get(r.matproduktId) ?? 0,
      bokat: bokadText(bokade.get(r.matproduktId) ?? 0),
      bastFore: rad?.bast_fore && utgang ? `${utgang === 'gatt_ut' ? 'Har gått ut' : 'Går ut före turen'} (bäst före ${manadOchAr(rad.bast_fore)})` : null,
    }
  }

  async function gor(fn: () => Promise<boolean>) {
    setFel(!(await fn()))
  }

  return (
    <Sektion rubrik="Inköpslista" ikon={<Ikon namn="inkopslista" storlek={28} className="text-primary" />} atgard={totalt > 0 && <span className="text-sm text-muted-foreground tabular-nums">{klara} av {totalt} klara</span>}>
      {rader.length === 0 ? (
        <TomtLage kompakt text="Listan fylls på när ni lägger rätter i matsedeln." />
      ) : (
        <div className="space-y-5">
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
          {grupper.length === 0 && <p className="text-muted-foreground">Du köper inget än. Välj dig själv under Vem bär i en rätt i matsedeln, så hamnar varorna i din lista.</p>}
          {grupper.map((g) => (
            <section key={g.avdelning} aria-label={AVDELNINGAR.find((x) => x.nyckel === g.avdelning)!.etikett} className="space-y-1">
              <h3 className="font-sans text-xs font-semibold tracking-wide text-muted-foreground uppercase">{AVDELNINGAR.find((x) => x.nyckel === g.avdelning)!.etikett}</h3>
              <ul className={cn('divide-y divide-border', listbredd)}>
                {g.rader.map((r) => (
                  <Rad
                    key={r.nyckel}
                    rad={r}
                    kanBocka={r.kopare !== null && (kanAndra || r.kopare === mittDeltagareId)}
                    kopare={bara === 'alla' ? (r.kopare === null ? null : r.kopare === mittDeltagareId ? 'Du' : namnFor(r.kopare)) : undefined}
                    kopareFarg={r.kopare ? farger.get(r.kopare) : undefined}
                    vem={r.kopare === mittDeltagareId ? 'du' : r.kopare ? namnFor(r.kopare) : 'någon'}
                    skafferi={skafferiFor(r)}
                    andraAvdelning={andraAvdelning && kanAndra && r.typ === 'vara'}
                    onBocka={(klart) => gor(() => onBocka(r, klart))}
                    onAvdelning={(avd) => gor(() => onAvdelning(r.id, avd))}
                  />
                ))}
              </ul>
            </section>
          ))}
          {visade.some((r) => r.kopare === null) && (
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
        </div>
      )}
    </Sektion>
  )
}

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
  skafferi,
  andraAvdelning,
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
  skafferi: Skafferiinfo | null
  andraAvdelning: boolean
  onBocka: (klart: boolean) => void
  onAvdelning: (avdelning: string | null) => void
}) {
  const id = useId()
  const text = kopradtext(rad, skafferi ? skafferi.hemma : null)
  // Märke och originalnamn under en påse med svenskt namn, och märket under en påse utan.
  const ursprung = rad.pase ? [rad.pase.marke, rad.pase.svenskt_namn && rad.pase.svenskt_namn.toLowerCase() !== rad.pase.namn.toLowerCase() ? rad.pase.namn : null].filter(Boolean).join(', ') : null
  const innehall = (
    <span className="min-w-0 flex-1 py-1.5">
      <span className={cn('block font-medium break-words', rad.klart && 'text-muted-foreground line-through')}>
        {text.rubrik}
        {rad.hemifran && <span className="font-normal text-muted-foreground"> (hemifrån)</span>}
        {rad.klart && !kanBocka && <span className="sr-only">, köpt</span>}
      </span>
      {ursprung && <span className="block text-xs text-muted-foreground">{ursprung}</span>}
      {text.under && <span className="block text-sm text-muted-foreground tabular-nums">{text.under}</span>}
    </span>
  )
  const etikett =
    kopare === undefined ? null : kopare === null ? (
      <span className="shrink-0 rounded-full border border-dashed border-accent px-2.5 py-0.5 text-xs font-medium text-accent-strong">Ingen köper än</span>
    ) : (
      <Bricka className="shrink-0">
        {kopareFarg && <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: kopareFarg }} />}
        {kopare} köper
      </Bricka>
    )
  return (
    <li className="py-0.5">
      {kanBocka ? (
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <Avbockning checked={rad.klart} onChange={(e) => onBocka(e.target.checked)} />
          {innehall}
          {etikett}
        </label>
      ) : (
        <p className="flex min-h-11 items-center gap-3 pl-9">
          {innehall}
          {etikett}
        </p>
      )}
      {rad.kopTill && (
        <p className="pb-2 pl-9 text-sm font-medium text-accent-strong">
          Köp {rad.kopTill} till
          <span className="block font-normal text-muted-foreground">{`${vem === 'du' ? 'Du' : vem} har köpt ${rad.kopt}, och ${rad.mangd} behövs nu.`}</span>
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
