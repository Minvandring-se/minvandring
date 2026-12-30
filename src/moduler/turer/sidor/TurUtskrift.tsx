import { ArrowLeft, Printer } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { Button } from '@/components/ui/button'
import { knappStil } from '@/components/ui/knappStil'
import { KostbehovRad, matdagar, matviktPerDeltagare, SNACKS_OCH_FIKA, useMatplan, type Matplan } from '@/moduler/mat'
import { inteMed, privataVikter, useAlltidMed, useAlltidMedITur, usePacklista, utanBarare, type Packlista, type Startvikt } from '@/moduler/packning'
import { useTur } from '@/moduler/turer/komponenter/turKontext'
import { useEtapper } from '@/moduler/turer/hookar/useEtapper'
import { useTurrutt } from '@/moduler/turer/hookar/useTurrutt'
import { Ruttbild } from '@/moduler/turer/komponenter/Ruttbild'
import { hojdText, type Hojdprofil } from '@/moduler/turer/logik/ledhojd'
import { viktPerDeltagare } from '@/moduler/turer/logik/oversikt'
import { bokningslage, BOKNINGSTEXT, etappdagar, etapprubrik, kmFran, kmText, nattText } from '@/moduler/turer/logik/etapper'
import { turdelAdress } from '@/moduler/turer/logik/turdelar'
import { datumIntervall } from '@/moduler/turer/logik/turlista'
import { kostbehovPerPerson, matIHelaTuren, matPerDag, matradText, packPerPerson, startviktstext, utskriftsdatum, type Utskriftsrad } from '@/moduler/turer/logik/utskrift'
import { formateraVikt } from '@/moduler/utrustning'
import { dagensDatum } from '@/lib/datum'
import { personfarger } from '@/lib/personfarg'
import { hallIhop } from '@/lib/texter'
import { cn } from '@/lib/utils'
import type { DeltagareRad, Etapp, Tur } from '@/lib/typer'

/**
 * Turen för utskrift eller PDF, byggd som inköpslistans utskrift: en daterad kopia med etapperna och nätterna, maten
 * per dag, kostbehoven (bara de som personerna själva har samtyckt till att visa) och vad var och en tar med, med en
 * ruta att bocka i på papper och rader där vikten saknas. Appens ram och knapparna skrivs inte ut.
 */
export function TurUtskrift() {
  const { tur, deltagare, mittUserId } = useTur()
  const etapper = useEtapper(tur.id)
  const pack = usePacklista(tur.id, mittUserId)
  const mat = useMatplan(tur.id)
  const mittId = deltagare.find((d) => d.user_id === mittUserId)?.id ?? null
  const alltidMed = useAlltidMed()
  const alltidMedITur = useAlltidMedITur(tur.id, mittId)
  // Tiden när sidan öppnades. Kopian visar inget som ändras efter det, så den räknas inte om.
  const [nu] = useState(() => new Date())
  const klar = etapper.lage.lage === 'klar' && pack.lage.lage === 'klar' && mat.lage.lage === 'klar' && alltidMed.lage.lage !== 'laddar' && alltidMedITur.lage.lage !== 'laddar'
  const fel = etapper.lage.lage === 'fel' || pack.lage.lage === 'fel' || mat.lage.lage === 'fel'

  const rader = etapper.lage.lage === 'klar' ? etapper.lage.etapper : null
  const dagar = useMemo(() => (rader ? etappdagar(tur.dagar, rader) : []), [tur.dagar, rader])
  const { linjer, laddar, profiler } = useTurrutt(dagar)
  const [ritad, setRitad] = useState(false)
  const vantar = laddar || (linjer.length > 0 && !ritad)

  /** Samma startvikt som i Packning, med maten, det gemensamma och Alltid med. */
  function startvikter(lista: Packlista, plan: Matplan): Map<string, Startvikt> {
    const privat = privataVikter(alltidMedITur.lage.lage === 'klar' ? alltidMedITur.lage.data.summor : new Map(), mittId, alltidMed.lage.lage === 'klar' ? alltidMed.lage.data : null)
    const matvikt = matviktPerDeltagare(plan, plan.matdeltagare, matdagar(tur.dagar, tur.reservdagar))
    return new Map([...viktPerDeltagare(lista.rader, lista.status, deltagare, matvikt, privat)].map(([id, v]) => [id, v.vikt]))
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8 wrap-anywhere print:max-w-none print:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link to={turdelAdress(tur.id, 'oversikt')} className={knappStil({ variant: 'ghost' })}>
          <ArrowLeft className="size-4" aria-hidden />
          Till turen
        </Link>
        {klar && (
          <Button disabled={vantar} onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden />
            {vantar ? 'Ritar kartan …' : 'Skriv ut eller spara som PDF'}
          </Button>
        )}
      </div>

      <header className="space-y-2">
        <h1 className="text-3xl break-words print:text-2xl">{tur.namn}</h1>
        <p className="text-muted-foreground">{[tur.destination, datumIntervall(tur.avresa, tur.hemkomst)].filter(Boolean).join(' · ')}</p>
        <p>{deltagare.map((d) => d.namn).join(', ')}</p>
        <p className="text-sm text-muted-foreground">{utskriftsdatum(nu)}. Det som ändras i appen efter det syns inte här.</p>
      </header>

      {fel ? (
        <Laddfel
          vad="turen"
          onForsokIgen={() => {
            etapper.laddaOm()
            pack.laddaOm()
            mat.laddaOm()
          }}
        />
      ) : !klar || etapper.lage.lage !== 'klar' || pack.lage.lage !== 'klar' || mat.lage.lage !== 'klar' ? (
        <Laddar text="Hämtar turen" className="space-y-3">
          <Skelett className="h-6 w-40" />
          <Skelett className="h-40 rounded-ruta" />
        </Laddar>
      ) : (
        <>
          {linjer.length > 0 && (
            <Del rubrik="Kartan">
              <Ruttbild linjer={linjer} profiler={profiler} onKlar={() => setRitad(true)} />
            </Del>
          )}
          <Etapper tur={tur} etapper={etapper.lage.etapper} profiler={profiler} />
          <Mat tur={tur} deltagare={deltagare} plan={mat.lage.plan} />
          <Packning
            deltagare={deltagare}
            lista={pack.lage.lista}
            vikter={startvikter(pack.lage.lista, mat.lage.plan)}
            utanAlltidMed={alltidMed.lage.lage === 'fel' || alltidMedITur.lage.lage === 'fel'}
          />
        </>
      )}
    </div>
  )
}

