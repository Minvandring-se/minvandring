import { CalendarDays, ChevronLeft, Flag, MapPin, Pencil, Printer, Route, UserPlus, type LucideIcon } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { useApp } from '@/hooks/useApp'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { Namnbrickor } from '@/components/app/Namnbricka'
import { TillbakaLank } from '@/moduler/turer/komponenter/Tillbaka'
import { Bricka } from '@/components/ui/bricka'
import { Flikrad } from '@/components/ui/flikrad'
import { knappStil, ikonKnappStil } from '@/components/ui/knappStil'
import { Bildkort, Kortbild } from '@/components/ui/bildkort'
import { arProfilbildHamtad, useProfilbilder } from '@/moduler/konto'
import { ROLLNAMN, kanAndra, type Roll } from '@/moduler/turer/logik/roller'
import { aktivTurdel, BYGGDA_TURDELAR, turdelAdress } from '@/moduler/turer/logik/turdelar'
import { avfardEtikett, deltagarNamn, lokaltDatum, turfakta, type Turfakta } from '@/moduler/turer/logik/turlista'
import type { DeltagareRad, Tur } from '@/lib/typer'
import { arstidFor, arstidsbild } from '@/lib/arstid'
import { cn } from '@/lib/utils'

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

const FAKTAIKON: Record<Turfakta['nyckel'], LucideIcon> = { datum: CalendarDays, dagar: Route, plats: MapPin, start: Flag }

/**
 * Turens huvud på alla flikar: åtgärderna (Skriv ut, Bjud in och Ändra), turen (namn, datum, vandringsdagar,
 * reservdagar, destination, startpunkt och deltagarna) med den tecknade
 * bildrutan, och flikraden. På dator står texten till vänster och bilden till höger. I mobil ligger bilden överst
 * och turens kort delvis ovanpå den.
 */
