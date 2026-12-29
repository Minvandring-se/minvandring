import { ChevronDown } from 'lucide-react'
import { Link } from 'react-router'
import { Angra } from '@/moduler/mat/komponenter/Dagvy'
import { Initial } from '@/moduler/mat/komponenter/Initial'
import type { Person } from '@/moduler/mat/komponenter/RadPanel'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { textknappStil } from '@/components/ui/knappStil'
import { formateraVikt } from '@/lib/viktformat'
import { ALLA_DELAR, platserText, type Barrad } from '@/moduler/mat/logik/mat'
import { SNACKS_OCH_FIKA } from '@/moduler/mat/logik/helaTuren'
import type { Fordelning, Personvikt } from '@/moduler/mat/logik/vemBar'
import { Personvikter } from '@/moduler/mat/komponenter/Personvikter'
import { cn, listbredd } from '@/lib/utils'

/** Det som går att ångra: texten och raderna i maltider som får tillbaka ingen bärare. */
export interface Angring {
  text: string
  ids: string[]
}

type Vikt = { gram: number; saknas: boolean }

/** "1,2 kg", "minst 400 g" när en vikt saknas, och "Vikt saknas" när ingen finns. En saknad vikt är aldrig 0 g. */
function vikttext(v: Vikt): string {
  if (v.saknas) return v.gram > 0 ? `minst ${formateraVikt(v.gram)}` : 'Vikt saknas'
  return formateraVikt(v.gram)
}

/**
 * Vem bär maten, per person, i panelen på fliken Packning. Överst Vikt per person med utrustning och mat, som uppdateras direkt. Sedan det som ingen bär, där ägare och
 * redigerare trycker på en persons initial för att göra hen till bärare och läsare tar en rad själva, och Fördela jämnt
 * med ett förslag först. Sist varje person med det hen bär, ihopfällt utom ens eget. Det man gör går att ångra.
 */
