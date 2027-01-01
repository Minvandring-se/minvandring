import { CloudOff } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { textlankStil } from '@/components/ui/knappStil'
import { useUppkopplad } from '@/hooks/useUppkopplad'
import { sparadeTurer, telefonen } from '@/lib/utanNat'
import { packningsAdress } from '@/moduler/turer'

/**
 * Utan nät: vad som går att öppna. Hem och Mina turer hämtas från nätet, så här finns vägen till packlistorna som är
 * sparade på telefonen. I en tur säger turen själv att den visar det sparade.
 */
export function UtanNat({ anvandarId }: { anvandarId: string }) {
  const uppkopplad = useUppkopplad()
  const { pathname } = useLocation()
  if (uppkopplad || pathname.startsWith('/tur/')) return null
  const turer = sparadeTurer(telefonen(), anvandarId).filter((s) => s.lista)
  return (
    <section aria-label="Utan nät" className="mb-5 space-y-1 rounded-lg bg-muted p-4 max-sm:group-has-[[data-toppflikar]]/skal:mt-4">
      <p role="status" className="flex items-center gap-2.5 font-medium">
        <CloudOff className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        Du har inget nät
      </p>
      {turer.length > 0 ? (
        <>
          <p className="text-sm text-muted-foreground">De här packlistorna är sparade på telefonen:</p>
          <ul>
            {turer.map((s) => (
              <li key={s.tur.id}>
                <Link to={packningsAdress(s.tur.id, 'packa')} className={textlankStil}>
                  {s.tur.namn}
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Ingen packlista är sparad på telefonen än. Öppna en kommande tur när du har nät, så går packlistan att öppna utan.</p>
      )}
    </section>
  )
}
