import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { SidRubrik } from '@/components/app/SidRubrik'
import { Button } from '@/components/ui/button'
import { textlankStil } from '@/components/ui/knappStil'
import { Sektion } from '@/components/ui/sektion'
import { useApp } from '@/hooks/useApp'
import { useSidtitel } from '@/hooks/useSidtitel'
import { KONTAKT_MEJL } from '@/lib/kontakt'
import { cn } from '@/lib/utils'
import { loggaUt, loggaUtOverallt } from '@/moduler/konto/hookar/loggaUt'
import { ProfilKostbehov } from '@/moduler/mat'
import { Kategorilagesval } from '@/moduler/utrustning'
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

  const [loggarUt, setLoggarUt] = useState(false)
  const [fel, setFel] = useState('')

  async function loggaUtAlla() {
    const fraga = 'Vill du logga ut på alla telefoner och datorer, även den här? Det som är sparat på dem försvinner, också ändringar i packlistan som inte är sparade än.'
    if (!window.confirm(fraga)) return
    setFel('')
    setLoggarUt(true)
    const gick = await loggaUtOverallt()
    setLoggarUt(false)
    if (!gick) return setFel('Det gick inte att logga ut överallt. Kontrollera att du har nät och försök igen.')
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
          <div className="border-t border-border pt-4">
            <Kategorilagesval />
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
          <p className="text-sm text-muted-foreground">
            Gäller bara den här enheten. Har du tappat bort en telefon eller använt någon annans dator kan du logga ut överallt. Det kan ta upp till en timme innan de andra enheterna är utloggade.
          </p>
          <button type="button" onClick={() => void loggaUtAlla()} disabled={loggarUt} className={cn(textlankStil, 'text-sm')}>
            {loggarUt ? 'Loggar ut …' : 'Logga ut överallt'}
          </button>
          {fel && (
            <p role="alert" className="text-sm text-destructive">
              {fel}
            </p>
          )}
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
            , så raderar vi det och allt som bara är ditt. Turer du delar med andra finns kvar för dem.
          </p>
        </div>
      </div>
    </div>
  )
}
