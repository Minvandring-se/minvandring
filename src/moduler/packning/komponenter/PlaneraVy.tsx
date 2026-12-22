import { ClipboardList, Plus } from 'lucide-react'
import { useState } from 'react'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { FlikAntal } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { Sektion } from '@/components/ui/sektion'
import { harReservmat, VemBarMaten, type matdagar, type useMatplan } from '@/moduler/mat'
import { AlltidMedIPacklistan } from '@/moduler/packning/komponenter/AlltidMedIPacklistan'
import { Gasbehov } from '@/moduler/packning/komponenter/Gasbehov'
import { Packrad } from '@/moduler/packning/komponenter/Packrad'
import { Packsummering, type Personvikt } from '@/moduler/packning/komponenter/Packsummering'
import { Saknasrad } from '@/moduler/packning/komponenter/Saknasrad'
import type { AlltidMedSak } from '@/moduler/packning/logik/alltidMed'
import { filtrera, perKategori, type Packfilter, type Saknas } from '@/moduler/packning/logik/packlista'
import type { DeltagareRad, PackradRad, PackstatusRad } from '@/lib/typer'
import { cn } from '@/lib/utils'

const FILTER: readonly { varde: Packfilter; text: string }[] = [
  { varde: 'min', text: 'Min packning' },
  { varde: 'alla', text: 'Alla' },
  { varde: 'gemensamt', text: 'Gemensamt' },
]

/** Det som öppnas ovanpå packlistan. */
export type Packpanel = { typ: 'lagg-till' } | { typ: 'fran-mall' } | { typ: 'spara-mall' } | { typ: 'egen'; rad: PackradRad }

/** Planera: startvikten, packlistan med vem som tar med vad, Vem bär maten och Gas till köket. */
export function PlaneraVy({
  rader,
  status,
  deltagare,
  namn,
  mittId,
  kanAndra,
  sparar,
  personvikter,
  mat,
  dagar,
  vinter,
  egnaSaker,
  saknas,
  onTaMed,
  onTaBort,
  onVisaBehov,
  onOppna,
}: {
  rader: readonly PackradRad[]
  status: ReadonlyMap<string, PackstatusRad>
  deltagare: readonly DeltagareRad[]
  namn: ReadonlyMap<string, string>
  mittId: string | null
  kanAndra: boolean
  sparar: boolean
  personvikter: readonly Personvikt[]
  mat: ReturnType<typeof useMatplan>
  dagar: ReturnType<typeof matdagar>
  vinter: boolean
  egnaSaker: readonly AlltidMedSak[]
  saknas: Saknas | null
  onTaMed: (rad: PackradRad, ta: boolean) => void
  onTaBort: (rad: PackradRad) => void
  onVisaBehov: () => void
  onOppna: (panel: Packpanel) => void
}) {
  const [filter, setFilter] = useState<Packfilter>(mittId ? 'min' : 'alla')
  const synliga = filtrera(rader, filter, mittId)
  const antal = (f: Packfilter) => filtrera(rader, f, mittId).length

  return (
    <>
      {!kanAndra && (
        <p className="text-muted-foreground">Du är läsare. Du kan bocka av det du packar under Packa, välja din egen modell, ta med gemensamma saker, ta och släppa rätter åt dig själv och spara listan som packlista. Ägare och redigerare ändrar listan.</p>
      )}

      {rader.length > 0 && <Packsummering personer={personvikter} mat={mat.lage.lage} reservmat={mat.lage.lage === 'klar' && harReservmat(mat.lage.plan, dagar)} />}

      <Sektion
        rubrik="Packlistan"
        atgard={
          kanAndra && mittId ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => onOppna({ typ: 'fran-mall' })}>
                <ClipboardList className="size-4" aria-hidden />
                Från packlista
              </Button>
              <Button onClick={() => onOppna({ typ: 'lagg-till' })}>
                <Plus className="size-4 text-hjortron-ikon" aria-hidden />
                Lägg till utrustning
              </Button>
            </div>
          ) : undefined
        }
      >
        {saknas && <Saknasrad saknas={saknas} kanTaMed={mittId !== null} sparar={sparar} onTaMed={(r) => onTaMed(r, true)} onVisa={onVisaBehov} />}

        {rader.length > 0 && (
          <div role="tablist" aria-label="Visa" className="flex flex-wrap gap-2">
            {FILTER.filter((f) => f.varde !== 'min' || mittId).map((f) => (
              <button
                key={f.varde}
                type="button"
                role="tab"
                aria-selected={filter === f.varde}
                onClick={() => setFilter(f.varde)}
                className={cn(
                  'inline-flex h-11 items-center gap-2 rounded-full border px-5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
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
        ) : (
          // Kategorierna står i två kolumner på breda skärmar, så att raderna inte blir för långa.
          <div className="grid gap-x-10 gap-y-5 xl:grid-cols-2 xl:items-start">
            {perKategori(synliga).map((k) => (
              <div key={k.nyckel} className="space-y-1">
                <h3 className="text-base font-semibold">{k.etikett}</h3>
                <ul className="divide-y divide-border">
                  {k.rader.map((r) => (
                    <Packrad
                      key={r.id}
                      rad={r}
                      mittId={mittId}
                      status={status}
                      deltagare={deltagare}
                      namn={namn}
                      kanAndra={kanAndra}
                      sparar={sparar}
                      onValjEgen={() => onOppna({ typ: 'egen', rad: r })}
                      onTaMed={(ta) => onTaMed(r, ta)}
                      onTaBort={() => onTaBort(r)}
                    />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {/* Bara i ens egen vy: sakerna läses från profilen och kopieras aldrig till packlistan, som alla ser. */}
        {mittId && egnaSaker.length > 0 && (filter === 'min' || rader.length === 0) && <AlltidMedIPacklistan saker={egnaSaker} />}

        {rader.length > 0 && mittId && (
          <div className="border-t border-border pt-3">
            <Button variant="ghost" className="-ml-3" onClick={() => onOppna({ typ: 'spara-mall' })}>
              <ClipboardList className="size-4" aria-hidden />
              Spara som packlista
            </Button>
          </div>
        )}
      </Sektion>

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
        ) : (
          <Laddfel vad="matplanen" onForsokIgen={mat.laddaOm} />
        ))}

      <Gasbehov personer={deltagare.filter((d) => d.typ === 'person').length} dagar={dagar.length} vinter={vinter} />
    </>
  )
}