export function Del({ rubrik, children }: { rubrik: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="break-after-avoid border-b border-border pb-1 text-xl">{rubrik}</h2>
      {children}
    </section>
  )
}

export function Etapper({ tur, etapper, profiler }: { tur: Tur; etapper: Etapp[]; profiler: ReadonlyMap<number, Hojdprofil> }) {
  const dagar = etappdagar(tur.dagar, etapper)
  return (
    <Del rubrik="Etapper och nätter">
      {dagar.length === 0 ? (
        <p className="text-muted-foreground">Turen har inga vandringsdagar än.</p>
      ) : (
        <ol className="space-y-3">
          {dagar.map(({ dag, etapp, efterTuren }) => {
            const datum = efterTuren ? null : dagensDatum(tur.avresa, dag)
            const rubrik = etapprubrik(etapp)
            const natt = nattText(etapp)
            const bokning = bokningslage(etapp)
            const km = kmFran(etapp?.km)
            const profil = profiler.get(dag)
            return (
              <li key={dag} className="break-inside-avoid">
                <h3 className="break-after-avoid font-sans text-base font-semibold">
                  Dag {dag}
                  {datum && `, ${datum}`}
                  {efterTuren && ' (efter turens sista dag)'}
                </h3>
                {!rubrik && !natt && km === null ? (
                  <p className="text-muted-foreground">Inte planerad</p>
                ) : (
                  <>
                    {(rubrik || km !== null) && <p>{[rubrik, km !== null ? kmText(km) : null, profil ? `ungefär ${hojdText(profil.upp)} upp och ${hojdText(profil.ner)} ner` : null].filter(Boolean).join(' · ')}</p>}
                    {natt && (
                      <p>
                        {natt}
                        {bokning && bokning !== 'bokad' && <span className="font-semibold"> · {BOKNINGSTEXT[bokning]}</span>}
                      </p>
                    )}
                  </>
                )}
                {etapp?.notering && <p className="text-sm break-words whitespace-pre-line text-muted-foreground">{etapp.notering}</p>}
              </li>
            )
          })}
        </ol>
      )}
    </Del>
  )
}

