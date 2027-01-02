import { Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { DetaljLank } from '@/components/app/DetaljLank'
import { Laddfel } from '@/components/app/Laddfel'
import { Skelett } from '@/components/app/Laddar'
import { Ikon } from '@/components/ikoner/Ikon'
import { Band, Bandrubrik, BANDLUFT } from '@/components/ui/band'
import { Button } from '@/components/ui/button'
import { knappStil, textlankStil } from '@/components/ui/knappStil'
import { SokFalt } from '@/components/ui/sokfalt'
import { Hojdkurvor } from '@/components/ui/hojdkurvor'
import { Landskapsbild } from '@/moduler/start/komponenter/Landskapsbild'
import { Rostruta } from '@/moduler/start/komponenter/Rostruta'
import { SokTillNyTur } from '@/moduler/start/komponenter/SokTillNyTur'
import type { HemTur } from '@/moduler/start/hookar/useHem'
import { fornamn, hemruta } from '@/moduler/start/logik/hem'
import { efteratAdress, EfterTurenKort, Ledkurva, turdelAdress, useLedlank, useNyTur, type Ledforslag } from '@/moduler/turer'
import { grundAdress, type Grunddel } from '@/moduler/utrustning'
import { initialer, uppraknade } from '@/lib/texter'
import { cn } from '@/lib/utils'

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring'

type Grunden = readonly (Grunddel & { finns: boolean })[]

/**
 * Sidan Hem, byggd av band: fotot med hälsningen, den rostfärgade rutan (nästa tur, eller Ny tur när ingen finns) och frågan
 * om turen som nyss tog slut, Hitta din nästa vandring, Fyll på ditt förråd, Veckans recept och Vem går du med. Allt kommer in som props, så att
 * sidan går att rita utan databas. Att göra inför turen står i turens översikt, inte här.
 */
export function HemVy({
  namn,
  idag,
  turer,
  nasta,
  senast = null,
  led,
  recept,
  grunden,
  vanner,
  efterTuren = null,
}: {
  namn: string
  idag: string
  turer: HemTur[] | null | 'fel'
  nasta: HemTur | null
  /** Turen som tog slut senast. */
  senast?: HemTur | null
  /** Veckans led. */
  led: Ledforslag | null
  /** Veckans recept, med bilden utan botten när den finns. */
  recept: { id: string; namn: string; bild: string | null } | null
  grunden: Grunden | null | 'fel'
  /** Vännernas namn. Tom medan de hämtas. */
  vanner: readonly string[]
  /** Turen som nyss tog slut, när man inte har svarat på frågorna. */
  efterTuren?: { id: string; namn: string; inteNu: () => void } | null
}) {
  const utanTurer = Array.isArray(turer) && turer.length === 0
  return (
    <div data-hel-bredd>
      <Topp namn={namn} idag={idag} turer={turer} nasta={nasta} senast={senast} efterTuren={efterTuren} />
      <Hitta rubrik={utanTurer ? 'Hitta en led' : 'Hitta din nästa vandring'} led={led} />
      {grunden !== 'fel' && <Forrad grunden={grunden} />}
      {recept && <VeckansRecept recept={recept} />}
      <Vanner namn={namn} vanner={vanner} />
    </div>
  )
}

/** Fotot som tonar ut i sidan, med hälsningen och den rostfärgade rutan. Snö i ljust läge och norrsken i mörkt. */
function Topp({ namn, idag, turer, nasta, senast, efterTuren }: Pick<Parameters<typeof HemVy>[0], 'namn' | 'idag' | 'turer' | 'nasta' | 'senast' | 'efterTuren'>) {
  const nyTur = useNyTur().lank()
  const hej = fornamn(namn)
  const ruta = hemruta(nasta, senast ?? null, idag)
  const foto = 'absolute inset-0 size-full object-cover'
  return (
    <section data-toppfoto aria-labelledby="hem-rubrik" className={cn('relative isolate pt-[4.875rem] pb-11 lg:pt-10 lg:pb-16', BANDLUFT)}>
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-75 mask-[linear-gradient(#000_38%,transparent_82%)] lg:h-82">
        {/* Bilden för det andra läget är dold och hämtas aldrig (lazy). */}
        <picture className="mork:hidden">
          <source media="(min-width: 64rem)" srcSet="/hero/7-vinterfjall-bred-1280.webp 1280w, /hero/7-vinterfjall-bred-1920.webp 1920w, /hero/7-vinterfjall-bred-2560.webp 2560w" sizes="100vw" />
          <img src="/hero/7-vinterfjall-mobil-900.webp" alt="" loading="lazy" decoding="async" className={cn(foto, 'object-[50%_58%] lg:object-[50%_0%]')} />
        </picture>
        <picture className="hidden mork:block">
          <source media="(min-width: 64rem)" srcSet="/hero/5-norrsken-1280.webp 1280w, /hero/5-norrsken-1920.webp 1920w, /hero/5-norrsken-2560.webp 2560w" sizes="100vw" />
          <img src="/hero/5-norrsken-mobil-900.webp" alt="" loading="lazy" decoding="async" className={cn(foto, 'object-[45%_50%] brightness-[0.66] lg:object-[50%_62%]')} />
        </picture>
        <span className="absolute inset-0 bg-linear-to-b from-background/50 to-background/10 to-70% mork:hidden" />
      </div>
      <div className="mx-auto w-full max-w-[75rem]">
        <h1 id="hem-rubrik" className="text-[2.875rem] leading-none tracking-[-0.035em] break-words lg:pr-36 lg:text-7xl">
          {hej ? `Hej ${hej}!` : 'Hej!'}
        </h1>
        {/* Alla rader är lika höga, så att frågan om turen blir lika hög som rutan ovanför. */}
        <div className="mt-8.5 grid auto-rows-fr gap-3 lg:mt-11 lg:gap-4">
          {turer === null && <Skelett className="h-30 rounded-[1.375rem] lg:h-41" />}
          {turer === 'fel' && (
            <div className="rounded-[1.375rem] bg-background p-5">
              <Laddfel vad="dina turer" onForsokIgen={() => window.location.reload()} />
            </div>
          )}
          {Array.isArray(turer) &&
            (ruta.till === 'turen' && nasta ? (
              <Rostruta rad={ruta.rad} stort={ruta.stort} ikon="pil" to={turdelAdress(nasta.id, 'oversikt')} />
            ) : (
              <Rostruta rad={ruta.rad} stort={ruta.stort} ikon="plus" to={nyTur.to} state={nyTur.state} />
            ))}
          {efterTuren && (
            <EfterTurenKort
              namn={efterTuren.namn}
              onInteNu={efterTuren.inteNu}
              knapp={
                <Link to={efteratAdress(efterTuren.id)} className={knappStil()}>
                  Svara på frågorna
                </Link>
              }
            />
          )}
        </div>
      </div>
    </section>
  )
}

/** Sökningen, fotona till de tre landskapen och veckans led. En led visas på kartan, och en stuga eller plats öppnar Ny tur med den ifylld. */
function Hitta({ rubrik, led }: { rubrik: string; led: Ledforslag | null }) {
  const tillLed = useLedlank()
  const ledlank = led && tillLed(led.led)
  return (
    <Band tonad rubrikId="hitta">
      <div className="space-y-5.5">
        <div className="grid gap-5 lg:grid-cols-2 lg:items-end lg:gap-10">
          <Bandrubrik id="hitta">{rubrik}</Bandrubrik>
          <SokTillNyTur />
        </div>
        <div className="-mx-4 grid grid-cols-2 gap-1 sm:-mx-6 lg:mx-0 lg:grid-cols-[1.5fr_1fr] lg:grid-rows-[13.125rem_13.125rem] lg:gap-4">
          <Landskapsbild stor landskap="fjall" namn="Fjäll" text="Kungsleden, Padjelantaleden och fler" className="col-span-2 h-54 lg:col-span-1 lg:row-span-2 lg:h-auto" />
          <Landskapsbild landskap="kust" namn="Kust" text="Kullaleden och fler" className="h-39 lg:h-auto" />
          <Landskapsbild landskap="skog" namn="Skog" text="Gotaleden och fler" className="h-39 lg:h-auto" />
        </div>
        {led && ledlank && (
          <Link to={ledlank.to} state={ledlank.state} className={cn('group mt-7 grid gap-3 rounded-sm lg:mt-10 lg:grid-cols-[1fr_1.1fr] lg:items-end lg:gap-12', fokus)}>
            <span className="block min-w-0">
              <span className="block text-muted-foreground">Veckans led</span>
              <span className="mt-0.5 block text-[1.75rem] leading-[1.08] font-bold tracking-[-0.028em] break-words group-hover:underline group-hover:underline-offset-4 lg:text-4xl">{led.led}</span>
              <span className="mt-1.5 block">
                <b>{led.km} km.</b> <span className="text-muted-foreground">{led.vag}</span>
              </span>
            </span>
            <Ledkurva led={led.led} max={led.hogst ?? 1} className="h-18 lg:h-24" />
          </Link>
        )}
      </div>
    </Band>
  )
}

/** De sex sakerna i grunden: fylld cirkel när den finns i förrådet, streckad med plus när den är kvar. */
function Forrad({ grunden }: { grunden: Grunden | null }) {
  const navigate = useNavigate()
  const [sok, setSok] = useState('')
  const klara = grunden?.filter((g) => g.finns).length ?? 0
  const kvar = grunden?.find((g) => !g.finns)
  const text =
    klara === 0
      ? 'Lägg in det du har hemma. Då går det snabbt att packa din första tur.'
      : grunden && !kvar
        ? 'Hela grunden är klar. Ju mer du har här, desto snabbare packar du nästa tur.'
        : `${klara} av 6 i grunden är klara. Ju mer du har här, desto snabbare packar du nästa tur.`

  function skicka(e: FormEvent) {
    e.preventDefault()
    if (kvar && sok.trim()) void navigate(grundAdress(kvar, sok))
  }

  const lank = (
    <Link to="/forrad" className={textlankStil}>
      Öppna förrådet
    </Link>
  )
  return (
    <Band rubrikId="fyll-pa">
      <div className="flex items-end justify-between gap-6">
        <Bandrubrik id="fyll-pa" text={grunden ? text : 'Hämtar ditt förråd …'}>
          Fyll på ditt förråd
        </Bandrubrik>
        <span className="shrink-0 max-lg:hidden">{lank}</span>
      </div>
      <ul className="mt-6.5 grid grid-cols-3 gap-x-2.5 gap-y-5.5 lg:mt-9 lg:grid-cols-6">
        {grunden
          ? grunden.map((g) => (
              <li key={g.nyckel}>
                <Link to={g.finns ? '/forrad' : grundAdress(g)} aria-label={`${g.namn}, ${g.finns ? 'finns i förrådet' : 'lägg till'}`} className={cn('group flex flex-col items-center gap-2 rounded-md text-center', fokus)}>
                  <span
                    className={cn(
                      'relative flex size-22 items-center justify-center rounded-full transition-colors lg:size-28',
                      g.finns ? 'bg-primary-soft text-primary' : 'border-3 border-dashed border-accent text-accent group-hover:bg-accent-soft',
                    )}
                  >
                    <Ikon namn={g.ikon} storlek={48} className="lg:size-14" />
                    {!g.finns && (
                      <span className="absolute -right-1 -bottom-1 flex size-8 items-center justify-center rounded-full bg-accent text-background">
                        <Plus className="size-4.5" strokeWidth={3} aria-hidden />
                      </span>
                    )}
                  </span>
                  <span className={cn(!g.finns && 'font-bold')}>{g.namn}</span>
                </Link>
              </li>
            ))
          : Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="flex flex-col items-center gap-2">
                <Skelett className="size-22 rounded-full lg:size-28" />
                <Skelett className="h-6 w-16" />
              </li>
            ))}
      </ul>
      {kvar && (
        <form onSubmit={skicka} role="search" className="mt-8 grid gap-3.5 lg:mt-11 lg:grid-cols-[1fr_1.2fr] lg:items-center lg:gap-10">
          <p className="text-[1.5625rem] leading-[1.12] font-bold tracking-[-0.02em] lg:text-3xl">{kvar.fraga}</p>
          <div className="flex gap-2">
            <SokFalt etikett={`${kvar.fraga} Sök märke eller modell`} doldEtikett varde={sok} onAndra={setSok} placeholder="Sök märke eller modell" className="min-w-0 flex-1" />
            {sok.trim() && (
              <Button type="submit" className="h-14">
                Sök
              </Button>
            )}
          </div>
        </form>
      )}
      <p className="mt-4 lg:hidden">{lank}</p>
    </Band>
  )
}

/** Veckans recept: maten direkt på bandet, utan ram. Receptet öppnas där man står. */
function VeckansRecept({ recept }: { recept: { id: string; namn: string; bild: string | null } }) {
  return (
    <Band tonad>
      <DetaljLank param="recept" varde={recept.id} className={cn('group flex items-center gap-4.5 rounded-sm lg:gap-14', fokus)}>
        {recept.bild && <img src={recept.bild} alt="" width={720} height={370} loading="lazy" decoding="async" className="h-auto max-h-24 w-36 shrink-0 object-contain lg:max-h-56 lg:w-82" />}
        <span className="min-w-0">
          <span className="block text-muted-foreground">Veckans recept</span>
          <span className="mt-1 block text-[1.5625rem] leading-[1.06] font-bold tracking-[-0.03em] break-words hyphens-auto group-hover:underline group-hover:underline-offset-4 lg:text-[2.875rem]">{recept.namn}</span>
        </span>
      </DetaljLank>
    </Band>
  )
}

const PLATSER = 4

/** Du och dina vänner som cirklar som ligger över varandra, med streckade cirklar för dem som kan komma med. */
function Vanner({ namn, vanner }: { namn: string; vanner: readonly string[] }) {
  // Minst en plats är alltid ledig.
  const med = vanner.slice(0, PLATSER - 2)
  const cirkel = 'flex size-17 items-center justify-center rounded-full text-[1.625rem] font-bold shadow-[0_0_0_5px_var(--color-background)] lg:size-23 lg:text-[2.125rem]'
  return (
    <Band rubrikId="vem-gar-du-med" className="relative isolate">
      <Hojdkurvor
        variant="band"
        sken={false}
        linje="stroke-primary opacity-20"
        className="-z-10 mask-[linear-gradient(transparent,#000_30%,#000_60%,transparent)] lg:left-auto lg:w-205"
      />
      <div className="flex flex-col-reverse gap-5.5 py-4 lg:flex-row lg:items-center lg:justify-between lg:gap-12 lg:py-9">
        <div className="space-y-5 lg:space-y-6">
          <h2 id="vem-gar-du-med" className="text-[2.375rem] leading-none tracking-[-0.035em] lg:text-[3.25rem]">
            Vem går du med?
          </h2>
          <Link to="/vanner" className={cn(knappStil({ size: 'lg' }))}>
            Bjud in en vän
          </Link>
        </div>
        <Link to="/vanner" aria-label={med.length ? `Du, ${uppraknade(med)}. Lägg till fler vänner` : 'Lägg till vänner'} className={cn('flex w-max -space-x-3 rounded-full lg:-space-x-4', fokus)}>
          <span className={cn(cirkel, 'bg-primary text-primary-foreground')}>{initialer(fornamn(namn))}</span>
          {med.map((v, i) => (
            <span key={`${v}${i}`} className={cn(cirkel, 'bg-primary-soft text-primary')}>
              {initialer(fornamn(v))}
            </span>
          ))}
          {Array.from({ length: PLATSER - 1 - med.length }, (_, i) => (
            <span key={i} className={cn(cirkel, 'border-3 border-dashed border-accent bg-background text-accent')}>
              {i === 0 && <Plus className="size-6 lg:size-7.5" strokeWidth={2.6} aria-hidden />}
            </span>
          ))}
        </Link>
      </div>
    </Band>
  )
}
