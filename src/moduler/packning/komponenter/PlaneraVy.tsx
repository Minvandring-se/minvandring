import { ArrowDownUp, ClipboardList, Plus, Save } from 'lucide-react'
import { useId, useState } from 'react'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { FlikAntal } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { Sektion } from '@/components/ui/sektion'
import { VemBarMaten, type matdagar, type useMatplan } from '@/moduler/mat'
import { AlltidMedIPacklistan } from '@/moduler/packning/komponenter/AlltidMedIPacklistan'
import { Gasbehov } from '@/moduler/packning/komponenter/Gasbehov'
import { Packrad } from '@/moduler/packning/komponenter/Packrad'
import { Packsummering } from '@/moduler/packning/komponenter/Packsummering'
import { Viktuppgifter, type Matlage, type Personvikt } from '@/moduler/packning/komponenter/ViktPanel'
import { Saknasrad } from '@/moduler/packning/komponenter/Saknasrad'
import type { AlltidMedSak } from '@/moduler/packning/logik/alltidMed'
import { filtrera, perKategori, tolkaPackordning, tyngstForst, type Packfilter, type Packordning, type Saknas } from '@/moduler/packning/logik/packlista'
import type { DeltagareRad, PackradRad, PackstatusRad } from '@/lib/typer'
import { cn } from '@/lib/utils'

const FILTER: readonly { varde: Packfilter; text: string }[] = [
  { varde: 'min', text: 'Mitt' },
  { varde: 'gemensamt', text: 'Gemensamt' },
  { varde: 'alla', text: 'Alla' },
]

/** Det som öppnas ovanpå packlistan. */
export type Packpanel = { typ: 'lagg-till' } | { typ: 'fran-mall' } | { typ: 'spara-mall' }

