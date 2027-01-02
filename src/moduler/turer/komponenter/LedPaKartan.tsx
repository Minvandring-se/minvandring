import { X } from 'lucide-react'
import { lazy, Suspense, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Laddfel } from '@/components/app/Laddfel'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { useHittaleder } from '@/moduler/turer/hookar/useHittaleder'
import { useLedkarta, type ValdLedkarta } from '@/moduler/turer/hookar/useLedkarta'
import { useNyTur } from '@/moduler/turer/hookar/useNyTur'
import { dagarForLeden, etapperForDel } from '@/moduler/turer/logik/ledetapper'
import { tillPlats } from '@/moduler/turer/logik/ledforslag'
import { omradeForTuren } from '@/moduler/turer/logik/rutor3d'
import { strackaMedNamn, tolkaLedadress } from '@/moduler/turer/logik/strackor'

// Kartan hämtas först när man öppnar en led.
const Led3D = lazy(() => import('@/moduler/turer/komponenter/Led3D').then((m) => ({ default: m.Led3D })))

/**
 * En led över hela skärmen utan att man har någon tur (?karta=Padjelantaleden, eller en del av den), från Hem och Hitta. Man
 * tittar på etapperna, följer leden och söker stugor, och Planera turen öppnar Ny tur med leden ifylld. Kartan är i 2D
 * först, och går att byta till 3D där det finns.
 */
export function LedPaKartan({ adress }: { adress: string }) {
  const { led, fran, till } = tolkaLedadress(adress)
  const { stangOversta } = useDetaljParam('karta')
  const { karta, lage, forsokIgen } = useLedkarta(led)
  const planera = usePlanera(led, fran, till)
  if (lage === 'klar' && karta?.hela) return <Leden key={adress} led={led} fran={fran} till={till} karta={karta} onStang={stangOversta} />
  return (
    <Dialog etikett={led} fokusPaDialogen onStang={stangOversta} className="m-0 h-dvh max-h-none w-full max-w-none rounded-none bg-background">
      <div className="grid h-dvh place-content-center px-6 text-center">
        <IkonKnapp etikett="Stäng kartan" className="absolute top-[max(0.75rem,env(safe-area-inset-top))] right-3" onClick={stangOversta}>
          <X className="size-5" aria-hidden />
        </IkonKnapp>
        {lage === 'laddar' ? (
          <p role="status" className="text-lg text-muted-foreground">
            Hämtar leden
          </p>
        ) : lage === 'fel' ? (
          <Laddfel vad="leden" onForsokIgen={forsokIgen} />
        ) : karta ? (
          <div className="grid max-w-md justify-items-center gap-5">
            <p className="text-lg">{led} har flera vägar, så den går inte att följa från början till slut. I Ny tur ser du hela leden på kartan.</p>
            <Button onClick={planera}>Öppna Ny tur</Button>
          </div>
        ) : (
          <p className="text-lg">Vi hittar ingen led som heter {led}.</p>
        )}
      </div>
    </Dialog>
  )
}

/** Öppnar Ny tur med leden, eller delen av den, ifylld. */
function usePlanera(led: string, fran: string | null, till: string | null): () => void {
  const navigate = useNavigate()
  const nyTur = useNyTur()
  const { leder } = useHittaleder()
  return () => {
    const { to, state } = nyTur.lankTill({ ...tillPlats(leder.find((l) => l.led === led) ?? { led }), ...(fran && { fran }), ...(till && { till }) })
    void navigate(to, { state })
  }
}

function Leden({ led, fran, till, karta, onStang }: { led: string; fran: string | null; till: string | null; karta: ValdLedkarta; onStang: () => void }) {
  const plan = karta.hela!
  const planera = usePlanera(led, fran, till)
  const [i3d, setI3d] = useState(false)
  const leden = useMemo(() => {
    const del = strackaMedNamn(plan, fran, till)
    return dagarForLeden(plan, del ? etapperForDel(plan, del, karta.fil) : karta.etapper, del, karta.andar.map((a) => a.text))
  }, [plan, fran, till, karta])
  const omrade = useMemo(() => omradeForTuren(leden.linjer), [leden])
  return (
    <Suspense fallback={null}>
      <Led3D led={led} leden={leden} omrade={omrade} platt={!i3d} onPlatt={(platt) => setI3d(!platt)} onPlanera={planera} onStang={onStang} />
    </Suspense>
  )
}
