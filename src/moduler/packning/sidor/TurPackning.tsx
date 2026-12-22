import { ClipboardList, Plus, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { Gasbehov } from '@/moduler/packning/komponenter/Gasbehov'
import { Gruppbehov } from '@/moduler/packning/komponenter/Gruppbehov'
import { LaggTillFranMall } from '@/moduler/packning/komponenter/LaggTillFranMall'
import { LaggTillUtrustning } from '@/moduler/packning/komponenter/LaggTillUtrustning'
import { Packrad } from '@/moduler/packning/komponenter/Packrad'
import { Saknasrad } from '@/moduler/packning/komponenter/Saknasrad'
import { Packsummering } from '@/moduler/packning/komponenter/Packsummering'
import { AlltidMedIPacklistan } from '@/moduler/packning/komponenter/AlltidMedIPacklistan'
import { packaAlltidMed, useAlltidMed, useAlltidMedITur } from '@/moduler/packning/hookar/useAlltidMed'
import { useBockar } from '@/moduler/packning/hookar/useBockar'
import { arBockad, bockfelText, medBockar } from '@/moduler/packning/logik/bockar'
import { privataVikter } from '@/moduler/packning/logik/alltidMed'
import { SparaSomMall } from '@/moduler/packning/komponenter/SparaSomMall'
import { ValjEgenModell } from '@/moduler/packning/komponenter/ValjEgenModell'
import { useTur, viktPerDeltagare, kanAndra as rollKanAndra } from '@/moduler/turer'
import { FlikAntal } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { Sektion } from '@/components/ui/sektion'
import { harReservmat, matdagar, matviktPerDeltagare, useMatplan, VemBarMaten } from '@/moduler/mat'
import {
  dubbletterBehovs,
  laggTillPackrader,
  satPackad,
  sparaEgenModell,
  andraPackrad,
  sparaIForradet,
  taBortPackrad,
  taMedGemensam,
  useMittForrad,
  usePacklista,
  type Packlista,
} from '@/moduler/packning/hookar/usePacklista'
import {
  detSomSaknas,
  dubbletter,
  egenModell,
  gemensamModell,
  iPacklistan,
  filtrera,
  forslagSomSaknas,
  medGas,
  packat,
  packradFranForslag,
  packradFranSak,
  packradFranVarden,
  perKategori,
  statusKarta,
  statusnyckel,
  utanBarare,
  type Packfilter,
} from '@/moduler/packning/logik/packlista'
import type { PackradRad } from '@/lib/typer'
import { cn } from '@/lib/utils'
import { arstidFor } from '@/lib/arstid'
import { useDetaljParam } from '@/hooks/useDetaljParam'

const FILTER: readonly { varde: Packfilter; text: string }[] = [
  { varde: 'min', text: 'Min packning' },
  { varde: 'alla', text: 'Alla' },
  { varde: 'gemensamt', text: 'Gemensamt' },
]

const FELTEXT = 'Det gick inte att spara. Kontrollera uppkopplingen och försök igen.'
const TAMED_FEL = 'Det gick inte att ta med saken. Kanske har någon annan redan tagit den. Kontrollera uppkopplingen och försök igen.'

/** Turens packlista: startvikt per person, det gruppen behöver och raderna per kategori med bockar. */
export function TurPackning() {
  const { tur } = useTur()
  const { lage, laddaOm } = usePacklista(tur.id)

  if (lage.lage === 'laddar')
    return (
      <Laddar text="Hämtar packlistan" className="space-y-4">
        <Skelett className="h-32 rounded-lg" />
        <Skelett className="h-72 rounded-lg" />
      </Laddar>
    )
  if (lage.lage === 'fel') return <Laddfel vad="packlistan" onForsokIgen={laddaOm} />
  return <Packvy lista={lage.lista} hamtad={lage.hamtad} laddaOm={laddaOm} />
}

function Packvy({ lista, hamtad, laddaOm }: { lista: Packlista; hamtad: number; laddaOm: () => Promise<void> }) {
  const { tur, deltagare, minRoll, mittUserId } = useTur()
  const kanAndra = rollKanAndra(minRoll)
  const mittId = deltagare.find((d) => d.user_id === mittUserId)?.id ?? null
  const mat = useMatplan(tur.id)
  const forrad = useMittForrad()
  const alltidMed = useAlltidMed()
  const alltidMedITur = useAlltidMedITur(tur.id, mittId)
  const egnaSaker = alltidMed.lage.lage === 'klar' ? alltidMed.lage.data : null
  const [filter, setFilter] = useState<Packfilter>(mittId ? 'min' : 'alla')
  const [panel, setPanel] = useState<{ typ: 'lagg-till' } | { typ: 'fran-mall' } | { typ: 'spara-mall' } | { typ: 'egen'; rad: PackradRad } | null>(null)
  const [fel, setFel] = useState<string | null>(null)
  const [sparar, setSparar] = useState(false)
  // Bockarna syns direkt och sparas i bakgrunden, så de låser inget och väntar inte på varandra.
  const { bockar, bocka, fel: bockfel, stangFel: stangBockfel } = useBockar()

  const { rader } = lista
  const status = useMemo(() => medBockar(lista.status, bockar, hamtad, tur.id, rader, mittId), [lista.status, bockar, hamtad, tur.id, rader, mittId])
  const dagar = useMemo(() => matdagar(tur.dagar, tur.reservdagar), [tur.dagar, tur.reservdagar])
  // Det gruppen behöver öppnas från raden ovanför listan och står i adressen, så att bakåtknappen stänger.
  const behov = useDetaljParam('saknas')
  const antalPersoner = deltagare.filter((d) => d.typ === 'person').length
  const vinter = arstidFor(tur.avresa) === 'vinter'
  const statusMap = useMemo(() => statusKarta(status), [status])
  const namn = useMemo(() => new Map(deltagare.map((d) => [d.id, d.namn])), [deltagare])

  const personvikter = useMemo(() => {
    const matvikt = mat.lage.lage === 'klar' ? matviktPerDeltagare(mat.lage.plan, mat.lage.plan.matdeltagare, dagar) : new Map<string, number>()
    const privat = privataVikter(alltidMedITur.lage.lage === 'klar' ? alltidMedITur.lage.data.summor : new Map(), mittId, egnaSaker)
    const vikter = viktPerDeltagare(rader, status, deltagare, matvikt, privat)
    // Den egna raden först, sedan gruppen i deltagarlistans ordning.
    return [...deltagare]
      .sort((a, b) => Number(b.id === mittId) - Number(a.id === mittId))
      .filter((d) => d.typ === 'person' || (vikter.get(d.id)?.vikt.start ?? 0) > 0)
      .map((d) => ({
        id: d.id,
        namn: d.id === mittId ? `${d.namn} (du)` : d.namn,
        vikt: vikter.get(d.id)!.vikt,
        kategorier: vikter.get(d.id)!.kategorier,
        packat: packat(rader, statusMap, d),
        privat: privat.get(d.id)?.gram,
      }))
  }, [rader, status, statusMap, deltagare, mat.lage, dagar, mittId, alltidMedITur.lage, egnaSaker])

  async function gor(atgard: () => Promise<boolean>, feltext = FELTEXT): Promise<boolean> {
    setFel(null)
    setSparar(true)
    const ok = await atgard()
    setSparar(false)
    if (ok) await laddaOm()
    else setFel(feltext)
    return ok
  }

  const dubblett = dubbletter(rader)
  const ingenTarMed = utanBarare(rader)
  const forslag = medGas(forslagSomSaknas(rader), antalPersoner, dagar.length, vinter)
  const saknas = detSomSaknas(ingenTarMed, dubblett, kanAndra ? forslag : [])
  const taMed = (r: PackradRad) => gor(() => taMedGemensam(r.id, true), TAMED_FEL)

  function visaBehov() {
    setFel(null)
    behov.oppna('1')
  }

  const alltidPackade = alltidMedITur.lage.lage === 'klar' ? alltidMedITur.lage.data : { packade: new Set<string>(), hamtad: 0 }
  const packadeEgna = new Set((egnaSaker ?? []).filter((s) => arBockad(bockar, `alltid:${s.id}`, alltidPackade.packade.has(s.id), alltidPackade.hamtad)).map((s) => s.id))
  const feltext = fel ?? (bockfel.length > 0 ? bockfelText(bockfel) : null)

  const synliga = filtrera(rader, filter, mittId)
  const antal = (f: Packfilter) => filtrera(rader, f, mittId).length

  return (
    <div className="space-y-5">
      {!kanAndra && (
        <p className="text-muted-foreground">Du är läsare. Du kan bocka av det du packar, välja din egen modell, ta med gemensamma saker, ta och släppa rätter åt dig själv och spara listan som packlista. Ägare och redigerare ändrar listan.</p>
      )}

      {rader.length > 0 && <Packsummering personer={personvikter} mat={mat.lage.lage} reservmat={mat.lage.lage === 'klar' && harReservmat(mat.lage.plan, dagar)} />}

      <Sektion
        rubrik="Packlistan"
        atgard={
          kanAndra && mittId ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setPanel({ typ: 'fran-mall' })}>
                <ClipboardList className="size-4" aria-hidden />
                Från packlista
              </Button>
              <Button onClick={() => setPanel({ typ: 'lagg-till' })}>
                <Plus className="size-4 text-hjortron-ikon" aria-hidden />
                Lägg till utrustning
              </Button>
            </div>
          ) : undefined
        }
      >
        {saknas && <Saknasrad saknas={saknas} kanTaMed={mittId !== null} sparar={sparar} onTaMed={taMed} onVisa={visaBehov} />}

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
                      status={statusMap}
                      deltagare={deltagare}
                      namn={namn}
                      kanAndra={kanAndra}
                      sparar={sparar}
                      onBock={(varde) => mittId && bocka({ nyckel: statusnyckel(r.id, mittId), namn: r.namn, varde, spara: (v) => satPackad(r, mittId, v) })}
                      onValjEgen={() => setPanel({ typ: 'egen', rad: r })}
                      onTaMed={(ta) => gor(() => taMedGemensam(r.id, ta), ta ? TAMED_FEL : FELTEXT)}
                      onTaBort={() => gor(() => taBortPackrad(r.id), 'Det gick inte att ta bort. Kontrollera uppkopplingen och försök igen.')}
                    />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {/* Bara i ens egen vy: sakerna läses från profilen och kopieras aldrig till packlistan, som alla ser. */}
        {mittId && egnaSaker && egnaSaker.length > 0 && (filter === 'min' || rader.length === 0) && (
          <AlltidMedIPacklistan
            saker={egnaSaker}
            packade={packadeEgna}
            onBock={(sak, varde) => bocka({ nyckel: `alltid:${sak.id}`, namn: sak.namn, varde, spara: (v) => packaAlltidMed(sak.id, mittId, v) })}
          />
        )}

        {rader.length > 0 && mittId && (
          <div className="border-t border-border pt-3">
            <Button variant="ghost" className="-ml-3" onClick={() => setPanel({ typ: 'spara-mall' })}>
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

      <Gasbehov personer={antalPersoner} dagar={dagar.length} vinter={vinter} />

      {/* Felet syns längst ner på skärmen, nära det man just tryckte på, också långt ner i listan. */}
      {feltext && !behov.id && (
        <div role="alert" className="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-lg items-start gap-3 rounded-lg border border-border bg-card p-3 shadow-soft">
          <p className="min-w-0 flex-1 text-sm text-destructive">{feltext}</p>
          <Button
            variant="ghost"
            size="ikon"
            aria-label="Stäng"
            onClick={() => {
              setFel(null)
              stangBockfel()
            }}
          >
            <X className="size-4" aria-hidden />
          </Button>
        </div>
      )}

      {behov.id && (
        <Gruppbehov
          dubbletter={dubblett}
          utanBarare={ingenTarMed}
          forslag={forslag}
          namn={namn}
          kanAndra={kanAndra}
          kanTaMed={mittId !== null}
          sparar={sparar}
          fel={fel}
          onTaMed={taMed}
          onBehovs={(d) => gor(() => dubbletterBehovs(d.rader.map((r) => r.id)))}
          onLaggTillForslag={(valda) => gor(() => laggTillPackrader(valda.map((f) => packradFranForslag(f, tur.id))))}
          onStang={() => {
            setFel(null)
            behov.stang()
          }}
        />
      )}

      {panel?.typ === 'lagg-till' && mittId && (
        <LaggTillUtrustning
          saker={forrad.saker}
          mittId={mittId}
          iListan={Array.isArray(forrad.saker) ? iPacklistan(forrad.saker, rader, status.filter((s) => s.deltagare_id === mittId)) : undefined}
          onForsokIgen={forrad.forsokIgen}
          onStang={() => setPanel(null)}
          onLaggTill={async (saker, bars) => {
            const ok = await laggTillPackrader(saker.map((s) => packradFranSak(s, tur.id, bars)))
            if (ok) {
              setPanel(null)
              await laddaOm()
            }
            return ok
          }}
          onNySak={async (varden, bars, spara) => {
            const ok = await laggTillPackrader([packradFranVarden(varden, tur.id, bars)])
            if (!ok) return false
            // Packlistan först. Går förrådet inte att spara ligger saken ändå i listan, så panelen stängs och felet
            // säger vad som saknas, så att ett nytt försök inte lägger saken i listan två gånger.
            if (spara && !(await sparaIForradet(varden))) setFel('Saken ligger i packlistan, men sparades inte i Mitt förråd. Lägg till den i Mitt förråd själv.')
            setPanel(null)
            await laddaOm()
            return true
          }}
        />
      )}

      {panel?.typ === 'fran-mall' && <LaggTillFranMall turId={tur.id} sist={Math.max(0, ...rader.map((r) => r.sortering))} onTillagd={laddaOm} onStang={() => setPanel(null)} />}

      {panel?.typ === 'spara-mall' && <SparaSomMall turId={tur.id} forslag={tur.namn} onStang={() => setPanel(null)} />}

      {panel?.typ === 'egen' && mittId && (
        <ValjEgenModell
          rad={panel.rad}
          saker={forrad.saker}
          onForsokIgen={forrad.forsokIgen}
          onStang={() => setPanel(null)}
          onValj={async (sak) => {
            const rad = panel.rad
            const ok = rad.gemensam ? await andraPackrad(rad.id, gemensamModell(sak)) : await sparaEgenModell(egenModell(sak, rad, mittId))
            if (ok) {
              setPanel(null)
              await laddaOm()
            }
            return ok
          }}
          onVikt={
            panel.rad.gemensam
              ? async (gram) => {
                  const ok = await andraPackrad(panel.rad.id, { vikt_g: gram })
                  if (ok) {
                    setPanel(null)
                    await laddaOm()
                  }
                  return ok
                }
              : undefined
          }
        />
      )}
    </div>
  )
}
