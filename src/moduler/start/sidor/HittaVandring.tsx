import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { BANDLUFT } from '@/components/ui/band'
import { Button } from '@/components/ui/button'
import { Flikrad } from '@/components/ui/flikrad'
import { textlankStil } from '@/components/ui/knappStil'
import { Select } from '@/components/ui/select'
import { Valchips } from '@/components/ui/valchips'
import { Laddfel } from '@/components/app/Laddfel'
import { useSidtitel } from '@/hooks/useSidtitel'
import { Landskapsfoto } from '@/moduler/start/komponenter/Landskapsbild'
import { SokTillNyTur } from '@/moduler/start/komponenter/SokTillNyTur'
import { dagarFor, filtreraLeder, LANDSKAP, lanMedLeder, LANGDER, Ledkurva, useHittaleder, useLedlank, type Hittaled, type Landskap, type Langd } from '@/moduler/turer'
import { cn } from '@/lib/utils'

/** Skalan i höjdkurvorna är aldrig mindre än så här, så att en led vid havet inte ser ut som ett fjäll. */
const MINSTA_TOPP = 400

/** Så många leder visas åt gången, så att höjdkurvorna hämtas efter hand. */
const PORTION = 15

const RUNDA = [{ nyckel: '1', namn: 'Börjar och slutar på samma ställe' }]

/**
 * Hitta: alla leder i Sverige, förslagen först. Landskapet, längden, om man går runt och länet ligger i adressen
 * (?landskap=fjall&langd=dag&runda=1&lan=Hallands+län), så att de är kvar när man går tillbaka hit. Ett tryck på en led
 * visar den på kartan över hela skärmen, och där går det att planera en tur på den.
 */