function Mat({ tur, deltagare, plan }: { tur: Tur; deltagare: DeltagareRad[]; plan: Matplan }) {
  const namn = new Map(deltagare.map((d) => [d.id, d.namn]))
  const dagar = matPerDag(plan, matdagar(tur.dagar, tur.reservdagar), tur.avresa, namn)
  const kost = kostbehovPerPerson(plan.kostbehov, deltagare)
  const farger = personfarger(kost.map((p) => p.id))
  const helaTuren = matIHelaTuren(plan, namn)
  return (
    <Del rubrik="Mat per dag">
      {kost.length > 0 && (
        <div className="space-y-1 break-inside-avoid">
          <h3 className="break-after-avoid font-sans text-base font-semibold">Kostbehov</h3>
          <ul className="divide-y divide-border">
            {kost.map((p) => (
              <KostbehovRad key={p.id} namn={p.namn} farg={farger.get(p.id)} kost={p.kost} />
            ))}
          </ul>
        </div>
      )}
      {dagar.length === 0 ? (
        <p className="text-muted-foreground">Turen har inga vandringsdagar än.</p>
      ) : (
        <ol className="space-y-4">
          {dagar.map((d) => (
            <li key={d.namn} className="space-y-1 break-inside-avoid">
              <h3 className="break-after-avoid font-sans text-base font-semibold">
                {d.namn}
                {d.datum && `, ${d.datum}`}
              </h3>
              {d.maltider.length === 0 ? (
                <p className="text-muted-foreground">Ingen mat planerad</p>
              ) : (
                <dl className="space-y-1">
                  {d.maltider.map((m) => (
                    <div key={m.etikett} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-3">
                      <dt className="text-muted-foreground">{m.etikett}</dt>
                      <dd>
                        <ul>
                          {m.ratter.map((r, i) => (
                            <li key={i} className="break-words">
                              {r.antal > 1 && `${r.antal} × `}
                              {r.namn}
                              <span className="block text-sm text-muted-foreground">{matradText(r)}</span>
                            </li>
                          ))}
                        </ul>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </li>
          ))}
        </ol>
      )}
      {helaTuren.length > 0 && (
        <div className="space-y-1 break-inside-avoid">
          <h3 className="break-after-avoid font-sans text-base font-semibold">{SNACKS_OCH_FIKA}</h3>
          <ul>
            {helaTuren.map((r, i) => (
              <li key={i} className="break-words">
                {r.antal > 1 && `${r.antal} × `}
                {r.namn}
                <span className="block text-sm text-muted-foreground">{matradText(r)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Del>
  )
}

const TYPTEXT: Partial<Record<Utskriftsrad['typ'], string>> = { forbrukas: 'förbrukning', kropp: 'på kroppen' }

export function Packning({
  deltagare,
  lista,
  vikter,
  utanAlltidMed,
}: {
  deltagare: DeltagareRad[]
  lista: Packlista
  vikter: ReadonlyMap<string, Startvikt>
  /** Alltid med gick inte att hämta och är inte med i vikterna. */
  utanAlltidMed: boolean
}) {
  const barMat = new Set([...vikter].filter(([, v]) => v.mat > 0).map(([id]) => id))
  const { personer, ingenBar } = packPerPerson(lista.rader, lista.status, deltagare, barMat)
  const deladMat = [...vikter.values()].some((v) => v.matAndel > 0)
  const utanVikt = personer.flatMap((p) => p.rader.filter((r) => r.vikt === null).map((r) => `${r.namn} (${p.namn})`))
  return (
    <Del rubrik="Vem bär vad">
      {personer.length === 0 && ingenBar.length === 0 && <p className="text-muted-foreground">Packlistan är tom.</p>}
      {utanVikt.length > 0 && (
        <p className="break-words">
          <span className="font-semibold">Vikt saknas på:</span> {utanVikt.join(', ')}
        </p>
      )}
      {personer.map((p) => (
        <div key={p.id} className="space-y-1 break-inside-avoid-page">
          <h3 className="break-after-avoid font-sans text-base font-semibold">{p.namn}</h3>
          {vikter.has(p.id) && <p className="break-after-avoid text-sm text-muted-foreground">{hallIhop(startviktstext(vikter.get(p.id)!))}</p>}
          <ul>
            {p.rader.map((r) => (
              <li key={r.id} className="flex items-baseline gap-3 py-0.5">
                <span
                  aria-hidden
                  className={cn('flex size-4 shrink-0 translate-y-0.5 items-center justify-center rounded-sm border border-foreground text-xs leading-none', r.packad && 'font-bold')}
                >
                  {r.packad ? '✓' : ''}
                </span>
                <span className="min-w-0 flex-1 break-words">
                  <span className="sr-only">{r.packad ? 'Packad: ' : ''}</span>
                  {r.antal > 1 && `${r.antal} × `}
                  {r.namn}
                  {(r.gemensam || TYPTEXT[r.typ]) && (
                    <span className="text-muted-foreground"> ({[r.gemensam ? 'gemensam' : null, TYPTEXT[r.typ]].filter(Boolean).join(', ')})</span>
                  )}
                </span>
                <span className={cn('shrink-0 tabular-nums', r.vikt === null && 'font-semibold')}>{r.vikt === null ? 'vikt saknas' : formateraVikt(r.vikt)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {personer.length > 0 && (
        <p className="text-sm text-muted-foreground">
          {deladMat && 'Maten som ingen bär än är delad på gruppen i startvikten. '}
          {utanAlltidMed && 'Alltid med gick inte att hämta och är inte med i vikten. '}
          {inteMed(barMat.size > 0, utanBarare(lista.rader))}
        </p>
      )}
      {ingenBar.length > 0 && (
        <div className="space-y-1 break-inside-avoid">
          <h3 className="break-after-avoid font-sans text-base font-semibold">Ingen tar med ännu</h3>
          <p className="break-words">{ingenBar.join(', ')}</p>
        </div>
      )}
    </Del>
  )
}
