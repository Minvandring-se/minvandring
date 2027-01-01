import { ArrowRight, Check, ChevronDown } from 'lucide-react'
import { Link, Navigate } from 'react-router'
import { KartaIllustration } from '@/components/illustrationer/KartaIllustration'
import { VagIllustration } from '@/components/illustrationer/VagIllustration'
import { MatIllustration } from '@/components/illustrationer/MatIllustration'
import { AnteckningIllustration } from '@/components/illustrationer/AnteckningIllustration'
import { ForradIllustration } from '@/components/illustrationer/ForradIllustration'
import { TankenIllustration } from '@/components/illustrationer/TankenIllustration'
import { Logotyp } from '@/components/Logotyp'
import { Bildspel } from '@/moduler/start/komponenter/Bildspel'
import { Levande } from '@/moduler/start/komponenter/Levande'
import { PacklistaSmakprov } from '@/moduler/start/komponenter/PacklistaSmakprov'
import { kopplaStig } from '@/moduler/start/komponenter/stig/geometri'
import { Mellanrum, Stigavsnitt } from '@/moduler/start/komponenter/stig/Stigavsnitt'
import { StigProvider } from '@/moduler/start/komponenter/stig/StigProvider'
import { useSession } from '@/moduler/konto'
import { Kontaktlank } from '@/components/Kontaktlank'
import { KONTAKT_MEJL } from '@/lib/kontakt'
import { cn, menyBredd } from '@/lib/utils'

/** Flödet i tre steg direkt under hero. Korten längre ner visar innehållet. */
const floden = [
  { nr: '01', rubrik: 'Skapa er tur', text: 'Välj datum och antal dagar.' },
  { nr: '02', rubrik: 'Bjud in gruppen', text: 'Dela turen med en länk.' },
  { nr: '03', rubrik: 'Planera tillsammans', text: 'Samla packning och måltider.' },
]

const steg = [
  {
    Illustration: KartaIllustration,
    rubrik: 'Planera dagarna',
    text: 'Sätt datum, antal dagar och reservdagar. Bjud in resten av gänget med en länk.',
  },
  {
    Illustration: VagIllustration,
    rubrik: 'Fördela packningen',
    text: 'Skriv packlistan tillsammans och bestäm vem som bär vad. Vikten räknas ut per ryggsäck.',
  },
  {
    Illustration: MatIllustration,
    rubrik: 'Ordna maten',
    text: 'Planera måltiderna dag för dag och få en gemensam inköpslista.',
  },
]

const fordelar = [
  'Alla ser samma plan och samma packlista, i stället för olika versioner av ett ark.',
  'Vikten räknas ut per ryggsäck, så att ni ser vem som bär vad innan ni går.',
  'Du bjuder in gänget med en länk. Ingen behöver dela ett dokument eller fixa behörigheter.',
]

const fragor = [
  {
    fraga: 'Kostar det något?',
    svar: <>Nej, det kostar ingenting att använda MinVandring idag.</>,
  },
  {
    fraga: 'Varför inte bara ett delat ark?',
    svar: (
      <>
        <p>Ett Excel-ark eller Google-dokument fungerar, men MinVandring är gjort för just vandringar:</p>
        <ul className="mt-3 space-y-2">
          {fordelar.map((text) => (
            <li key={text} className="flex gap-2.5">
              <Check className="mt-1 size-4 shrink-0 text-primary" strokeWidth={2.5} aria-hidden />
              {text}
            </li>
          ))}
        </ul>
      </>
    ),
  },
  {
    fraga: 'Behöver alla ha konto?',
    svar: (
      <>
        Den som vill öppna turen skapar ett konto med sin mejladress och ett lösenord. Glömmer du lösenordet kan du få en länk i
        mejlet och välja ett nytt. Du kan också lägga till deltagare utan konto, till exempel en kompis eller hunden, men de kan
        inte själva öppna turen.
      </>
    ),
  },
  {
    fraga: 'Kan jag bara titta på listan utan att ändra?',
    svar: (
      <>
        Ja. Ägaren av turen kan ge dig rollen läsare. Då ser du hela planen och bockar bara av din egen packning. Den som går med
        via inbjudningslänken blir redigerare och kan ändra turen, packningen och maten.
      </>
    ),
  },
  {
    fraga: 'Var lagras min data?',
    svar: (
      <>
        Hos Supabase i Stockholm. Du kan läsa mer i vår{' '}
        <Link to="/integritet" className="font-medium text-primary underline underline-offset-2 hover:text-primary-hover">
          integritetspolicy
        </Link>
        .
      </>
    ),
  },
  {
    fraga: 'Vad är en beta?',
    svar: (
      <>
        Det betyder att MinVandring fortfarande utvecklas. Funktioner kan ändras och ibland kan något krångla. Vi bygger tjänsten
        tillsammans med vandrare, så dina synpunkter gör stor skillnad.
      </>
    ),
  },
]