export function HittaVandring() {
  const [parametrar, setParametrar] = useSearchParams()
  const { leder: alla, lage, forsokIgen } = useHittaleder()
  const vald = LANDSKAP.find((l) => l.nyckel === parametrar.get('landskap'))
  const landskap: Landskap | '' = vald?.nyckel ?? ''
  const langd: Langd | '' = LANGDER.find((l) => l.nyckel === parametrar.get('langd'))?.nyckel ?? ''
  const runda = parametrar.get('runda') === '1'
  const lan = parametrar.get('lan') ?? ''
  const rubrik = vald?.namn ?? 'Alla leder'
  useSidtitel(`Hitta, ${rubrik}`)

  const nyckel = parametrar.toString()
  const [visade, setVisade] = useState({ nyckel, antal: PORTION })
  const antal = visade.nyckel === nyckel ? visade.antal : PORTION
  const leder = filtreraLeder(alla, { landskap, langd, runda, lan })
  const synliga = leder.slice(0, antal)
  const topp = Math.max(MINSTA_TOPP, ...synliga.map((l) => l.hogst ?? 0))
  const ledlank = useLedlank()

  const med = (namn: string, varde: string) => {
    const ny = new URLSearchParams(parametrar)
    if (varde) ny.set(namn, varde)
    else ny.delete(namn)
    return ny
  }
  const valj = (namn: string) => (varde: string) => setParametrar(med(namn, varde), { replace: true, preventScrollReset: true })
  const flik = (varde: string) => `/hitta-vandring?${med('landskap', varde).toString()}`.replace(/\?$/, '')
  const filter = langd || runda || lan

  return (
    <div data-hel-bredd>
      <div className={cn('relative flex h-65 items-end overflow-hidden pb-5 text-pa-bild lg:h-90 lg:pb-9', BANDLUFT)}>
        <Landskapsfoto key={landskap} landskap={landskap || 'fjall'} sizes="100vw" direkt />
        <h1 className="relative mx-auto w-full max-w-[75rem] text-[4rem] leading-none tracking-[-0.045em] text-pa-bild lg:text-8xl">{rubrik}</h1>
      </div>
      <div className={cn('pt-3 pb-12 lg:pt-6 lg:pb-18', BANDLUFT)}>
        <div className="mx-auto w-full max-w-[75rem] space-y-9 lg:space-y-13">
          <div className="space-y-5">
            <Flikrad
              etikett="Landskap"
              aktiv={landskap || 'alla'}
              flikar={[...LANDSKAP.map((l) => ({ nyckel: l.nyckel as string, namn: l.namn, till: flik(l.nyckel) })), { nyckel: 'alla', namn: 'Alla', till: flik('') }]}
              lank={{ replace: true }}
            />
            <div className="space-y-3">
              <p className="text-xl font-bold">Hur länge vill ni vara ute?</p>
              <Valchips etikett="Hur länge vill ni vara ute?" alla="Alla" val={LANGDER} vald={langd} onValj={valj('langd')} />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Valchips etikett="Runda" val={RUNDA} vald={runda ? '1' : ''} onValj={valj('runda')} />
              <Select aria-label="Län" className="sm:w-64" value={lan} onChange={(e) => valj('lan')(e.target.value)}>
                <option value="">Hela Sverige</option>
                {[...new Set([...lanMedLeder(alla), ...(lan ? [lan] : [])])].map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </Select>
            </div>
          </div>
          <div className="space-y-8 lg:space-y-10">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
              <p role="status" className="text-lg font-bold">
                {lage === 'laddar' ? 'Hämtar alla leder …' : leder.length === 0 ? 'Ingen led passar' : `${leder.length} ${leder.length === 1 ? 'led' : 'leder'}`}
              </p>
              {filter && (
                <button type="button" className={textlankStil} onClick={() => setParametrar(landskap ? { landskap } : {}, { replace: true, preventScrollReset: true })}>
                  Rensa valen
                </button>
              )}
            </div>
            {lage === 'fel' && <Laddfel vad="alla leder" onForsokIgen={forsokIgen} />}
            {leder.length === 0 && lage === 'klar' && <p className="text-muted-foreground">Välj ett annat län eller en annan längd.</p>}
            <ul className="space-y-10 lg:space-y-13">
              {synliga.map((l) => (
                <Led key={l.led} led={l} topp={topp} lank={ledlank(l.led)} />
              ))}
            </ul>
            {leder.length > antal && (
              <Button variant="outline" className="w-full sm:w-auto" onClick={() => setVisade({ nyckel, antal: antal + PORTION })}>
                Visa fler leder
              </Button>
            )}
          </div>
          <section aria-labelledby="annan-led" className="grid gap-4 border-t border-border pt-9 lg:grid-cols-2 lg:items-end lg:gap-12">
            <h2 id="annan-led" className="text-[1.5625rem] leading-tight lg:text-3xl">
              Hittar ni inte rätt led?
            </h2>
            <SokTillNyTur />
          </section>
          <p className="text-sm text-muted-foreground">Lederna och längderna kommer från OpenStreetMap och Naturvårdsverket. Dagarna är räknade på 15 km om dagen.</p>
        </div>
      </div>
    </div>
  )
}

function Led({ led, topp, lank }: { led: Hittaled; topp: number; lank: ReturnType<ReturnType<typeof useLedlank>> }) {
  const dagar = dagarFor(led)
  return (
    <li>
      <Link
        to={lank.to}
        state={lank.state}
        className="group grid gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring lg:grid-cols-[1fr_1.3fr] lg:items-end lg:gap-12"
      >
        <span className="block min-w-0">
          <span className="block text-[1.75rem] leading-[1.08] font-bold tracking-[-0.025em] break-words group-hover:underline group-hover:underline-offset-4 lg:text-[2.125rem]">{led.led}</span>
          <span className="mt-1.5 block">
            {led.km && <b>{led.km} km. </b>}
            <span className="text-muted-foreground">
              {[led.vag, led.land ?? (led.lan.length === 1 ? led.lan[0] : null)].filter(Boolean).join(', ')}
              {dagar > 1 && (
                <>
                  <br />
                  Ungefär {dagar} dagar
                </>
              )}
            </span>
          </span>
        </span>
        {led.km && <Ledkurva led={led.led} max={topp} dagstur={dagar === 1} varv={led.varv} className={dagar === 1 ? 'h-12 lg:h-16' : 'h-17 lg:h-21'} />}
      </Link>
    </li>
  )
}
