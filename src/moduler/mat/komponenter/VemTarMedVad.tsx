import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Initial } from '@/moduler/mat/komponenter/Initial'
import { PasNamn } from '@/moduler/mat/komponenter/PasNamn'
import type { Person } from '@/moduler/mat/komponenter/RadPanel'
import { Button } from '@/components/ui/button'
import { textknappStil } from '@/components/ui/knappStil'
import { Sektion } from '@/components/ui/sektion'
import { formateraVikt } from '@/lib/viktformat'
import { platserText, type Barrad } from '@/moduler/mat/logik/mat'
import { listbredd } from '@/lib/utils'

/**
 * Vem bär maten, per person: det som ingen bär överst i en kompakt lista, med Jag tar den och Fördela, och sedan
 * varje person med sin färg, sin matvikt och det hen bär. De andras rätter är ihopfällda från början. Alla som är med i turen, även läsare, kan ta en rätt
 * själva och släppa det de bär. Fördela är för ägare och redigerare.
 */
export function VemTarMedVad({
  rader,
  personer,
  farger,
  vikter,
  reservmat,
  inkopslista,
  mittDeltagareId,
  kanAndra,
  onTa,
  onSlapp,
  onFordela,
  pasFor = () => undefined,
}: {
  rader: readonly Barrad[]
  personer: readonly Person[]
  farger: ReadonlyMap<string, string>
  /** Matvikten varje deltagare bär, i gram. */
  vikter: ReadonlyMap<string, number>
  /** Maten till reservdagarna ingår i vikten. */
  reservmat: boolean
  /** Adressen till inköpslistan. */
  inkopslista: string
  mittDeltagareId: string | null
  kanAndra: boolean
  onTa: (rad: Barrad) => Promise<boolean>
  onSlapp: (rad: Barrad) => Promise<boolean>
  /** Delar ut det som ingen bär så att vikten blir jämn. */
  onFordela: () => Promise<boolean>
  /** Märke och namn för en rätt som är en påse ur matkatalogen. */
  pasFor?: (rattId: string) => { marke: string; namn: string } | undefined
}) {
  const [sparar, setSparar] = useState<string | null>(null)
  const [fel, setFel] = useState(false)
  const saknar = rader.filter((r) => r.barsAv === null)
  const barare = [...personer.map((p) => p.id), ...new Set(rader.map((r) => r.barsAv).filter((b): b is string => !!b && !personer.some((p) => p.id === b)))]
  const namnFor = (deltagareId: string) => personer.find((p) => p.id === deltagareId)?.namn ?? 'Inte längre med i turen'

  async function gor(nyckel: string, fn: () => Promise<boolean>) {
    setSparar(nyckel)
    setFel(!(await fn()))
    setSparar(null)
  }

  return (
    <Sektion rubrik="Vem bär maten">
      {rader.length === 0 ? (
        <p className="rounded-ruta border border-dashed border-border p-4 text-sm text-muted-foreground">När ni har lagt rätter i matplanen syns här vem som bär vad.</p>
      ) : (
        <div className="overflow-hidden rounded-ruta border border-border bg-card">
          {fel && (
            <p role="alert" className="px-4 pt-3 text-sm text-destructive sm:px-5">
              Det gick inte att spara. Kontrollera uppkopplingen och försök igen.
            </p>
          )}
          {saknar.length > 0 && (
            <div className="space-y-1 bg-accent-soft px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <h3 className="font-sans text-sm font-semibold text-accent-strong">Ingen bär än ({saknar.length})</h3>
                {kanAndra && personer.length > 0 && (
                  <Button variant="outline" disabled={sparar !== null} onClick={() => gor('fordela', onFordela)}>
                    {sparar === 'fordela' ? 'Fördelar …' : 'Fördela rätterna'}
                  </Button>
                )}
              </div>
              <ul className={`divide-y divide-accent/20 ${listbredd}`}>
                {saknar.map((r) => (
                  <li key={r.nyckel} className="flex items-center justify-between gap-3 py-1">
                    <Rad rad={r} pase={pasFor(r.rattId)} />
                    {mittDeltagareId && (
                      <Button
                        variant="ghost"
                        className="shrink-0 px-3 text-primary"
                        disabled={sparar !== null}
                        onClick={() => gor(r.nyckel, () => onTa(r))}
                        aria-label={`Jag tar den, ${r.namn}`}
                      >
                        {sparar === r.nyckel ? 'Sparar …' : 'Jag tar den'}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <ul className={`divide-y divide-border ${listbredd}`}>
            {barare.map((b) => {
              const egna = rader.filter((r) => r.barsAv === b)
              if (egna.length === 0) return null
              const namn = namnFor(b)
              const vikt = vikter.get(b) ?? 0
              return (
                <li key={b}>
                  <details open={b === mittDeltagareId} className="group">
                    <summary className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5 [&::-webkit-details-marker]:hidden">
                      <Initial namn={namn} farg={farger.get(b)} />
                      <h3 className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 font-sans text-base font-semibold">
                        <span className="min-w-0 wrap-anywhere">{b === mittDeltagareId ? `${namn} (du)` : namn}</span>
                        {vikt > 0 && <span className="text-sm font-normal text-muted-foreground tabular-nums">{formateraVikt(vikt)}</span>}
                      </h3>
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
                    </summary>
                    <ul className="space-y-2 px-4 pb-3 sm:px-5">
                      {egna.map((r) => (
                        <li key={r.nyckel} className="flex items-center justify-between gap-3">
                          <Rad rad={r} pase={pasFor(r.rattId)} />
                          {b === mittDeltagareId && (
                            <Button
                              variant="ghost"
                              className="shrink-0 px-3 text-muted-foreground"
                              disabled={sparar !== null}
                              onClick={() => gor(r.nyckel, () => onSlapp(r))}
                              aria-label={`Släpp ${r.namn}`}
                            >
                              {sparar === r.nyckel ? 'Sparar …' : 'Släpp'}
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
      )}
      {rader.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Vikten räknas i hela påsar, som i inköpslistan{reservmat && ', inklusive reservmat'}.
          {saknar.length > 0 && ' Det som ingen bär än fördelas på gruppen i startvikten.'}
        </p>
      )}
    </Sektion>
  )
}

/**
 * En rätt med måltiderna på raden under: "Pudding" och "Mellanmål dag 3 (6 st)". En påse visar märket ovanför. En sak i
 * Hela turen har "Hela turen" under, så att den som bär ser var vikten kommer från.
 */
function Rad({ rad, pase }: { rad: Barrad; pase?: { marke: string; namn: string } }) {
  return (
    <span className="flex min-w-0 flex-col text-sm">
      {pase ? <PasNamn marke={pase.marke} namn={pase.namn} namnKlass="font-medium" /> : <span className="font-medium wrap-anywhere">{rad.namn}</span>}
      <span className="text-muted-foreground">{rad.helaTuren ? 'Hela turen' : platserText(rad.platser)}</span>
    </span>
  )
}