export function TurHuvud({ tur, deltagare, minRoll }: { tur: Tur; deltagare: DeltagareRad[]; minRoll: Roll | null }) {
  const { state } = useLocation()
  const { bildUppdaterad } = useApp()
  const bilder = useProfilbilder(deltagare.map((d) => d.user_id), bildUppdaterad)
  const personer = deltagare
    .filter((d) => d.typ === 'person')
    .map((d) => ({ namn: d.namn, bild: d.user_id ? bilder[d.user_id] : null, laddar: !!d.user_id && !arProfilbildHamtad(d.user_id) }))
  const etikett = avfardEtikett(tur, lokaltDatum())
  const farBjudaIn = minRoll !== null && kanAndra(minRoll)
  // Bjud in leder till Deltagare på översikten, där inbjudan öppnas direkt.
  const bjudIn = `${turdelAdress(tur.id, 'oversikt')}#bjud-in`
  // Ändra öppnar Ändra turen där man står (?andra=1), i samma lilla ruta som Välj datum. Rutan visas av TurRam.
  const andra = useDetaljParam('andra').lank('1')
  const fakta = turfakta(tur)

  return (
    <div className="space-y-4 lg:space-y-6">
      {/* Brödsmulor och åtgärder från sm. I mobil ligger Tillbaka, Ändra och Bjud in på bilden. Från sm kan bilden stå bredvid
          texten, och då skulle de runda knapparna hamna på bildens kant. */}
      <div className="hidden flex-wrap items-center justify-between gap-3 sm:flex">
        <nav aria-label="Brödsmulor" className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
          <TillbakaLank className={cn('inline-flex min-h-11 items-center rounded-md hover:text-foreground', fokus)}>Mina turer</TillbakaLank>
          <span aria-hidden>/</span>
          <span className="min-w-0 truncate font-medium text-foreground" aria-current="page">
            {tur.namn}
          </span>
        </nav>
        <div className="flex flex-wrap gap-2">
          <Link to={`/tur/${tur.id}/utskrift`} className={knappStil({ variant: 'outline' })}>
            <Printer className="size-4" aria-hidden />
            Skriv ut
          </Link>
          {farBjudaIn && (
            <Link to={bjudIn} state={state} className={knappStil({ variant: 'outline' })}>
              <UserPlus className="size-4" aria-hidden />
              Bjud in
            </Link>
          )}
          {farBjudaIn && (
            <Link to={andra.to} state={andra.state} className={knappStil({ variant: 'outline' })}>
              <Pencil className="size-4" aria-hidden />
              Ändra
            </Link>
          )}
        </div>
      </div>

      <Bildkort
        element="section"
        aria-labelledby="tur-namn"
        bild={<Kortbild {...arstidsbild(arstidFor(tur.avresa))} forst />}
        paBilden={
          <>
            {/* I mobil: Tillbaka och Bjud in som runda knappar på bilden. */}
            <div className="absolute inset-x-2 top-2 flex justify-between sm:hidden">
              <TillbakaLank aria-label="Tillbaka till Mina turer" className={ikonKnappStil({ yta: 'paBild' })}>
                <ChevronLeft className="size-5" aria-hidden />
              </TillbakaLank>
              {farBjudaIn && (
                <div className="flex gap-2">
                  <Link to={andra.to} state={andra.state} aria-label="Ändra turen" className={ikonKnappStil({ yta: 'paBild' })}>
                    <Pencil className="size-5" aria-hidden />
                  </Link>
                  <Link to={bjudIn} state={state} aria-label="Bjud in" className={ikonKnappStil({ yta: 'paBild' })}>
                    <UserPlus className="size-5" aria-hidden />
                  </Link>
                </div>
              )}
            </div>
          </>
        }
        textKlass="gap-3 px-5 pt-1 pb-5 @2xl:justify-center @2xl:gap-3.5 @2xl:p-8"
      >
        {(etikett || minRoll) && (
          <div className="flex flex-wrap gap-2">
            {etikett && (
              <Bricka ton="rost" stor>
                {etikett}
              </Bricka>
            )}
            {minRoll && <Bricka stor>Du är {ROLLNAMN[minRoll].toLowerCase()}</Bricka>}
          </div>
        )}
        {/* Långa ord avstavas på svenska (lang="sv") i stället för att brytas mitt i. */}
        <h1 id="tur-namn" className="text-3xl leading-tight font-semibold break-words hyphens-auto lg:text-4xl xl:text-5xl xl:leading-[1.05]">
          {tur.namn}
        </h1>
        {/* Datum står alltid, de andra bara när de finns. En rad som bryter naturligt på dator, en uppgift per rad i mobil. */}
        <ul className="flex flex-col gap-1.5 text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-x-6 sm:gap-y-1.5 lg:text-lg">
          {fakta.map((f) => {
            const Symbol = FAKTAIKON[f.nyckel]
            return (
              <li key={f.nyckel} className="flex min-w-0 items-center gap-2">
                <Symbol className="size-[1em] shrink-0" aria-hidden />
                <span className="min-w-0 break-words">{f.text}</span>
              </li>
            )
          })}
        </ul>
        {personer.length > 0 && (
          // Leder till Deltagare på översikten, även från de andra flikarna.
          <Link
            to={`${turdelAdress(tur.id, 'oversikt')}#deltagare`}
            replace
            state={state}
            className={cn('flex min-h-11 items-center gap-3 self-start rounded-md text-sm text-muted-foreground hover:text-foreground', fokus)}
          >
            <Namnbrickor personer={personer} />
            <span className="min-w-0">{deltagarNamn(deltagare)}</span>
          </Link>
        )}
      </Bildkort>

      <TurFlikar turId={tur.id} />
    </div>
  )
}

/**
 * Turens flikar. Översikt och Mat är byggda, de andra visar vad de blir med "Kommer snart".
 * Flikarna byter del utan att lägga till ett steg i historiken, så att bakåt alltid leder ut ur turen.
 */
export function TurFlikar({ turId }: { turId: string }) {
  const { pathname, state } = useLocation()
  return (
    <Flikrad
      etikett="Turens delar"
      radbryt
      aktiv={aktivTurdel(pathname)}
      lank={{ replace: true, state }}
      flikar={BYGGDA_TURDELAR.map(({ del, namn }) => ({ nyckel: del, namn, till: turdelAdress(turId, del) }))}
    />
  )
}
