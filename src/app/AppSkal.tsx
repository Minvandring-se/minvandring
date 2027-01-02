import { UserPlus } from 'lucide-react'
import { Suspense, useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import type { AppKontext } from '@/hooks/useApp'
import { Bottenmeny } from '@/app/Bottenmeny'
import { DetaljerDarManStar } from '@/app/DetaljerDarManStar'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Namnbricka } from '@/components/app/Namnbricka'
import { Notisklocka } from '@/app/Notisklocka'
import { Sidomeny } from '@/app/Sidomeny'
import { Felgrans } from '@/app/Felgrans'
import { UtanNat } from '@/app/UtanNat'
import { behallBara, glomAndras, telefonen } from '@/lib/utanNat'
import { ikonKnappStil } from '@/components/ui/knappStil'
import { Logotyp } from '@/components/Logotyp'
import { Sidfot } from '@/app/Sidfot'
import { LedPaKartan, lokaltDatum, NyTurRuta, useDinaTurer, useNyTur } from '@/moduler/turer'
import { useBockarIBakgrunden } from '@/moduler/packning'
import { useNotiser } from '@/moduler/vanner'
import { arProfilbildHamtad, tillampaKontotsTema, useProfilbilder, useSession } from '@/moduler/konto'
import { aktivSida } from '@/lib/meny'
import type { Modellval } from '@/lib/typer'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/**
 * Ramen för de inloggade sidorna. På dator sidomenyn (Sidomeny), som ligger kvar när man scrollar.
 * I mobil ett kompakt sidhuvud, sidfoten längst ner på sidan och bottenmenyn (Bottenmeny), med Ny tur i mitten.
 */
