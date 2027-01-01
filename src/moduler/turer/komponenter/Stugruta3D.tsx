import { ArrowLeft, ChevronRight, ExternalLink, PencilLine } from 'lucide-react'
import { useState } from 'react'
import { Laddar } from '@/components/app/Laddar'
import { Bricka } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { textknappStil, textlankStil } from '@/components/ui/knappStil'
import { cn } from '@/lib/utils'
import type { Tur } from '@/lib/typer'
import { useStugforslag, type Egenvag } from '@/moduler/turer/hookar/useStugforslag'
import { TAL } from '@/moduler/turer/komponenter/etappstil'
import { Ledtriangel } from '@/moduler/turer/komponenter/UtanforLed'
import { Foljder, type SparaTurandring } from '@/moduler/turer/komponenter/Vistelse'
import { LANG_DAG_KM } from '@/moduler/turer/logik/bytstuga'
import { kmText, type Etappdag } from '@/moduler/turer/logik/etapper'
import type { Stalle3D } from '@/moduler/turer/logik/kart3d'
import type { Dagslinje } from '@/moduler/turer/logik/karta'
import type { Kartplats } from '@/moduler/turer/logik/kartlager'
import { dagskillnad, forslagsnamn, type Stugforslag } from '@/moduler/turer/logik/stugaitur'
import { oppettider, stugfakta } from '@/moduler/turer/logik/stugfakta'

const avrundad = (km: number) => kmText(Math.round(km * 10) / 10).replace(' ', '\u00a0')

/** Det som gäller för stugan: när den är öppen, vad som finns där och en länk till dess egen sida. */
export function Stuginfo({ stalle, ikartan, avresa }: { stalle: Stalle3D; ikartan: Kartplats | null; avresa: string | null }) {
  if (stalle.sort !== 'stuga') return null
  const oppet = oppettider(stalle.namn, avresa?.slice(0, 4) ?? null)
  const fakta = stugfakta(stalle.namn, ikartan)
  if (!oppet && !fakta) return null
  return (
    <div className="mt-1.5">
      {oppet && <p className="font-semibold text-pretty">{oppet}</p>}
      {fakta?.text && <p className="text-pretty">{fakta.text}</p>}
      {fakta?.lank && (
        <a href={fakta.lank.adress} target="_blank" rel="noopener noreferrer" className={textlankStil}>
          Läs mer hos {fakta.lank.namn}
          <ExternalLink className="size-4 shrink-0" aria-hidden />
        </a>
      )}
    </div>
  )
}

/** Hur man kan gå till en stuga som turen inte stannar vid, och knappen som lägger in det i turen. */
export function GaHit({
  stalle,
  tur,
  dagar,
  linjer,
  onVisa,
  onSpara,
  onRita,
}: {
  stalle: Stalle3D
  tur: Tur
  dagar: readonly Etappdag[]
  linjer: readonly Dagslinje[]
  /** Visar förslaget på kartan, eller tar bort det med null. */
  onVisa: (forslag: Stugforslag | null) => void
  /** null för den som bara får titta. */
  onSpara: SparaTurandring | null
  onRita: ((egen: Egenvag) => void) | null
}) {
  const svar = useStugforslag(dagar, linjer, stalle.punkt)
  const [vald, setVald] = useState<Stugforslag | null>(null)
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState<string | null>(null)
  const antal = dagar.filter((d) => !d.efterTuren).length
  function valj(forslag: Stugforslag | null) {
    setVald(forslag)
    setFel(null)
    onVisa(forslag)
  }

  if (svar.lage === 'laddar') return <Laddar text="Letar efter vägen hit" className="mt-3"><p className="text-muted-foreground">Letar efter vägen hit …</p></Laddar>
  if (svar.lage === 'fel') return <p role="status" className="mt-3">Det gick inte att räkna ut vägen hit. Kontrollera uppkopplingen och försök igen.</p>
  if (vald) {
    return (
      <div className="-mt-1">
        <button type="button" className={textknappStil} onClick={() => valj(null)}>
          <ArrowLeft className="size-4" aria-hidden />
          Tillbaka
        </button>
        <h4 className="text-lg font-semibold leading-tight">{forslagsnamn(vald)}</h4>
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
          {vald.hoppar.length > 0 && <p>Ni går då inte till {new Intl.ListFormat('sv').format(vald.hoppar)}.</p>}
          {vald.fler === 0 && <p>Turen blir lika många dagar som nu.</p>}
          <Foljder tur={tur} dagar={antal} nya={vald.andring.dagar} bokningar={vald.andring.bokningar} flyttas={vald.fler !== 0 && vald.forsta <= antal} />
          <p>Kolla att stugorna på vägen är öppna och boka dem själva.</p>
        </div>
        {fel && (
          <p role="alert" className="mt-2 font-semibold text-accent-strong">
            {fel}
          </p>
        )}
        {onSpara && (
          <Button
            className="sticky bottom-0 mt-3 w-full px-3 shadow-lyft"
            disabled={sparar}
            onClick={async () => {
              setSparar(true)
              setFel(null)
              setFel(await onSpara(vald.andring, `Ni går nu till ${vald.mal.ort}.`))
              setSparar(false)
            }}
          >
            {sparar ? 'Sparar …' : 'Lägg in i turen'}
          </Button>
        )}
      </div>
    )
  }
  const { forslag, egen } = svar
  if (forslag.length > 0) {
    return (
      <section aria-labelledby="ga-hit" className="mt-3">
        <h4 id="ga-hit" className="text-lg font-semibold leading-tight">
          Så kan ni gå hit
        </h4>
        <ul className="mt-1 border-b border-border">
          {forslag.map((f) => (
            <li key={f.id} className="border-t border-border">
              <button
                type="button"
                onClick={() => valj(f)}
                className="flex min-h-14 w-full items-center gap-3 px-1 py-2 text-left transition-colors hover:bg-primary-soft/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-pretty">{forslagsnamn(f)}</span>
                  <span className="block text-sm text-muted-foreground">{dagskillnad(f)}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </section>
    )
  }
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