const fokusPaBild = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pa-bild'
const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const textlank = `rounded-sm underline underline-offset-2 hover:text-foreground ${fokus}`
/** Korten med illustrationer. De är inte klickbara men lyfts lite vid hover. */
const kortKlass =
  'rounded-lg border border-border bg-card shadow-soft transition-[translate,box-shadow] duration-300 ease-out hover:shadow-[0_2px_4px_rgb(31_42_36/0.06),0_14px_32px_rgb(31_42_36/0.12)] motion-safe:hover:-translate-y-1'

/**
 * Leden i luften mellan panelerna, i ordning. Varje bit går från en panel till nästa och börjar på den
 * sida där förra slutade.
 * - Brasan står efter panelen med kortet Ordna maten.
 * - Efter packningen står tältet, och tassavtryck går mot panelen där hunden sitter (Tanken bakom).
 * - Före Vanliga frågor står ett rött ledkors.
 * - Vägvisaren står före den gröna avslutningen.
 */
const [stigBorja, stigPackning, stigTanken, stigFragor] = kopplaStig([
  { id: 'borja', karta: 'skog', detaljer: [{ typ: 'eld', lage: 0.72 }] },
  {
    id: 'packning',
    karta: 'sjo',
    detaljer: [
      { typ: 'talt', lage: 0.3 },
      { typ: 'tassar', lage: 0.7 },
    ],
  },
  { id: 'tanken', karta: 'hostbjorkar', detaljer: [{ typ: 'ledkors', lage: 0.6 }] },
  { id: 'fragor', karta: 'fjall', detaljer: [{ typ: 'gryt', lage: 0.5 }] },
] as const)

/** Upplyft panel för sektionerna mellan hero och avslutningen. */
const panel = 'mx-auto max-w-[75rem] rounded-lg bg-card shadow-soft'
/** Samma panel i sand, för Tanken bakom MinVandring. */
const panelSand = 'mx-auto max-w-[75rem] rounded-lg bg-sand/50 shadow-soft'
/** Luft i panelerna. Lite mindre i nederkant, där innehållet redan slutar med kort eller text. */
const panelLuft = 'px-4 pt-8 pb-7 sm:px-6 sm:pt-11 sm:pb-9 lg:pt-13 lg:pb-11'

/** Kort streck i hjortronorange under rubrikerna. Dekorativt. I en space-y-behållare räknas dess avstånd in. */
function Rubrikstreck({ className = 'mt-4' }: { className?: string }) {
  return <span aria-hidden className={`block h-[3px] w-7 rounded-full bg-hjortron ${className}`} />
}

/** Huvudknappen i hero och i sista sektionen. Ljus knapp, för mörka ytor. */
function PlaneraKnapp({ className = '' }: { className?: string }) {
  return (
    <Link
      to="/skapa-konto"
      className={`inline-flex h-14 items-center gap-3 rounded-knapp bg-pa-bild px-8 font-heading text-lg font-bold text-yta-stark shadow-soft transition-colors [text-shadow:none] hover:bg-pa-bild/90 ${fokusPaBild} ${className}`}
    >
      Planera en vandring
      <ArrowRight className="size-5" aria-hidden />
    </Link>
  )
}

