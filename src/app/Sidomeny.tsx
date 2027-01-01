import { Plus, Settings } from 'lucide-react'
import { Link } from 'react-router'
import { DinaTurer } from '@/app/DinaTurer'
import { Skelett } from '@/components/app/Laddar'
import { Menyikon } from '@/app/Menyikon'
import { Menykurvor } from '@/app/Menykurvor'
import { Namnbricka } from '@/components/app/Namnbricka'
import { Logotyp } from '@/components/Logotyp'
import { MENY, SIDOR, UNDERSIDOR, type Sida } from '@/lib/meny'
import { useNyTur, type TurIListan } from '@/moduler/turer'
import { cn } from '@/lib/utils'

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/** Den aktiva raden är en ljusblå ruta med fet text, som allt annat man har valt. */
const radKlass = (aktiv: boolean) =>
  cn(
    'flex min-h-11 items-center gap-3 rounded-knapp px-3 py-1.5 text-base transition-colors 3xl:min-h-12 3xl:text-[1.0625rem]',
    fokus,
    aktiv ? 'bg-primary-soft font-bold' : 'font-medium text-foreground hover:bg-muted',
  )

/** En sida i menyn, med ikon. */
function Menyrad({ sida, aktiv }: { sida: Sida; aktiv: boolean }) {
  const { namn, till } = SIDOR[sida]
  return (
    // En sida med delar markerar delen i flikraden som page, och sidan här bara som aktuell.
    <Link to={till} aria-current={aktiv ? (UNDERSIDOR[sida] ? 'true' : 'page') : undefined} className={radKlass(aktiv)}>
      <Menyikon sida={sida} storlek={24} aktiv={aktiv} />
      <span className="min-w-0 flex-1">{namn}</span>
    </Link>
  )
}

/**
 * Sidomenyn på dator, på samma ljusblå yta som varannan del av en sida. Logotypen leder till Hem. Överst Ny tur, menyns
 * enda fyllda knapp, sedan de fem sidorna, sedan Dina
 * turer med nedräkning, så många som ryms, och längst ner profilen, som leder till Inställningar.
 * Ligger kvar när man scrollar sidan, och rullas bara själv i mycket låga fönster.
 */
export function Sidomeny({
  aktiv,
  turer,
  oppenTurId,
  namn,
  epost,
  bild,
  bildLaddar,
  profilHamtad,
}: {
  aktiv: Sida | null
  turer: TurIListan[] | null
  oppenTurId: string | null
  namn: string
  epost: string
  bild: string | undefined
  bildLaddar: boolean
  profilHamtad: boolean
}) {
  const nyTur = useNyTur().lank()
  return (
    <aside className="hidden border-r border-border bg-meny lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto">
      {/* Kurvorna följer menyns hela höjd, så att de ligger längst ner även när menyn är högre än skärmen. */}
      <div className="relative isolate flex flex-1 flex-col">
        <Menykurvor />
        {/* I låga fönster är luften överst mindre, så att menyn ryms. */}
        <div className="flex flex-1 flex-col px-4 pt-3 pb-4 [@media(min-height:760px)]:pt-6">
          <Link to="/hem" className={cn('flex min-h-11 items-center rounded-md px-2', fokus)}>
            <Logotyp className="text-xl 3xl:text-2xl" />
          </Link>
          <Link
            to={nyTur.to}
            state={nyTur.state}
            className={cn('mt-3 flex min-h-12 items-center gap-2.5 rounded-ruta bg-primary px-4 text-lg font-bold text-primary-foreground transition-colors hover:bg-primary-hover [@media(min-height:760px)]:mt-5 [@media(min-height:760px)]:min-h-14 [@media(min-height:760px)]:text-xl', fokus)}
          >
            <Plus className="size-6" strokeWidth={2.5} aria-hidden />
            Ny tur
          </Link>
          <nav aria-label="Huvudmeny" className="mt-2 [@media(min-height:760px)]:mt-4">
            <ul className="space-y-0.5">
              {MENY.map((sida) => (
                <li key={sida}>
                  <Menyrad sida={sida} aktiv={aktiv === sida} />
                </li>
              ))}
            </ul>
          </nav>
          <DinaTurer turer={turer} oppenTurId={oppenTurId} />
        </div>

        <div className="border-t border-border px-4 pt-3 pb-3">
          <Link
            to="/installningar"
            aria-current={aktiv === 'installningar' ? 'page' : undefined}
            className={cn('flex min-h-12 min-w-0 items-center gap-3 rounded-lg px-2 transition-colors', fokus, aktiv === 'installningar' ? 'bg-primary-soft' : 'hover:bg-muted')}
          >
            <Namnbricka namn={namn || epost || '?'} bild={bild} laddar={bildLaddar} />
            {profilHamtad ? (
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium 3xl:text-[1.0625rem]">{namn || 'Din profil'}</span>
                <span className="block text-xs text-muted-foreground">Inställningar</span>
              </span>
            ) : (
              <>
                <Skelett className="h-4 w-24" />
                <span className="sr-only">Inställningar</span>
              </>
            )}
            <Settings className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        </div>
      </div>
    </aside>
  )
}
