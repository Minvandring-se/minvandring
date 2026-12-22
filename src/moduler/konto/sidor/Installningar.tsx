import { LogOut } from 'lucide-react'
import { useNavigate } from 'react-router'
import { SidRubrik } from '@/components/app/SidRubrik'
import { Button } from '@/components/ui/button'
import { Sektion } from '@/components/ui/sektion'
import { useApp } from '@/hooks/useApp'
import { useSidtitel } from '@/hooks/useSidtitel'
import { KONTAKT_MEJL } from '@/lib/kontakt'
import { loggaUt } from '@/moduler/konto/hookar/loggaUt'
import { ProfilKostbehov } from '@/moduler/mat'
import { AlltidMedLista, useVantandeBockar } from '@/moduler/packning'
import { Mejlval } from '@/moduler/konto/komponenter/Mejlval'
import { OmDig } from '@/moduler/konto/komponenter/OmDig'
import { Profilkort } from '@/moduler/konto/komponenter/Profilkort'
import { Utseende } from '@/moduler/konto/komponenter/Utseende'

/**
 * Inställningar i en kolumn, också på dator: profilkortet, det som följer med i dina turer, Om dig, appen (mejl och
 * utseende) och sist Logga ut och Radera kontot.
 */
export function Installningar() {
  const navigate = useNavigate()
  const { anvandarId, epost } = useApp()
  useSidtitel('Inställningar')

  const vantar = useVantandeBockar(anvandarId)

  async function loggaUtOchGaHem() {
    await loggaUt()
    navigate('/', { replace: true })
  }

  return (
    <div className="mx-auto max-w-180 space-y-6">
      <SidRubrik rubrik="Inställningar" text="Din profil, mejlen och hur appen ser ut." />
      <Profilkort />
      <Sektion rubrik="Följer med i dina turer">
        <div className="space-y-4">
          <ProfilKostbehov anvandarId={anvandarId} />
          <div className="border-t border-border pt-4">
            <AlltidMedLista />
          </div>
        </div>
      </Sektion>
      <Sektion rubrik="Om dig">
        <OmDig />
      </Sektion>
      <Sektion rubrik="Appen">
        <div className="space-y-4">
          <div className="space-y-2">
            <h3 className="font-sans text-base font-semibold">Mejl</h3>
            <Mejlval anvandarId={anvandarId} epost={epost} />
          </div>
          <div className="border-t border-border pt-4">
            <Utseende anvandarId={anvandarId} />
          </div>
        </div>
      </Sektion>
      <div className="space-y-4 border-t border-border pt-6">
        <div className="space-y-2">
          {vantar > 0 && (
            <p role="status" className="text-sm text-accent-strong">
              {vantar === 1 ? '1 ändring i packlistan är inte sparad än. Loggar du ut nu försvinner den.' : `${vantar} ändringar i packlistan är inte sparade än. Loggar du ut nu försvinner de.`}
            </p>
          )}
          <Button variant="outline" onClick={() => void loggaUtOchGaHem()}>
            <LogOut className="size-4" aria-hidden />
            Logga ut
          </Button>
        </div>
        <div className="space-y-1">
          <h2 className="font-sans text-base font-semibold">Radera kontot</h2>
          <p className="text-sm text-muted-foreground">
            Vill du radera ditt konto? Mejla oss på{' '}
            {KONTAKT_MEJL ? (
              <a href={`mailto:${KONTAKT_MEJL}?subject=${encodeURIComponent('Radera mitt konto')}`} className="font-medium break-all text-primary underline underline-offset-2 hover:text-primary-hover">
                {KONTAKT_MEJL}
              </a>
            ) : (
              'adressen på startsidan'
            )}
            , så raderar vi det och allt som hör till det.
          </p>
        </div>
      </div>
    </div>
  )
}