/** Startsidan för den som inte är inloggad. Inloggade skickas direkt till sina turer. */
export function Start() {
  const session = useSession()
  if (session) return <Navigate to="/hem" replace />

  return (
    <StigProvider>
      <header className="absolute inset-x-0 top-0 z-20">
        <nav aria-label="Huvudmeny" className={`${menyBredd} flex items-center justify-between gap-4 py-3 min-[1920px]:py-5`}>
          <Link to="/" className={`flex min-h-11 items-center rounded-md text-pa-bild ${fokusPaBild}`}>
            <Logotyp yta="mork" className="text-xl min-[1920px]:text-2xl" />
          </Link>
          <Link
            to="/logga-in"
            className={`inline-flex h-11 items-center rounded-md border border-pa-bild/70 bg-black/20 px-4 text-sm font-semibold text-pa-bild transition-colors hover:bg-pa-bild/15 min-[1920px]:h-12 min-[1920px]:px-5 min-[1920px]:text-base ${fokusPaBild}`}
          >
            Logga in
          </Link>
        </nav>
      </header>

      <main>
        {/* 80 % av skärmhöjden. På dator aldrig mer än dubbelt så bred som hög, annars syns bara en smal remsa av bilderna
            (vinterbilden behöver både toppen och personen). Då blir bildspelet högre än skärmen på riktigt breda skärmar, men rubriken och knappen syns ändå. */}
        <section
          aria-labelledby="start-rubrik"
          className="relative isolate flex h-[80svh] min-h-[36rem] flex-col text-pa-bild md:max-h-[64rem] md:min-h-[max(36rem,50vw)]"
        >
          <Bildspel />

          <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-4 pt-20 pb-10 text-center [text-shadow:0_1px_14px_rgb(0_0_0/0.35)] sm:pt-24">
            <div className="relative isolate flex flex-col items-center">
              {/* Mobil: mjuk skugga bakom texten och knappen, så att den vita texten klarar kontrastkraven utan att hela bilden dämpas.
                  Mätt mot mobilbilderna: rubriken minst 3:1 och undertexten och länken minst 4,5:1, utan textskuggan. Ändras den: mät igen.
                  Dator: ingen yta över bilden, så att bilderna syns som de är. Där bär textskuggorna läsbarheten. */}
              <div
                aria-hidden
                className="pointer-events-none absolute md:hidden -inset-x-[32%] -inset-y-[36%] -z-10 bg-[radial-gradient(closest-side,rgb(0_0_0/0.44),rgb(0_0_0/0.42)_45%,rgb(0_0_0/0.38)_65%,rgb(0_0_0/0.32)_80%,rgb(0_0_0/0.14)_93%,transparent)]"
              />
              <h1 id="start-rubrik" className="text-[2.6rem] md:[text-shadow:0_1px_3px_rgb(0_0_0/0.45),0_2px_28px_rgb(0_0_0/0.55)] leading-[1.05] font-bold sm:text-6xl lg:text-[clamp(4.5rem,4.2vw,6.5rem)]">
                Planera. Packa. Upplev.
              </h1>
              <p className="mt-5 max-w-xl text-lg font-medium text-pa-bild [text-shadow:0_1px_2px_rgb(0_0_0/0.7),0_0_14px_rgb(0_0_0/0.45)] sm:text-xl md:[text-shadow:0_1px_2px_rgb(0_0_0/0.75),0_0_18px_rgb(0_0_0/0.6),0_0_36px_rgb(0_0_0/0.35)] lg:max-w-[30em] lg:text-[clamp(1.25rem,1vw,1.625rem)]">
                Din nästa vandring börjar här. <span className="sm:block">Samla planen, packningen och maten på ett ställe.</span>
              </p>
              <PlaneraKnapp className="mt-8" />
              <a
                href="#sa-fungerar-det"
                className={`mt-3 inline-flex min-h-11 items-center rounded-md px-2 font-semibold underline decoration-2 underline-offset-4 transition-[text-underline-offset] hover:underline-offset-[6px] [text-shadow:0_1px_3px_rgb(0_0_0/0.6),0_0_12px_rgb(0_0_0/0.4)] md:[text-shadow:0_1px_2px_rgb(0_0_0/0.75),0_0_16px_rgb(0_0_0/0.6),0_0_32px_rgb(0_0_0/0.35)] ${fokusPaBild}`}
              >
                Så fungerar det
              </a>
            </div>
          </div>
        </section>

        {/* Panelerna mellan hero och avslutningen, med sidans bakgrund och leden i luften mellan dem. */}
        <div className="px-3 sm:px-6">
          <Mellanrum />
          {/* Stegen 01–03 och Börja med din nästa tur i samma panel. Hero-länken Så fungerar det hoppar hit. */}
          <div id="sa-fungerar-det" className={`${panel} scroll-mt-4`}>
            <section aria-labelledby="floden-rubrik" className="border-b border-border px-4 sm:px-6">
              <h2 id="floden-rubrik" className="sr-only">
                Så fungerar det
              </h2>
              <ol className="grid divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
                {floden.map(({ nr, rubrik, text }) => (
                  <li key={nr} className="flex items-baseline gap-4 py-7 md:block md:px-8 md:py-12 md:first:pl-0 md:last:pr-0">
                    <span aria-hidden className="w-12 shrink-0 font-heading text-4xl font-semibold text-accent-strong tabular-nums md:block md:text-5xl">
                      {nr}
                    </span>
                    <div className="md:mt-3">
                      <h3 className="text-lg">{rubrik}</h3>
                      <p className="text-muted-foreground">{text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
            <section aria-labelledby="sa-fungerar-rubrik" className={panelLuft}>
              <h2 id="sa-fungerar-rubrik" className="text-3xl font-bold sm:text-4xl">
                Börja med din nästa tur
              </h2>
              <Rubrikstreck />
              <p className="mt-5 max-w-[70ch] text-lg text-muted-foreground">En gemensam plan, från första packlistan till sista dagen.</p>

              <ul className="mt-12 grid gap-6 md:grid-cols-3 lg:mt-14 lg:gap-8">
                {steg.map(({ Illustration, rubrik, text }) => (
                  <li key={rubrik} className={`overflow-hidden ${kortKlass}`}>
                    <Levande>
                      <Illustration className="block aspect-[8/5] w-full" />
                    </Levande>
                    <div className="space-y-2 p-5">
                      <h3 className="text-xl">{rubrik}</h3>
                      <p className="text-muted-foreground">{text}</p>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Det som finns kvar mellan turerna: lärdomarna och ens egen utrustning. */}
              <ul className="mt-6 grid gap-6 md:grid-cols-2 lg:mt-8 lg:gap-8">
                <li className={`overflow-hidden ${kortKlass}`}>
                  <Levande>
                    <AnteckningIllustration className="block aspect-[8/5] w-full" />
                  </Levande>
                  <div className="space-y-2 p-5">
                    <h3 className="text-xl">Kom ihåg till nästa tur</h3>
                    <p className="text-muted-foreground">
                      Skriv ner vad som fungerade och vad ni saknade. Lärdomarna finns kvar när ni planerar nästa tur.
                    </p>
                  </div>
                </li>
                <li className={`overflow-hidden ${kortKlass}`}>
                  <Levande>
                    <ForradIllustration className="block aspect-[8/5] w-full" />
                  </Levande>
                  <div className="space-y-2 p-5">
                    <h3 className="text-xl">Mitt förråd</h3>
                    <p className="text-muted-foreground">
                      Lägg in dina prylar en gång, sorterade i kategorier med vikt och anteckningar. Sedan väljer du bara vad som ska med på
                      nästa tur.
                    </p>
                  </div>
                </li>
              </ul>
            </section>
          </div>
          <Stigavsnitt id={stigBorja.id} bit={stigBorja} />

          <section aria-labelledby="smakprov-rubrik" className={`${panel} ${panelLuft}`}>
            <div className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
              <div className="space-y-6">
                <div className="space-y-2">
                  <p className="text-sm font-semibold tracking-widest text-primary uppercase">Packning med koll</p>
                  <h2 id="smakprov-rubrik" className="text-3xl font-bold sm:text-4xl">
                    Vem tar tältet?
                  </h2>
                  <Rubrikstreck className="mt-2" />
                </div>
                <p className="text-lg text-muted-foreground">
                  Fördela utrustningen och se vad var och en bär. Alla har samma lista inför avfärd.
                </p>
                <Link
                  to="/skapa-konto"
                  className={`inline-flex h-12 items-center gap-2 rounded-md bg-primary px-5 font-semibold text-primary-foreground transition-colors hover:bg-primary-hover ${fokus}`}
                >
                  Gör er packlista
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
              <PacklistaSmakprov />
            </div>
          </section>
          <Stigavsnitt id={stigPackning.id} bit={stigPackning} />

          <section aria-labelledby="tanken-rubrik" className={cn(panelSand, panelLuft, 'sm:px-10 lg:px-12')}>
            <div className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
              <TankenIllustration className="mx-auto block aspect-[8/5] w-full max-w-md" />
              <div className="space-y-5">
                <h2 id="tanken-rubrik" className="text-3xl font-bold sm:text-4xl">
                  Tanken bakom MinVandring
                </h2>
                <Rubrikstreck className="mt-0" />
                <p className="text-lg">
                  Vi är Andreas och Oscar, två vandrare från olika delar av Sverige. Förra gången vi gick i de jämtländska fjällen hade vi
                  planerat i veckor. Listor, chattar, kalkylark. Ändå satt vi där första kvällen med kastrullen framme och insåg att gasen låg
                  kvar i bilen. Vi hade båda trott att den andre tog den.
                </p>
                <p className="text-lg">Som tur var hade vi T-sprit med oss. Men det hade lika gärna kunnat sluta med att vi fick vända.</p>
                <p className="text-lg">
                  Felet var inte att vi planerade för lite. Planen låg bara på för många ställen: i chattar, Word, Excel och Google Docs.
                  Därför bygger vi MinVandring, ett ställe där hela gänget ser samma plan, samma packlista och samma mat. Mindre tid åt att
                  hålla ihop planeringen, mer tid ute på fjället.
                </p>
              </div>
            </div>
          </section>
          <Stigavsnitt id={stigTanken.id} bit={stigTanken} />

          <section aria-labelledby="vanliga-fragor-rubrik" className={`${panel} ${panelLuft}`}>
            <div className="mx-auto max-w-3xl sm:px-6">
              <h2 id="vanliga-fragor-rubrik" className="text-3xl font-bold sm:text-4xl">
                Vanliga frågor
              </h2>
              <Rubrikstreck />
              <div className="mt-10 divide-y divide-border rounded-lg border border-border bg-card">
                {fragor.map(({ fraga, svar }) => (
                  <details key={fraga} className="group">
                    <summary
                      className={`flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-5 py-3 font-heading text-lg font-semibold [&::-webkit-details-marker]:hidden ${fokus} focus-visible:-outline-offset-2`}
                    >
                      {fraga}
                      <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
                    </summary>
                    <div className="px-5 pb-5 text-muted-foreground">{svar}</div>
                  </details>
                ))}
              </div>
              <p className="mt-5 text-muted-foreground">
                MinVandring är en beta. Lämna gärna <Kontaktlank className={textlank}>synpunkter</Kontaktlank>.
              </p>
            </div>
          </section>
          <Stigavsnitt id={stigFragor.id} bit={stigFragor} />

        </div>

        <section aria-labelledby="cta-rubrik" className="bg-yta-stark text-yta-stark-foreground">
          <div className="mx-auto flex max-w-[75rem] flex-col items-center px-4 py-20 text-center sm:px-6 lg:py-28">
            <h2 id="cta-rubrik" className="text-3xl font-bold sm:text-4xl">
              Redo för nästa tur?
            </h2>
            <p className="mt-3 max-w-xl text-lg text-yta-stark-muted">Skapa turen och bjud in resten av gänget med en länk.</p>
            <PlaneraKnapp className="mt-8" />
          </div>
        </section>
      </main>

      <footer className="border-t border-border px-4 py-10 text-center">
        <Logotyp className="justify-center text-xl" />
        <p className="mt-2 text-muted-foreground">För vandringar tillsammans.</p>
        <p className="mx-auto mt-4 max-w-md text-sm text-muted-foreground">
          Det här är en beta. Lämna gärna <Kontaktlank className={textlank}>synpunkter</Kontaktlank>.
        </p>
        <ul className="mt-4 flex flex-wrap justify-center gap-x-6 text-sm text-muted-foreground">
          <li className="inline-flex min-h-11 items-center">
            <Kontaktlank className={`inline-flex min-h-11 items-center ${textlank}`}>Kontakt och feedback</Kontaktlank>
          </li>
          {/* I klartext, så att adressen går att kopiera även utan mejlprogram. */}
          {KONTAKT_MEJL && <li className="inline-flex min-h-11 items-center select-all">{KONTAKT_MEJL}</li>}
          <li>
            <Link to="/integritet" className={`inline-flex min-h-11 items-center ${textlank}`}>
              Integritetspolicy
            </Link>
          </li>
          <li>
            <Link to="/kallor" className={`inline-flex min-h-11 items-center ${textlank}`}>
              Källor
            </Link>
          </li>
        </ul>
      </footer>
    </StigProvider>
  )
}
