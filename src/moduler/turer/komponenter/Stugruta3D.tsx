import { ArrowLeft, ArrowLeftRight, ChevronRight, ExternalLink, PencilLine } from 'lucide-react'
import { useEffect, useEffectEvent, useState } from 'react'
import { Laddar } from '@/components/app/Laddar'
import { Bricka } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { textknappStil, textlankStil } from '@/components/ui/knappStil'
import { datumText } from '@/lib/datum'
import { cn } from '@/lib/utils'
import type { Tur } from '@/lib/typer'
import { useStugforslag, type Egenvag } from '@/moduler/turer/hookar/useStugforslag'
import { TAL } from '@/moduler/turer/komponenter/etappstil'
import { Minikurva } from '@/moduler/turer/komponenter/Hojdkurva'
import { Hojdmeter } from '@/moduler/turer/komponenter/Hojdmeter'
import { Hundvarning } from '@/moduler/turer/komponenter/Hundvarning'
import { Ledtriangel } from '@/moduler/turer/komponenter/UtanforLed'
import { Foljder, type SparaTurandring } from '@/moduler/turer/komponenter/Vistelse'
import { LANG_DAG_KM } from '@/moduler/turer/logik/bytstuga'
import { kanBokas, kmText, type Etappdag } from '@/moduler/turer/logik/etapper'
import { kurvskala } from '@/moduler/turer/logik/etappvy'
import { hundstopp, type Hundpark } from '@/moduler/turer/logik/hundregler'
import { SAMMA_KM, type Stalle3D } from '@/moduler/turer/logik/kart3d'
import { avstandKm, type Dagslinje } from '@/moduler/turer/logik/karta'
import type { Kartplats } from '@/moduler/turer/logik/kartlager'
import { hojdText } from '@/moduler/turer/logik/ledhojd'
import { dagskillnad, forslagsnamn, forslagsprofil, forslagsvia, svart, type Stugforslag } from '@/moduler/turer/logik/stugaitur'
import { oppettider, stugfakta } from '@/moduler/turer/logik/stugfakta'
import { harStugtid, stangdStuga } from '@/moduler/turer/logik/stugtider'

const avrundad = (km: number) => kmText(Math.round(km * 10) / 10).replace(' ', '\u00a0')

/** När stugan är öppen. Det står först, eftersom det avgör om man kan gå dit. Är den stängd när man sover där sägs det överst. */
export function Oppettid({ stalle, avresa, linjer }: { stalle: Stalle3D; avresa: string | null; linjer: readonly Dagslinje[] }) {
  if (stalle.sort !== 'stuga') return null
  const oppet = oppettider(stalle.namn, avresa?.slice(0, 4) ?? null)
  // Nätterna turen har här. Dagen före natten är den som slutar i stugan.
  const natter = linjer.flatMap(({ dag, linje }) => (stalle.dagar.includes(dag.dag) && avstandKm(linje[linje.length - 1], stalle.punkt) < SAMMA_KM && kanBokas(dag.etapp?.boende ?? null) ? [dag] : []))
  const stangt = natter.flatMap((d) => stangdStuga(avresa, d) ?? [])
  const okant = avresa !== null && natter.some((d) => !harStugtid(avresa, d))
  return (
    <>
      {stangt.length > 0 && (
        <p className="mt-1.5 font-semibold text-pretty text-accent-strong">
          Stugan är stängd när ni sover här{stangt[0].oppnar && `, och öppnar ${datumText(stangt[0].oppnar)}`}.{' '}
          <a href={stangt[0].adress} target="_blank" rel="noopener noreferrer" className={textlankStil}>
            Kolla tiderna
            <ExternalLink className="size-4 shrink-0" aria-hidden />
          </a>
        </p>
      )}
      {oppet && <p className="mt-1.5 font-semibold text-pretty">{oppet}</p>}
      {stangt.length === 0 && okant && <p className="mt-1.5 text-pretty">Vi vet inte om stugan är öppen då. Kolla innan ni går.</p>}
    </>
  )
}

/** Det som gäller för stugan: vad som finns där och en länk till dess egen sida. rubrik när det står under vägarna dit. */
export function Stuginfo({ stalle, ikartan, rubrik }: { stalle: Stalle3D; ikartan: Kartplats | null; rubrik: boolean }) {
  const fakta = stalle.sort === 'stuga' ? stugfakta(stalle.namn, ikartan) : null
  if (!fakta) return null
  return (
    <div className={rubrik ? 'mt-4' : 'mt-1.5'}>
      {rubrik && <h4 className="text-lg font-semibold leading-tight">Om stugan</h4>}
      {fakta.text && <p className="text-pretty">{fakta.text}</p>}
      {fakta.lank && (
        <a href={fakta.lank.adress} target="_blank" rel="noopener noreferrer" className={textlankStil}>
          Läs mer hos {fakta.lank.namn}
          <ExternalLink className="size-4 shrink-0" aria-hidden />
        </a>
      )}
    </div>
  )
}