export function VemTarMedVad({
  rader,
  saknar,
  personer,
  farger,
  personvikter,
  lattast,
  viktFor,
  namn,
  reservmat,
  inkopslista,
  mittDeltagareId,
  kanAndra,
  sparar,
  fel,
  forslag,
  angring,
  onGe,
  onSlapp,
  onForesla,
  onAnvand,
  onAvbryt,
  onAngra,
}: {
  rader: readonly Barrad[]
  /** Det som ingen bär än (ingenBar). */
  saknar: readonly Barrad[]
  personer: readonly Person[]
  farger: ReadonlyMap<string, string>
  /** Vikten varje person bär: utrustning, mat och totalt. */
  personvikter: ReadonlyMap<string, Personvikt>
  /** Den som bär minst totalt, eller null. Får en ring och "lättast" i Vem bär?. */
  lattast: string | null
  viktFor: (rad: Barrad) => Vikt
  /** Rättens namn som i matfliken, med påsens svenska namn. */
  namn: (rattId: string) => string
  /** Maten till reservdagarna ingår i vikten. */
  reservmat: boolean
  /** Adressen till inköpslistan. */
  inkopslista: string
  mittDeltagareId: string | null
  kanAndra: boolean
  sparar: boolean
  fel: boolean
  /** Förslaget i Fördela jämnt, som visas innan det används. */
  forslag: readonly Fordelning[] | null
  angring: Angring | null
  /** person kan också vara ALLA_DELAR: var och en som äter bär sin del. */
  onGe: (rad: Barrad, person: string) => void
  onSlapp: (rad: Barrad) => void
  onForesla: () => void
  onAnvand: () => void
  onAvbryt: () => void
  onAngra: () => void
}) {
  const barare = [...personer.map((p) => p.id), ...new Set(rader.map((r) => r.barsAv).filter((b): b is string => !!b && !personer.some((p) => p.id === b)))]
  const namnFor = (deltagareId: string) => personer.find((p) => p.id === deltagareId)?.namn ?? 'Inte längre med i turen'
  const plats = (r: Barrad) => (r.helaTuren ? SNACKS_OCH_FIKA : platserText(r.platser))
  // Läsare väljer bara sig själva. Ägare och redigerare väljer vem som helst.
  const valbara = kanAndra ? personer : personer.filter((p) => p.id === mittDeltagareId)

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {rader.length === 0 ? (
        <p className="rounded-ruta border border-dashed border-border p-4 text-sm text-muted-foreground">När ni har lagt rätter i matplanen syns här vem som bär vad.</p>
      ) : (
        <>
          <Personvikter personer={personer} farger={farger} vikter={personvikter} mitt={mittDeltagareId} />

          <div className="overflow-hidden rounded-ruta border border-border bg-card">
            {fel && (
              <p role="alert" className="px-4 pt-3 text-sm text-destructive sm:px-5">
                Det gick inte att spara. Kontrollera uppkopplingen och försök igen.
              </p>
            )}
            <div role="status" className={cn(angring && 'px-4 pt-3 sm:px-5')}>
              {angring && <Angra namn="" text={angring.text} onAngra={onAngra} sparar={sparar} />}
            </div>
            {saknar.length > 0 && (
              <div className="space-y-2 bg-accent-soft px-4 py-3 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <h3 className="font-sans text-sm font-semibold text-accent-strong">Ingen bär än ({saknar.length})</h3>
                  {kanAndra && personer.length > 0 && !forslag && (
                    <Button variant="outline" disabled={sparar} onClick={onForesla}>
                      Fördela jämnt
                    </Button>
                  )}
                </div>
                {forslag ? (
                  <Forslag forslag={forslag} personvikter={personvikter} namnFor={namnFor} farger={farger} namn={namn} plats={plats} viktFor={viktFor} sparar={sparar} onAnvand={onAnvand} onAvbryt={onAvbryt} />
                ) : (
                  <ul className={cn('divide-y divide-accent/20', listbredd)}>
                    {saknar.map((r) => (
                      <li key={r.nyckel} className="space-y-1 py-2">
                        <div className="flex items-start justify-between gap-3 text-sm">
                          <span className="flex min-w-0 flex-col">
                            <span className="font-medium wrap-anywhere">{namn(r.rattId)}</span>
                            <span className="text-muted-foreground">{plats(r)}</span>
                          </span>
                          <span className="shrink-0 text-muted-foreground tabular-nums">{vikttext(viktFor(r))}</span>
                        </div>
                        {kanAndra ? (
                          <div role="group" aria-label={`Vem bär ${namn(r.rattId)}`} className="flex flex-wrap items-center">
                            <span aria-hidden className="mr-1 text-sm text-muted-foreground">
                              Vem bär?
                            </span>
                            {valbara.map((p) => (
                              <span key={p.id} className="flex items-center">
                                <IkonKnapp
                                  etikett={`${p.namn} bär ${namn(r.rattId)}${p.id === lattast ? ', bär minst just nu' : ''}`}
                                  title={`${p.namn} bär`}
                                  disabled={sparar}
                                  onClick={() => onGe(r, p.id)}
                                >
                                  <Initial
                                    namn={p.namn}
                                    farg={farger.get(p.id)}
                                    className={cn('size-8 text-sm', p.id === lattast && 'outline-1 outline-offset-2 outline-foreground/60 outline-solid')}
                                  />
                                </IkonKnapp>
                                {p.id === lattast && (
                                  <span aria-hidden className="mr-2 text-xs text-muted-foreground">
                                    lättast
                                  </span>
                                )}
                              </span>
                            ))}
                            {/* Det som är för hela gruppen delas inte upp. */}
                            {personer.length > 1 && !r.delas && (
                              <Button variant="ghost" className="px-3 text-primary" disabled={sparar} onClick={() => onGe(r, ALLA_DELAR)} aria-label={`Alla delar, var och en bär sin del av ${namn(r.rattId)}`}>
                                Alla delar
                              </Button>
                            )}
                          </div>
                        ) : (
                          mittDeltagareId && (
                            <Button variant="ghost" className="-ml-3 px-3 text-primary" disabled={sparar} onClick={() => onGe(r, mittDeltagareId)} aria-label={`Jag tar den, ${namn(r.rattId)}`}>
                              Jag tar den
                            </Button>
                          )
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <ul className={`divide-y divide-border ${listbredd}`}>
              {barare.map((b) => {
                const egna = rader.filter((r) => r.barsAv === b)
                if (egna.length === 0) return null
                const personnamn = namnFor(b)
                const vikt = personvikter.get(b)?.mat ?? 0
                return (
                  <li key={b}>
                    <details open={b === mittDeltagareId} className="group">
                      <summary className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5 [&::-webkit-details-marker]:hidden">
                        <Initial namn={personnamn} farg={farger.get(b)} />
                        <h3 className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 font-sans text-base font-semibold">
                          <span className="min-w-0 wrap-anywhere">{b === mittDeltagareId ? `${personnamn} (du)` : personnamn}</span>
                          {vikt > 0 && <span className="text-sm font-normal text-muted-foreground tabular-nums">{formateraVikt(vikt)}</span>}
                        </h3>
                        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
                      </summary>
                      <ul className="space-y-2 px-4 pb-3 sm:px-5">
                        {egna.map((r) => (
                          <li key={r.nyckel} className="flex items-center justify-between gap-3">
                            <span className="flex min-w-0 flex-col text-sm">
                              <span className="font-medium wrap-anywhere">{namn(r.rattId)}</span>
                              <span className="text-muted-foreground">{r.del ? `${plats(r)} · egen del` : plats(r)}</span>
                            </span>
                            {/* Den egna delen av en rad med Alla delar släpps inte. Bäraren ändras i rätten. */}
                            {b === mittDeltagareId && !r.del && (
                              <Button variant="ghost" className="shrink-0 px-3 text-muted-foreground" disabled={sparar} onClick={() => onSlapp(r)} aria-label={`Släpp ${namn(r.rattId)}`}>
                                Släpp
                              </Button>
                            )}
                          </li>
                        ))}
                      </ul>
                    </details>
                  </li>
                )
              })}
            </ul>
            <div className="border-t border-border px-4 py-1 sm:px-5">
              <Link to={inkopslista} className={textknappStil}>
                Till inköpslistan
              </Link>
            </div>
          </div>
        </>
      )}
      {rader.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Vikten räknas i hela påsar, som i inköpslistan{reservmat && ', inklusive reservmat'}.
          {saknar.length > 0 && ' Det som ingen bär än är delat på gruppen i vikten per person.'}
        </p>
      )}
    </div>
  )
}

/** Förslaget i Fördela jämnt: varje person med det hen får och vikten, och Använd eller Avbryt. */
function Forslag({
  forslag,
  personvikter,
  namnFor,
  farger,
  namn,
  plats,
  viktFor,
  sparar,
  onAnvand,
  onAvbryt,
}: {
  forslag: readonly Fordelning[]
  personvikter: ReadonlyMap<string, Personvikt>
  namnFor: (id: string) => string
  farger: ReadonlyMap<string, string>
  namn: (rattId: string) => string
  plats: (r: Barrad) => string
  viktFor: (r: Barrad) => Vikt
  sparar: boolean
  onAnvand: () => void
  onAvbryt: () => void
}) {
  return (
    <div className="space-y-3 rounded-ruta border border-border bg-card p-3 sm:p-4">
      <p className="text-sm font-medium">Förslag, så att totalvikten med utrustningen blir så jämn som möjligt:</p>
      <ul className="space-y-3">
        {forslag.map((f) => {
          const vikter = f.rader.map(viktFor)
          const summa = { gram: vikter.reduce((s, v) => s + v.gram, 0), saknas: vikter.some((v) => v.saknas) }
          const fore = personvikter.get(f.person)
          // Totalvikten efter fördelningen: utrustning, maten hen redan bär och det nya.
          const efter = { gram: (fore?.totalt ?? 0) + summa.gram, saknas: summa.saknas || (fore?.saknas ?? 0) > (fore?.andelSaknas ?? 0) }
          return (
            <li key={f.person} className="space-y-1">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <Initial namn={namnFor(f.person)} farg={farger.get(f.person)} className="size-7 text-xs" />
                <span className="min-w-0 flex-1 wrap-anywhere">{namnFor(f.person)}</span>
                <span className="text-right font-normal text-muted-foreground tabular-nums">
                  + {vikttext(summa)}, totalt {vikttext(efter)}
                </span>
              </p>
              <ul className="space-y-0.5 pl-9 text-sm">
                {f.rader.map((r) => (
                  <li key={r.nyckel + r.maltidIds[0]}>
                    <span className="font-medium">{namn(r.rattId)}</span> <span className="text-muted-foreground">{plats(r)}</span>
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button disabled={sparar} onClick={onAnvand}>
          {sparar ? 'Sparar …' : 'Använd'}
        </Button>
        <Button variant="outline" onClick={onAvbryt}>
          Avbryt
        </Button>
      </div>
    </div>
  )
}
