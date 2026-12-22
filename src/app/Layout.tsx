import type { ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Logotyp } from '@/components/Logotyp'
import { Sidfot } from '@/app/Sidfot'
import { Button } from '@/components/ui/button'
import { loggaUt, useSession } from '@/moduler/konto'
import { arAppsida, arOppenSida } from '@/lib/navigering'
import { supabase } from '@/lib/supabase'
import { lasVantande, telefonen } from '@/lib/utanNat'
import { cn, menyBredd } from '@/lib/utils'

export function Layout({ children }: { children: ReactNode }) {
  const session = useSession()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  // Startsidan har en egen meny och bilder i full bredd. De inloggade sidorna har en egen ram (AppSkal), också en sida
  // som inte finns när man är inloggad.
  if (pathname === '/' || arAppsida(pathname) || (session && !arOppenSida(pathname))) return children

  return (
    // Menyn har samma bredd som på startsidan. Innehållet behåller en smal kolumn, så att formulär och text är lätta att läsa.
    <div className="flex min-h-dvh flex-col pb-10">
      {/* I mobil samma marginal som innehållet, så att logotypen står i linje med det. */}
      <header className={cn(menyBredd, 'flex flex-wrap items-center justify-between gap-x-2 px-4 py-4 sm:px-[clamp(1.5rem,4vw,4rem)]')}>
        <Link to="/" className="flex min-h-11 items-center rounded-md transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          <Logotyp className="min-[1920px]:text-xl" />
        </Link>
        {session && (
          <div className="flex items-center gap-2">
            <Link to="/turer" className="flex h-11 items-center px-2 text-sm font-medium hover:underline">
              Mina turer
            </Link>
            <Link to="/installningar" className="flex h-11 items-center px-2 text-sm font-medium hover:underline">
              Inställningar
            </Link>
            {/* Väntar bockar på nät säger Inställningar att de försvinner. */}
            <Button variant="ghost" className="px-3" onClick={() => (lasVantande(telefonen(), session.user.id).length > 0 ? navigate('/installningar') : void loggaUt())}>
              Logga ut
            </Button>
          </div>
        )}
      </header>
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4">
        {!supabase && (
          <div className="mb-4 rounded-md bg-accent-soft p-4 text-sm">
            Supabase är inte kopplat än. Kopiera <code>.env.example</code> till <code>.env.local</code> och fyll i nycklarna.
          </div>
        )}
        <main className="flex-1">{children}</main>
        <Sidfot className="mt-12" />
      </div>
    </div>
  )
}

