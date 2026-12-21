import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { knappStil } from '@/components/ui/knappStil'
import { GoogleInloggning, medVidare } from '@/moduler/konto'
import { inbjudanRubrik, tolkaForhandsvy, type Forhandsvy } from '@/moduler/turer/logik/inbjudan'
import { datumIntervall } from '@/moduler/turer/logik/turlista'
import { supabase } from '@/lib/supabase'

type Lage = { lage: 'laddar' } | { lage: 'klar'; vy: Forhandsvy } | { lage: 'fel-lank' } | { lage: 'fel-nat' } | { lage: 'utan-forhandsvy' }

/** Samma text som i GaMed, när koden inte finns eller har bytts ut. */
export const FEL_LANK_TEXT = 'Länken kan vara fel eller ha bytts ut. Be den som bjöd in dig om en ny länk.'

/**
 * Inbjudan för den som inte är inloggad: turens namn, datum, vem som bjuder in och rollen, och sedan Fortsätt med
 * Google, Skapa konto eller Logga in. Alla tre leder tillbaka till /ga-med/<kod> (vidare), där man går med i turen.
 * Inget annat om turen visas (inbjudan_forhandsvy i databasen).
 */
export function InbjudanForhandsvy({ kod }: { kod: string }) {
  // Utan Supabase (lokalt utan nycklar) går inbjudan inte att hämta.
  const [lage, setLage] = useState<Lage>(supabase ? { lage: 'laddar' } : { lage: 'fel-nat' })
  const [omgang, setOmgang] = useState(0)
  const vidare = `/ga-med/${kod}`

  useEffect(() => {
    if (!supabase) return
    let aktuell = true
    supabase.rpc('inbjudan_forhandsvy', { kod }).then(({ data, error }) => {
      if (!aktuell) return
      // PGRST202: funktionen finns inte än (migreringen är inte körd). Då loggar man in först, som förut.
      if (error?.code === 'PGRST202') return setLage({ lage: 'utan-forhandsvy' })
      if (error) return setLage({ lage: 'fel-nat' })
      const vy = tolkaForhandsvy(data)
      setLage(vy ? { lage: 'klar', vy } : { lage: 'fel-lank' })
    })
    return () => {
      aktuell = false
    }
  }, [kod, omgang])

  if (lage.lage === 'utan-forhandsvy') return <Navigate to={medVidare('/logga-in', vidare)} replace />

  if (lage.lage === 'laddar')
    return (
      <Card className="mx-auto mt-10 max-w-md">
        <Laddar text="Hämtar inbjudan">
          <Skelett className="h-4 w-40" />
          <Skelett className="h-8 w-3/4" />
          <Skelett className="h-12" />
        </Laddar>
      </Card>
    )

  if (lage.lage === 'fel-nat')
    return (
      <Card className="mx-auto mt-10 max-w-md space-y-4">
        <h1 className="text-2xl">Det gick inte att hämta inbjudan</h1>
        <p role="alert">Kontrollera uppkopplingen och försök igen.</p>
        <Button
          onClick={() => {
            setLage({ lage: 'laddar' })
            setOmgang((n) => n + 1)
          }}
        >
          Försök igen
        </Button>
      </Card>
    )

  if (lage.lage === 'fel-lank')
    return (
      <Card className="mx-auto mt-10 max-w-md space-y-4">
        <h1 className="text-2xl">Inbjudan fungerar inte</h1>
        <p role="alert">{FEL_LANK_TEXT}</p>
        <Link to="/" className={knappStil({ variant: 'outline' })}>
          Till startsidan
        </Link>
      </Card>
    )

  const { vy } = lage
  const datum = vy.avresa ? datumIntervall(vy.avresa, vy.hemkomst) : vy.dagar ? `${vy.dagar} ${vy.dagar === 1 ? 'dag' : 'dagar'}` : null
  return (
    <Card className="mx-auto mt-10 max-w-md space-y-5">
      <div className="space-y-2">
        <p className="text-sm break-words text-muted-foreground">{inbjudanRubrik(vy)}</p>
        <h1 className="text-2xl break-words">{vy.turnamn}</h1>
        {datum && <p className="font-medium">{datum}</p>}
      </div>
      <p className="text-muted-foreground">Den som går med blir redigerare och kan planera turen tillsammans med de andra. Du behöver ett konto för att gå med.</p>
      <GoogleInloggning vidare={vidare} />
      <div className="flex flex-col gap-2 sm:flex-row">
        <Link to={medVidare('/skapa-konto', vidare)} className={knappStil({ className: 'sm:flex-1' })}>
          Skapa konto
        </Link>
        <Link to={medVidare('/logga-in', vidare)} className={knappStil({ variant: 'outline', className: 'sm:flex-1' })}>
          Logga in
        </Link>
      </div>
    </Card>
  )
}
