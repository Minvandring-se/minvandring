import { ArrowLeftRight, Backpack, ChevronLeft, LayoutGrid, NotebookPen, Pencil, Printer, Route, UserPlus, UtensilsCrossed, type LucideIcon } from 'lucide-react'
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
import { aktivTurdel, BYGGDA_TURDELAR, turdelAdress, type Turdel } from '@/moduler/turer/logik/turdelar'
import { avfardEtikett, datumIntervall, deltagarNamn, lokaltDatum } from '@/moduler/turer/logik/turlista'
import { Faktarad } from '@/moduler/turer/komponenter/Faktarad'
import type { DeltagareRad, Tur } from '@/lib/typer'
import { arstidFor, arstidsbild } from '@/lib/arstid'
import { cn } from '@/lib/utils'

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/**
 * Turens stora huvud, bara på översikten: turen (namn, datum, vandringsdagar, reservdagar, destination, startpunkt och
 * deltagarna) med den tecknade bildrutan. På dator står texten till vänster och bilden till höger. I mobil ligger bilden
 * överst med Tillbaka, Ändra och Bjud in, och turens kort delvis ovanpå den. Från sm står åtgärderna i turens verktygsrad.
 */
export function TurHuvud({ tur, deltagare, minRoll, className }: { tur: Tur; deltagare: DeltagareRad[]; minRoll: Roll | null; className?: string }) {
  const { state } = useLocation()
  const { bildUppdaterad } = useApp()
  const bilder = useProfilbilder(deltagare.map((d) => d.user_id), bildUppdaterad)
  const personer = deltagare
    .filter((d) => d.typ === 'person')
    .map((d) => ({ namn: d.namn, bild: d.user_id ? bilder[d.user_id] : null, laddar: !!d.user_id && !arProfilbildHamtad(d.user_id) }))
  const etikett = avfardEtikett(tur, lokaltDatum())
  const { farBjudaIn, bjudIn, andra } = useAtgarder(tur, minRoll)

  return (
    <div className={className}>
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
        <Faktarad tur={tur} className="lg:text-lg" />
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
    </div>
  )
}

/** Bjud in och Ändra, för ägare och redigerare. */
function useAtgarder(tur: Tur, minRoll: Roll | null) {
  const farBjudaIn = minRoll !== null && kanAndra(minRoll)
  // Bjud in leder till Deltagare på översikten, där inbjudan öppnas direkt.
  const bjudIn = `${turdelAdress(tur.id, 'oversikt')}#bjud-in`
  // Ändra öppnar Ändra turen där man står (?andra=1), i samma lilla ruta som Välj datum. Rutan visas av TurRam.
  const andra = useDetaljParam('andra').lank('1')
  return { farBjudaIn, bjudIn, andra }
}

const FLIKIKON: Record<string, LucideIcon> = {
  oversikt: LayoutGrid,
  etapper: Route,
  packning: Backpack,
  mat: UtensilsCrossed,
  anteckningar: NotebookPen,
}

/**
 * Turens verktygsrad, överst på alla flikar och kvar när man skrollar: flikarna som en segmentrad till vänster och
 * Skriv ut, Bjud in och Ändra till höger. Åtgärderna står bara med ikon när raden är smal, och i mobil finns de på
 * bilden i översiktens huvud. En prick i rost visar flikarna där något behöver göras.
 */
export function TurVerktyg({ tur, minRoll, prickar, className }: { tur: Tur; minRoll: Roll | null; prickar: ReadonlySet<Turdel>; className?: string }) {
  const { state } = useLocation()
  const { farBjudaIn, bjudIn, andra } = useAtgarder(tur, minRoll)
  const knapp = cn(knappStil({ variant: 'outline' }), 'px-3 @max-[54rem]:size-11 @max-[54rem]:px-0')
  const text = '@max-[54rem]:sr-only'
  return (
    <div className={cn('@container sticky top-0 z-20 -my-2 bg-background py-2 print:hidden', className)}>
      <div className="flex items-center justify-between gap-3">
        <TurFlikar turId={tur.id} prickar={prickar} />
        <div className="hidden shrink-0 gap-2 sm:flex">
          <Link to={`/tur/${tur.id}/utskrift`} className={knapp} title="Skriv ut">
            <Printer className="size-4" aria-hidden />
            <span className={text}>Skriv ut</span>
          </Link>
          {farBjudaIn && (
            <Link to={bjudIn} state={state} className={knapp} title="Bjud in">
              <UserPlus className="size-4" aria-hidden />
              <span className={text}>Bjud in</span>
            </Link>
          )}
          {farBjudaIn && (
            <Link to={andra.to} state={andra.state} className={knapp} title="Ändra turen">
              <Pencil className="size-4" aria-hidden />
              <span className={text}>Ändra</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * Turens smala huvud på alla flikar utom översikten: en mörkgrön rad med turens namn, datum och Byt tur, så att det
 * man arbetar med kommer högt upp. Byt tur leder till Matplanering från fliken Mat och annars till Mina turer.
 */
export function Turrad({ tur, bytTill, className }: { tur: Tur; bytTill: string; className?: string }) {
  return (
    <section aria-labelledby="tur-namn" className={cn('flex items-center gap-4 rounded-ruta bg-yta-stark px-4 py-3 text-yta-stark-foreground sm:px-5', className)}>
      <div className="min-w-0 flex-1">
        {/* Långa ord avstavas på svenska (lang="sv") i stället för att brytas mitt i. */}
        <h1 id="tur-namn" className="text-xl leading-tight break-words hyphens-auto text-yta-stark-foreground sm:text-2xl">
          {tur.namn}
        </h1>
        <p className="text-sm text-yta-stark-muted">{datumIntervall(tur.avresa, tur.hemkomst)}</p>
      </div>
      <Link to={bytTill} className={cn(knappStil({ variant: 'kant-stark' }), 'shrink-0 px-3.5')}>
        <ArrowLeftRight className="size-4" aria-hidden />
        Byt tur
      </Link>
    </section>
  )
}

/**
 * Turens flikar, bara de byggda delarna. Flikarna byter del utan att lägga till ett steg i historiken, så att bakåt
 * alltid leder ut ur turen.
 */
function TurFlikar({ turId, prickar }: { turId: string; prickar: ReadonlySet<Turdel> }) {
  const { pathname, state } = useLocation()
  return (
    <Flikrad
      segment
      etikett="Turens delar"
      aktiv={aktivTurdel(pathname)}
      lank={{ replace: true, state }}
      flikar={BYGGDA_TURDELAR.map(({ del, namn }) => {
        const Ikon = FLIKIKON[del]
        return { nyckel: del, namn, till: turdelAdress(turId, del), prick: prickar.has(del), ikon: Ikon && <Ikon className="size-4 shrink-0" aria-hidden /> }
      })}
    />
  )
}
