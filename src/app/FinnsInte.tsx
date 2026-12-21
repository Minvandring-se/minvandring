import { Link } from 'react-router'
import { TomtLage } from '@/components/app/TomtLage'
import { SidRubrik } from '@/components/app/SidRubrik'
import { knappStil } from '@/components/ui/knappStil'
import { useSidtitel } from '@/hooks/useSidtitel'
import { useSession } from '@/moduler/konto'

/** Sidan för en adress som inte finns. Inloggad står den i ramen med sidomenyn, annars i den vanliga sidan. */
export function FinnsInte() {
  useSidtitel('Sidan finns inte')
  const session = useSession()
  return (
    <div className="space-y-6">
      <SidRubrik rubrik="Sidan finns inte" />
      <TomtLage
        text="Adressen kan vara fel, eller så har sidan flyttats."
        knapp={
          <Link to={session ? '/hem' : '/'} className={knappStil({ variant: 'outline' })}>
            {session ? 'Till Hem' : 'Till startsidan'}
          </Link>
        }
      />
    </div>
  )
}
