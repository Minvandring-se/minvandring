import { Printer } from 'lucide-react'
import { Ikon } from '@/components/ikoner/Ikon'
import { useId, useState } from 'react'
import { Link } from 'react-router'
import { TomtLage } from '@/components/app/TomtLage'
import { Initial } from '@/moduler/mat/komponenter/Initial'
import { PasNamn } from '@/moduler/mat/komponenter/PasNamn'
import type { Person } from '@/moduler/mat/komponenter/RadPanel'
import { knappStil } from '@/components/ui/knappStil'
import { Sektion } from '@/components/ui/sektion'
import { Select } from '@/components/ui/select'
import { AVDELNINGAR } from '@/moduler/mat/logik/handla'
import { handlagrupper, inkopsraknare, type Handlarad, type Onodigt } from '@/moduler/mat/logik/handlingslista'
import { bokadText, hemma, jamforDatum, kopText, ledigaHemma, manadOchAr, utgangPerPase } from '@/moduler/mat/logik/skafferi'
import { lokaltDatum } from '@/moduler/turer'
import type { Skafferirad } from '@/lib/typer'
import { Button } from '@/components/ui/button'
import { cn, listbredd } from '@/lib/utils'

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/**
 * Inköpslistan: det var och en köper, grupperat per person och butiksavdelning, och det som ingen köper än sist.
 * Var och en köper det hen bär (Vem bär maten på fliken Packning). Ägare och redigerare bockar av åt alla och väljer avdelning för
 * varorna. Var och en, även en läsare, bockar av sitt eget. Det man har hemma i sitt skafferi står bara i ens egen
 * lista, eftersom skafferiet är privat.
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
  onBocka: (rad: Handlarad, klart: boolean) => Promise<boolean>
  /** Tar bort bocken för något som inte behövs längre. */
  onTaBortKop?: (k: Onodigt) => Promise<boolean>
  onAvdelning: (varaId: string, avdelning: string | null) => Promise<boolean>
}) {
  const [bara, setBara] = useState<'alla' | 'mitt'>('alla')
  const [andraAvdelning, setAndraAvdelning] = useState(false)
  const [fel, setFel] = useState(false)
  const visade = bara === 'mitt' && mittDeltagareId ? rader.filter((r) => r.kopare === mittDeltagareId) : rader
  const grupper = handlagrupper(
    visade,
    personer.map((p) => p.id),
  )
  // Räknaren följer det som visas, så att Bara mitt räknar de egna raderna.
  const { klara, totalt } = inkopsraknare(visade)

  const idag = lokaltDatum()
  // En påse räknas som hemma om bäst före är på eller efter turens första dag, eller saknas.
  const iSkafferiet = ledigaHemma(hemma(skafferi, jamforDatum(avresa, idag)), bokade)
  const utgangen = utgangPerPase(skafferi, avresa, idag)
  /** Det ens eget skafferi säger om en påse man själv köper. */
  const skafferiFor = (r: Handlarad): { text: string | null; bastFore: string | null } | null => {
    if (r.typ !== 'pase' || !r.matproduktId || !mittDeltagareId || r.kopare !== mittDeltagareId) return null
    const rad = skafferi.find((s) => s.matprodukt_id === r.matproduktId)
    const text = [kopText(r.pasar ?? 0, iSkafferiet.get(r.matproduktId) ?? 0), bokadText(bokade.get(r.matproduktId) ?? 0)].filter(Boolean).join(' ') || null
    const utgang = utgangen.get(r.matproduktId)
    const bastFore = rad?.bast_fore && utgang ? `${utgang === 'gatt_ut' ? 'Har gått ut' : 'Går ut före turen'} (bäst före ${manadOchAr(rad.bast_fore)})` : null
    return text || bastFore ? { text, bastFore } : null
  }

  async function gor(fn: () => Promise<boolean>) {
    setFel(!(await fn()))
  }

  return (
    <Sektion rubrik="Inköpslista" ikon={<Ikon namn="inkopslista" storlek={28} className="text-primary" />} atgard={totalt > 0 && <span className="text-sm text-muted-foreground tabular-nums">{klara} av {totalt} klara</span>}>
      {rader.length === 0 ? (
        <TomtLage kompakt text="Listan fylls på när ni lägger rätter i matplanen." />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {mittDeltagareId && (
              <div role="group" aria-label="Visa" className="flex gap-2">
                {(
                  [
                    ['alla', 'Alla'],
                    ['mitt', 'Bara mitt'],
                  ] as const
                ).map(([varde, text]) => (
                  <button
                    key={varde}
                    type="button"
                    aria-pressed={bara === varde}
                    onClick={() => setBara(varde)}
                    className={cn(
                      'h-11 rounded-full border px-4 text-sm font-medium transition-colors',
                      fokus,
                      bara === varde ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-muted',
                    )}
                  >
                    {text}
                  </button>
                ))}
              </div>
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
          {grupper.length === 0 && <p className="text-muted-foreground">Du köper inget än. Ta en rätt i ”Vem bär maten” under Packning, så hamnar varorna i din lista.</p>}
          {grupper.map((g) => {
            const person = personer.find((p) => p.id === g.kopare)
            const namn = g.kopare === null ? 'Ingen köper än' : (person?.namn ?? 'Inte längre med i turen')
            return (
              <div key={g.kopare ?? 'ingen'} className="space-y-3">
                <h3 className={cn('flex items-center gap-3 text-base', g.kopare === null && 'text-accent-strong')}>
                  {g.kopare !== null && <Initial namn={namn} farg={farger.get(g.kopare)} className="size-8 text-sm" />}
                  <span className="min-w-0 wrap-anywhere">{g.kopare === mittDeltagareId ? `${namn} (du)` : namn}</span>
                </h3>
                {g.kopare === null && <p className="-mt-2 text-sm text-muted-foreground">Välj vem som bär rätterna i ”Vem bär maten” under Packning, så hamnar varorna i hens lista.</p>}
                {g.avdelningar.map((a) => (
                  <div key={a.avdelning} className="space-y-0.5">
                    <h4 className="font-sans text-sm font-semibold text-muted-foreground">{AVDELNINGAR.find((x) => x.nyckel === a.avdelning)!.etikett}</h4>
                    <ul className={cn('divide-y divide-border', listbredd)}>
                      {a.rader.map((r) => (
                        <Rad
                          key={r.nyckel}
                          rad={r}
                          kanBocka={r.kopare !== null && (kanAndra || r.kopare === mittDeltagareId)}
                          skafferi={skafferiFor(r)}
                          andraAvdelning={andraAvdelning && kanAndra && r.typ === 'vara'}
                          onBocka={(klart) => gor(() => onBocka(r, klart))}
                          onAvdelning={(avd) => gor(() => onAvdelning(r.id, avd))}
                        />
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )
          })}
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

/** En vara eller påse: bocken, namnet och mängden på en rad. */
function Rad({
  rad,
  kanBocka,
  skafferi,
  andraAvdelning,
  onBocka,
  onAvdelning,
}: {
  rad: Handlarad
  kanBocka: boolean
  skafferi: { text: string | null; bastFore: string | null } | null
  andraAvdelning: boolean
  onBocka: (klart: boolean) => void
  onAvdelning: (avdelning: string | null) => void
}) {
  const id = useId()
  const innehall = (
    <>
      <span className={cn('min-w-0 flex-1 break-words', rad.klart && 'text-muted-foreground line-through')}>
        {rad.pase ? <PasNamn marke={rad.pase.marke} namn={rad.pase.namn} /> : rad.namn}
        {rad.hemifran && <span className="text-sm text-muted-foreground"> (hemifrån)</span>}
      </span>
      {rad.mangd && <span className="shrink-0 text-sm tabular-nums">{rad.mangd}</span>}
    </>
  )
  return (
    <li className="py-0.5">
      {kanBocka ? (
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" checked={rad.klart} onChange={(e) => onBocka(e.target.checked)} className="size-5 shrink-0 accent-primary" />
          {innehall}
        </label>
      ) : (
        <p className={cn('flex min-h-11 items-center gap-3', rad.kopare !== null && 'pl-8')}>{innehall}</p>
      )}
      {rad.kopTill && (
        <p className="pb-2 pl-8 text-sm font-medium text-accent-strong">
          Köp {rad.kopTill} till<span className="block font-normal text-muted-foreground">Du har köpt {rad.kopt}, och {rad.mangd} behövs nu.</span>
        </p>
      )}
      {rad.andradFran !== null && (
        <p className="pb-2 pl-8 text-sm font-medium text-accent-strong">
          Mängden har ändrats sedan du bockade av{rad.andradFran ? ` (var ${rad.andradFran})` : ''}
        </p>
      )}
      {skafferi && (
        <p className="pb-2 pl-8 text-sm">
          {skafferi.text && <span className="block font-medium text-primary">{skafferi.text}</span>}
          {skafferi.bastFore && <span className="block font-medium text-accent-strong">{skafferi.bastFore}</span>}
        </p>
      )}
      {andraAvdelning && (
        <div className="space-y-1 pb-2 pl-8">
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