/** Planera: startvikten, packlistan med vem som tar med vad, Vem bär maten och Gas till köket. */
export function PlaneraVy({
  rader,
  status,
  deltagare,
  namn,
  mittId,
  kanAndra,
  utanNat,
  sparar,
  personvikter,
  mat,
  dagar,
  vinter,
  egnaSaker,
  saknas,
  onTaMed,
  onOppnaRad,
  onVisaBehov,
  onVisaVikt,
  bred,
  matinfo,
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
  /** Utan nät går listan att läsa, men inte att ändra. */
  utanNat: boolean
  sparar: boolean
  personvikter: readonly Personvikt[]
  mat: ReturnType<typeof useMatplan>
  dagar: ReturnType<typeof matdagar>
  vinter: boolean
  egnaSaker: readonly AlltidMedSak[]
  saknas: Saknas | null
  onTaMed: (rad: PackradRad) => void
  onOppnaRad: (rad: PackradRad) => void
  onVisaBehov: () => void
  onVisaVikt: () => void
  /** Så bred skärm att vikterna får plats bredvid listan. */
  bred: boolean
  matinfo: { mat: Matlage; reservmat: boolean }
  ordning: Packordning
  onOrdning: (ordning: Packordning) => void
  onOppna: (panel: Packpanel) => void
}) {
  const [filter, setFilter] = useState<Packfilter>(mittId && deltagare.length > 1 ? 'min' : 'alla')
  // Ensam finns inget att filtrera på, och vikten är bara ens egen.
  const ensam = deltagare.length < 2
  const visaVikt = rader.length > 0 && personvikter.length > 0
  const synliga = filtrera(rader, filter, mittId)
  const antal = (f: Packfilter) => filtrera(rader, f, mittId).length

  const franPacklista = (variant: 'outline' | 'ghost') => (
    <Button variant={variant} className={cn(variant === 'ghost' && 'px-3')} onClick={() => onOppna({ typ: 'fran-mall' })}>
      <ClipboardList className="size-4" aria-hidden />
      Från packlista
    </Button>
  )

  const packrad = (r: PackradRad, className?: string) => (
    <Packrad key={r.id} rad={r} mittId={mittId} status={status} deltagare={deltagare} namn={namn} onOppna={() => onOppnaRad(r)} className={className} />
  )

  return (
    <>
      {visaVikt && !bred && <Packsummering person={personvikter[0]} ensam={ensam} mat={matinfo.mat} onOppna={onVisaVikt} />}

      <div className={cn('flex items-start gap-5', bred && '3xl:gap-6')}>
        <Sektion
          rubrik="Packlistan"
          className="@container min-w-0 flex-1 gap-3 p-4 sm:gap-4 sm:p-6"
          atgard={
            <>
              {rader.length > 1 && <Ordningsval ordning={ordning} onOrdning={onOrdning} />}
              {kanAndra && mittId && rader.length === 0 && franPacklista('outline')}
              {kanAndra && mittId && (
                <Button className="max-sm:px-4" onClick={() => onOppna({ typ: 'lagg-till' })}>
                  <Plus className="size-4 text-hjortron-ikon" aria-hidden />
                  <span>
                    Lägg till<span className="max-sm:sr-only"> utrustning</span>
                  </span>
                </Button>
              )}
            </>
          }
        >
          {saknas && <Saknasrad saknas={saknas} kanTaMed={mittId !== null} sparar={sparar} onTaMed={onTaMed} onVisa={onVisaBehov} />}

          {rader.length > 0 && (
            <p className="text-sm text-muted-foreground">
              {kanAndra ? 'Tryck på en sak för att byta eller ändra den.' : utanNat ? 'Tryck på en sak för att se uppgifterna om den.' : 'Du är läsare. Tryck på en sak för att välja din egen modell eller ta med den.'}
            </p>
          )}

          {rader.length > 0 && !ensam && (
            <div role="tablist" aria-label="Visa" className="flex flex-wrap gap-1.5 sm:gap-2">
              {FILTER.filter((f) => f.varde !== 'min' || mittId).map((f) => (
                <button
                  key={f.varde}
                  type="button"
                  role="tab"
                  aria-selected={filter === f.varde}
                  onClick={() => setFilter(f.varde)}
                  className={cn(
                    'inline-flex h-11 items-center gap-2 rounded-full border px-3 text-sm sm:px-5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                    filter === f.varde ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-muted',
                  )}
                >
                  {f.text}
                  <FlikAntal antal={antal(f.varde)} />
                </button>
              ))}
            </div>
          )}

          {rader.length === 0 ? (
            <TomtLage
              kompakt
              text={kanAndra && mittId ? 'Packlistan är tom. Lägg till utrustning ur ditt förråd, eller börja med det som saknas ovanför.' : 'Packlistan är tom än så länge.'}
            />
          ) : synliga.length === 0 ? (
            <TomtLage kompakt text={filter === 'gemensamt' ? 'Inget gemensamt än.' : 'Du har inget i packlistan än.'} />
          ) : ordning === 'tyngst' ? (
            <div className="space-y-1">
              <h3 className="text-base font-semibold">Tyngst först</h3>
              {/* En enda ordning, så på breda skärmar läser man ner i den första kolumnen och sedan den andra. */}
              <ul className="gap-x-10 @3xl:columns-2">{tyngstForst(synliga, status, mittId).map((r) => packrad(r, 'break-inside-avoid border-b border-border'))}</ul>
            </div>
          ) : (
            // Kategorierna står i två kolumner på breda skärmar, så att raderna inte blir för långa.
            <div className="grid gap-x-10 gap-y-5 @3xl:grid-cols-2 @3xl:items-start">
              {perKategori(synliga).map((k) => (
                <div key={k.nyckel} className="space-y-1">
                  <h3 className="text-base font-semibold">{k.etikett}</h3>
                  <ul className="divide-y divide-border">
                    {k.rader.map((r) => packrad(r))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {/* Bara i ens egen vy: sakerna läses från profilen och kopieras aldrig till packlistan, som alla ser. */}
          {mittId && egnaSaker.length > 0 && (filter === 'min' || ensam || rader.length === 0) && <AlltidMedIPacklistan saker={egnaSaker} />}

          {rader.length > 0 && mittId && !utanNat && (
            <div className="-mx-3 flex flex-wrap border-t border-border pt-3">
              {kanAndra && franPacklista('ghost')}
              <Button variant="ghost" className="px-3" onClick={() => onOppna({ typ: 'spara-mall' })}>
                <Save className="size-4" aria-hidden />
                Spara som packlista
              </Button>
            </div>
          )}
        </Sektion>

        {visaVikt && bred && (
          <aside aria-label="Startvikt" className="sticky top-[4.75rem] max-h-[calc(100dvh-6rem)] w-72 shrink-0 tunn-scroll overflow-y-auto rounded-yta border border-border bg-card p-5">
            <h2 className="pb-3 text-xl">Startvikt</h2>
            <Viktuppgifter personer={personvikter} {...matinfo} onOppnaRad={onOppnaRad} />
          </aside>
        )}
      </div>

      {/* Utan vandringsdagar finns ingen matplan att bära. */}
      {dagar.length > 0 &&
        (mat.lage.lage === 'klar' ? (
          <VemBarMaten
            plan={mat.lage.plan}
            dagar={dagar}
            laddaOm={mat.laddaOm}
            // Utrustningen är basvikten och förbrukningen, med det gemensamma och Alltid med, men utan maten.
            utrustning={new Map(personvikter.map((p) => [p.id, { gram: p.vikt.bas + p.vikt.forbrukas, saknas: p.vikt.saknas }]))}
          />
        ) : mat.lage.lage === 'laddar' ? (
          <Laddar text="Hämtar matplanen">
            <Skelett className="h-48 rounded-yta" />
          </Laddar>
        ) : utanNat ? (
          <p className="px-1 text-sm text-muted-foreground">Vem som bär maten visas när du har nät.</p>
        ) : (
          <Laddfel vad="matplanen" onForsokIgen={mat.laddaOm} />
        ))}

      <Gasbehov personer={deltagare.filter((d) => d.typ === 'person').length} dagar={dagar.length} vinter={vinter} />
    </>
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
        className="max-sm:w-11 max-sm:appearance-none max-sm:px-0 max-sm:text-transparent sm:w-auto"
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