/** Byt stuga. Finns ingen annan stuga som går att nå samma dag visas ingen knapp. */
export function BytKnapp({ stalle, dagar, linjer, dag, onByt }: { stalle: Stalle3D; dagar: readonly Etappdag[]; linjer: readonly Dagslinje[]; dag: number; onByt: () => void }) {
  const svar = useStugforslag(dagar, linjer, stalle.punkt, dag)
  if (svar.lage === 'klar' && svar.forslag.length === 0) return null
  return (
    <Button variant="outline" className="px-3" disabled={svar.lage === 'laddar'} onClick={onByt}>
      <ArrowLeftRight className="size-4" aria-hidden />
      Byt stuga
    </Button>
  )
}

/** Förslagets nummer i samma färg som vägen på kartan. */
function Nummer({ nr }: { nr: number }) {
  return (
    <span aria-hidden className={cn('grid size-7 shrink-0 place-items-center rounded-full bg-(--vag) text-sm font-bold text-background', `nr${nr}`)}>
      {nr + 1}
    </span>
  )
}

/** Hur man kan gå till en stuga som turen inte stannar vid, eller vilka stugor man kan byta den mot, och knappen som lägger in det i turen. */
export function GaHit({
  stalle,
  tur,
  dagar,
  linjer,
  byt,
  hundparker,
  vald: nr,
  onValj,
  onForslag,
  onSpara,
  onRita,
}: {
  stalle: Stalle3D
  tur: Tur
  dagar: readonly Etappdag[]
  linjer: readonly Dagslinje[]
  /** Dagen som slutar i stugan, när man byter den mot en annan. */
  byt: number | null
  /** Parkerna där hunden inte får vara, tom utan hund. */
  hundparker: readonly Hundpark[]
  /** Numret på förslaget man har valt i listan eller på kartan, från 0. */
  vald: number | null
  onValj: (nr: number | null) => void
  /** Ritar förslagen på kartan, när de har räknats ut. */
  onForslag: (forslag: readonly Stugforslag[]) => void
  /** null för den som bara får titta. */
  onSpara: SparaTurandring | null
  onRita: ((egen: Egenvag) => void) | null
}) {
  const svar = useStugforslag(dagar, linjer, stalle.punkt, byt)
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState<string | null>(null)
  const antal = dagar.filter((d) => !d.efterTuren).length
  const rita = useEffectEvent(onForslag)
  useEffect(() => {
    if (svar.lage === 'klar') rita(svar.forslag)
  }, [svar])

  const soker = byt === null ? 'Letar efter vägen hit' : 'Letar efter stugor'
  if (svar.lage === 'laddar') return <Laddar text={soker} className="mt-3"><p className="text-muted-foreground">{soker} …</p></Laddar>
  if (svar.lage === 'fel') return <p role="status" className="mt-3">Det gick inte att räkna ut vägen. Kontrollera uppkopplingen och försök igen.</p>
  const vald = nr === null || svar.forslag.length <= nr ? null : svar.forslag[nr]
  if (vald) {
    const profil = forslagsprofil(vald)
    const stopp = hundstopp(hundparker, vald.dagar.map(({ vag }, i) => ({ dag: vald.forsta + i, linje: vag.linje, led: vag.leder[0] })), tur.avresa)
    return (
      <div className="-mt-1">
        <div className="flex items-center justify-between gap-2">
          <button type="button" className={textknappStil} onClick={() => onValj(null)}>
            <ArrowLeft className="size-4" aria-hidden />
            Alla förslag
          </button>
          {svar.forslag.length > 1 && (
            <div role="group" aria-label="Byt förslag" className="flex">
              {svar.forslag.map((f, i) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={i === nr}
                  aria-label={`Förslag ${i + 1}, ${forslagsnamn(f)}`}
                  onClick={() => {
                    setFel(null)
                    onValj(i)
                  }}
                  className={cn('grid size-11 place-items-center rounded-knapp transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring', i === nr && 'bg-primary-soft')}
                >
                  <Nummer nr={i} />
                </button>
              ))}
            </div>
          )}
        </div>
        <h4 className="text-lg font-semibold leading-tight">{forslagsnamn(vald)}</h4>
        {vald.dagar.length > 1 && <p className="text-pretty text-muted-foreground">{forslagsvia(vald)}</p>}
        <div className="mt-1 flex flex-wrap items-baseline gap-x-4">
          <p className={cn(TAL, 'text-3xl')}>{avrundad(vald.dagar.reduce((s, d) => s + d.vag.langd, 0))}</p>
          {profil && <Hojdmeter profil={profil} />}
        </div>
        {profil && <Minikurva profil={profil} skala={kurvskala(profil)} className="mt-1 h-10 w-full" />}
        <ol aria-label="Dagarna i förslaget" className="mt-1">
          {vald.dagar.map(({ fran, till, vag }, i) => (
            <li key={i} className="border-t border-border py-2 first:border-t-0">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 break-words">
                  <span className="text-sm text-muted-foreground">Dag {vald.forsta + i} </span>
                  <span className="font-semibold">
                    {fran.ort} till {till.ort}
                  </span>
                </span>
                <span className={cn(TAL, 'shrink-0 text-lg')}>{avrundad(vag.langd)}</span>
              </div>
              {vag.profil && (
                <p className="text-sm text-muted-foreground">
                  {hojdText(vag.profil.upp)} upp, {hojdText(vag.profil.ner)} ner
                </p>
              )}
              {vag.langd > LANG_DAG_KM && <Bricka ton="rost">Lång dag</Bricka>}
              {[...vag.texter.map((t) => t.text), ...vag.hinder.map((h) => h.text)].map((text) => (
                <p key={text} className="mt-0.5 text-sm text-pretty text-muted-foreground">
                  {text}
                </p>
              ))}
            </li>
          ))}
        </ol>
        <div className="mt-1 space-y-1 rounded-ruta bg-primary-soft px-4 py-3 text-pretty">
          {vald.borjar && <p>Turen börjar då i {vald.borjar}.</p>}
          {vald.slutar && <p>Turen slutar då i {vald.slutar}.</p>}
          {vald.hoppar.length > 0 && <p>Ni går då inte till {new Intl.ListFormat('sv').format(vald.hoppar)}.</p>}
          {vald.fler === 0 && <p>Turen blir lika många dagar som nu.</p>}
          <Foljder tur={tur} dagar={antal} nya={vald.andring.dagar} bokningar={vald.andring.bokningar} flyttas={vald.fler !== 0 && vald.forsta <= antal} />
          <Hundvarning stopp={stopp} kort />
          <p>Kolla att stugorna på vägen är öppna och boka dem själva.</p>
        </div>
        {fel && (
          <p role="alert" className="mt-2 font-semibold text-accent-strong">
            {fel}
          </p>
        )}
        {onSpara && (
          <div className="sticky -bottom-3 -mx-4 bg-background px-4 pt-3 pb-3">
            <Button
              className="w-full px-3"
              disabled={sparar}
              onClick={async () => {
                setSparar(true)
                setFel(null)
                setFel(await onSpara(vald.andring, byt === null ? `Ni går nu till ${vald.mal.ort}.` : `Dag ${byt} slutar nu i ${vald.mal.ort}.`))
                setSparar(false)
              }}
            >
              {sparar ? 'Sparar …' : byt === null ? 'Lägg in i turen' : `Byt till ${vald.mal.ort}`}
            </Button>
          </div>
        )}
      </div>
    )
  }
  const { forslag, egen } = svar
  if (forslag.length > 0) {
    return (
      <section aria-labelledby="ga-hit" className="mt-3">
        <h4 id="ga-hit" className="text-lg font-semibold leading-tight">
          {byt === null ? 'Så kan ni gå hit' : `Sov någon annanstans dag ${byt}`}
        </h4>
        <p className="mt-0.5 text-sm text-pretty text-muted-foreground">Välj en väg här eller på kartan. Den streckade linjen är turen som den är nu.</p>
        <ul className="mt-1 border-b border-border">
          {forslag.map((f, i) => (
            <li key={f.id} className="border-t border-border">
              <button
                type="button"
                onClick={() => onValj(i)}
                className="flex min-h-14 w-full items-center gap-3 px-1 py-2 text-left transition-colors hover:bg-primary-soft/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                <Nummer nr={i} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-pretty">
                    {byt === null ? forslagsnamn(f) : f.mal.ort} {byt === null && <span className="font-normal">{forslagsvia(f)}</span>}
                  </span>
                  <span className="block text-sm text-muted-foreground">{dagskillnad(f)}</span>
                  {svart(f) && <span className="block text-sm text-muted-foreground">{svart(f)}</span>}
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </section>
    )
  }
  if (byt !== null) return <p className="mt-3 text-pretty">Vi hittar ingen annan stuga som ni kan nå samma dag.</p>
  if (egen) {
    return (
      <div className="mt-3 rounded-ruta bg-accent-soft px-4 py-3">
        <div className="flex gap-2.5 text-pretty">
          <Ledtriangel className="mt-0.5" />
          <p>
            Vi hittar ingen markerad led hit. Från {egen.fran.ort} är det ungefär {Math.round(egen.val.vag.langd)} km fågelvägen. Kolla terräng, vattendrag och väder själva.
          </p>
        </div>
        {onRita && (
          <Button variant="outline" className="mt-3" onClick={() => onRita(egen)}>
            <PencilLine className="size-4" aria-hidden />
            Rita egen väg på kartan
          </Button>
        )}
      </div>
    )
  }
  return <p className="mt-3 text-pretty">Vi hittar ingen väg hit längs markerade leder som passar i turen.</p>
}