export function AppSkal() {
  const session = useSession()
  const { pathname } = useLocation()
  const aktiv = aktivSida(pathname)
  const anvandarId = session?.user.id ?? ''
  const { turer: dinaTurer } = useDinaTurer(anvandarId, pathname)
  // Hämtas en gång här och delas av klockan i mobilens sidhuvud och klockan på dator.
  const notiser = useNotiser(anvandarId)
  const oppenTurId = /^\/tur\/([^/]+)/.exec(pathname)?.[1] ?? null
  const [namn, setNamn] = useState('')
  const [bildUppdaterad, setBildUppdaterad] = useState<string | null>(null)
  const [profilHamtad, setProfilHamtad] = useState(false)
  const [modellval, setModellval] = useState<Modellval | null>(null)
  const minBild = useProfilbilder(bildUppdaterad ? [anvandarId] : [], bildUppdaterad)[anvandarId]
  // Platshållare tills vi vet om det finns en bild, och tills bilden i så fall har hämtats.
  const bildLaddar = !profilHamtad || (!!bildUppdaterad && !minBild && !arProfilbildHamtad(anvandarId))

  useEffect(() => {
    if (!supabase || !anvandarId) return
    supabase
      .from('profiler')
      .select('namn, bild_uppdaterad, tema, modellval')
      .eq('id', anvandarId)
      .maybeSingle()
      .then(({ data }) => {
        setNamn(data?.namn?.trim() ?? '')
        setBildUppdaterad((data?.bild_uppdaterad as string | null | undefined) ?? null)
        tillampaKontotsTema(data?.tema)
        setModellval((data?.modellval as Modellval | null | undefined) ?? null)
        setProfilHamtad(true)
      })
  }, [anvandarId])

  // Det sparade på telefonen: bara mitt, och bara turer jag fortfarande är med i och som inte är slut.
  useEffect(() => {
    if (anvandarId) glomAndras(telefonen(), anvandarId)
  }, [anvandarId])
  useEffect(() => {
    if (anvandarId && dinaTurer) behallBara(telefonen(), anvandarId, dinaTurer.map((t) => t.id), lokaltDatum())
  }, [anvandarId, dinaTurer])

  // Bockar som gjordes utan nät skickas härifrån, även om man inte öppnar turen igen.
  useBockarIBakgrunden(anvandarId)

  // I en tur står turens namn här i mobil, i stället för logotypen (Turtopp).
  const [sidhuvud, setSidhuvud] = useState<HTMLElement | null>(null)

  // Ny tur öppnas där man står, med ?ny=1 i adressen (Ny tur på Hem, i menyn, på Mina turer och med en grupp på Vänner).
  const nyTur = useNyTur()
  const karta = useDetaljParam('karta').id

  const kontext: AppKontext = { anvandarId, epost: session?.user.email ?? '', namn, profilHamtad, setNamn, bildUppdaterad, setBildUppdaterad, modellval, setModellval, notiser, sidhuvud }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17.5rem_1fr] 3xl:grid-cols-[19.5rem_1fr] print:!block">
      {/* Hoppar förbi menyn med tangentbordet. Syns bara när den har fokus. */}
      <a
        href="#innehall"
        className="sr-only z-50 rounded-md bg-card px-4 py-3 font-medium focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus-visible:outline-2 focus-visible:outline-ring"
      >
        Hoppa till innehållet
      </a>
      {/* Menyerna och sidfoten skrivs inte ut, till exempel när inköpslistan skrivs ut. */}
      <div className="contents print:hidden">
        <Sidomeny
          aktiv={aktiv}
          turer={dinaTurer}
          oppenTurId={oppenTurId}
          namn={namn}
          epost={session?.user.email ?? ''}
          bild={minBild}
          bildLaddar={bildLaddar}
          profilHamtad={profilHamtad}
        />
      </div>

      <div className="group/skal relative flex min-h-dvh min-w-0 flex-col">
        {/* Kompakt sidhuvud i mobil. z-30, eftersom backdrop-blur gör huvudet till en egen nivå: utan den hamnar
            notislistan bakom innehållet. På en sida med foto överst (data-toppfoto, Hem) ligger huvudet genomskinligt på fotot. Sidor med flikar överst har dem direkt under, som en del av sidhuvudet i mobil. */}
        <header className="relative z-30 flex items-center justify-between gap-2 border-b border-border bg-card/80 px-4 py-2 backdrop-blur max-sm:group-has-[[data-toppflikar]]/skal:border-b-0 max-sm:group-has-[[data-toppflikar]]/skal:bg-card max-lg:group-has-[[data-toppfoto]]/skal:absolute max-lg:group-has-[[data-toppfoto]]/skal:inset-x-0 max-lg:group-has-[[data-toppfoto]]/skal:top-0 max-lg:group-has-[[data-toppfoto]]/skal:border-b-0 max-lg:group-has-[[data-toppfoto]]/skal:bg-transparent max-lg:group-has-[[data-toppfoto]]/skal:backdrop-blur-none lg:hidden print:hidden">
          <div ref={setSidhuvud} className="peer min-w-0 flex-1 empty:hidden sm:hidden" />
          <Link to="/hem" className={cn('flex min-h-11 items-center rounded-md max-sm:peer-[:not(:empty)]:hidden', fokus)}>
            <Logotyp />
          </Link>
          <div className="flex shrink-0 items-center">
            <Link to="/vanner" aria-label="Vänner" aria-current={aktiv === 'vanner' ? 'page' : undefined} className={cn(ikonKnappStil(), 'text-foreground')}>
              <UserPlus className="size-6" aria-hidden />
            </Link>
            <Notisklocka {...notiser} />
            <Link to="/installningar" aria-label="Inställningar och din profil" className={cn('flex size-11 items-center justify-center rounded-full transition-shadow hover:ring-2 hover:ring-primary-hover/50', fokus)}>
              <Namnbricka namn={namn || session?.user.email || '?'} bild={minBild} laddar={bildLaddar} />
            </Link>
          </div>
        </header>

        {/* Vänner och notisklockan uppe till höger på dator, i samma bredd som innehållet. */}
        <div className="hidden px-10 pt-3 group-has-[[data-toppfoto]]/skal:absolute group-has-[[data-toppfoto]]/skal:inset-x-0 group-has-[[data-toppfoto]]/skal:top-0 group-has-[[data-toppfoto]]/skal:z-30 lg:block 2xl:px-14 3xl:px-16 print:hidden">
          <div className="mx-auto flex w-full max-w-[75rem] justify-end">
            <Link to="/vanner" aria-label="Vänner" aria-current={aktiv === 'vanner' ? 'page' : undefined} className={cn(ikonKnappStil(), 'text-foreground')}>
              <UserPlus className="size-6" aria-hidden />
            </Link>
            <Notisklocka {...notiser} />
          </div>
        </div>

        {!supabase && (
          <div className="m-4 rounded-md bg-accent-soft p-4 text-sm">
            Supabase är inte kopplat än. Kopiera <code>.env.example</code> till <code>.env.local</code> och fyll i nycklarna.
          </div>
        )}

        {/* Luft under innehållet i mobil, så att inget hamnar bakom bottennavigationen. */}
        {/* På dator centreras innehållet i ytan bredvid sidomenyn, högst 75rem (1200 px) brett. Luften runt växer på stora
            skärmar, och från 1920 px blir texten lite större. Formulär och brödtext har egna, smalare bredder.
            En sida som är byggd av band (data-hel-bredd) går ända ut i kanterna, och banden sköter luften själva.
            Medan sidan hämtas är ytan minst lika hög som skärmen, så att sidfoten inte syns och sedan knuffas ner. */}
        <main
          id="innehall"
          tabIndex={-1}
          className="w-full flex-1 has-[[data-skelett]:not(dialog_*)]:min-h-dvh px-4 pt-5 pb-8 outline-none max-sm:has-[[data-toppflikar]]:pt-0 has-[[data-hel-bredd]]:!p-0 sm:px-6 lg:px-10 lg:pt-1 lg:pb-12 2xl:px-14 2xl:pt-2 3xl:px-16 3xl:pt-4 3xl:text-[1.0625rem]"
        >
          <div className="mx-auto w-full max-w-[75rem] has-[[data-hel-bredd]]:max-w-none">
            {/* På en sida av band behöver raden egen luft, och under ett genomskinligt sidhuvud också plats för det. */}
            <div className="group-has-[[data-hel-bredd]]/skal:px-4 group-has-[[data-toppfoto]]/skal:pt-16 empty:hidden sm:group-has-[[data-hel-bredd]]/skal:px-6 lg:group-has-[[data-hel-bredd]]/skal:px-10">
              <UtanNat anvandarId={anvandarId} />
            </div>
            <Felgrans aterstall={pathname}>
            <Suspense
              fallback={
                <Laddar text="Hämtar sidan">
                  <Skelett className="h-9 w-48" />
                  <Skelett className="h-5 w-64 max-w-full" />
                </Laddar>
              }
            >
              <Outlet context={kontext} />
              <DetaljerDarManStar />
              {karta && <LedPaKartan adress={karta} />}
              {nyTur.oppen && <NyTurRuta anvandarId={anvandarId} grupp={nyTur.grupp} plats={nyTur.plats} onStang={nyTur.stang} />}
            </Suspense>
            </Felgrans>
          </div>
        </main>

        <Sidfot className="mx-4 mb-[calc(5rem+env(safe-area-inset-bottom))] sm:mx-6 lg:mx-10 lg:mb-4 2xl:mx-14 3xl:mx-16 print:hidden" />
      </div>

      <div className="contents print:hidden">
        <Bottenmeny aktiv={aktiv} />
      </div>
    </div>
  )
}
