import { useMemo, useState } from 'react'
import { MapPin, X } from 'lucide-react'
import { Laddfel } from '@/components/app/Laddfel'
import { Ikon } from '@/components/ikoner/Ikon'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Segmentval } from '@/components/ui/segmentval'
import { useLedstallen } from '@/moduler/turer/hookar/useLedstallen'
import type { Plats } from '@/moduler/turer/hookar/sokPlats'
import { FranTill } from '@/moduler/turer/komponenter/FranTill'
import { OrtSok } from '@/moduler/turer/komponenter/OrtSok'
import type { Ledpost } from '@/moduler/turer/logik/kartlager'
import type { Turplats } from '@/moduler/turer/logik/nytur'
import { andarPaLed, type Ledstracka } from '@/moduler/turer/logik/strackor'

type Satt = 'led' | 'bit'

/**
 * Var ska ni gå?: sök en led, eller välj Från och Till. En vald led står överst, med Från och Till under så att man kan
 * gå bara en bit av den. Används i Ny tur och när en tur saknar etapper.
 */
export function VarSok({ plats = null, onLed, onPlats, onRensa }: { plats?: Turplats | null; onLed: (led: Ledpost, stracka?: Pick<Ledstracka, 'fran' | 'till'>) => void; onPlats: (plats: Plats) => void; onRensa?: () => void }) {
  const [satt, setSatt] = useState<Satt>('led')
  const { svar, fel, forsokIgen } = useLedstallen()
  const led = plats?.sort === 'led' ? plats.namn : null
  const andar = useMemo(() => (svar && led ? andarPaLed(svar.fil, led, plats?.fran, plats?.till) : null), [svar, led, plats?.fran, plats?.till])

  function valj(s: Ledstracka & { till: string }) {
    const post = svar?.leder.get(s.led)
    if (!svar || !post) return
    const hela = andarPaLed(svar.fil, s.led)
    onLed(post, hela?.fran === s.fran && hela.till === s.till ? undefined : { fran: s.fran, till: s.till })
  }

  return (
    <div className="space-y-3">
      {plats ? (
        <div className="flex min-h-14 items-center gap-3 rounded-ruta bg-primary-soft py-1.5 pr-1.5 pl-4">
          {led ? <Ikon namn="ledkryss" storlek={22} className="shrink-0 text-primary" /> : <MapPin className="size-5 shrink-0 text-primary" aria-hidden />}
          <p className="min-w-0 flex-1" role="status">
            <span className="block font-semibold break-words">{plats.namn}</span>
            <span className="block text-sm text-muted-foreground">{[led && 'Led', plats.var].filter(Boolean).join(', ')}</span>
          </p>
          <IkonKnapp etikett={`Ta bort ${plats.namn}`} onClick={onRensa}>
            <X className="size-5" aria-hidden />
          </IkonKnapp>
        </div>
      ) : (
        <Segmentval
          aria-label="Hur vill ni söka?"
          segment={[
            { varde: 'led', namn: 'Sök en led' },
            { varde: 'bit', namn: 'Från och till' },
          ]}
          vald={satt}
          onValj={setSatt}
        />
      )}
      {!plats && satt === 'led' && <OrtSok doldEtikett onValjLed={(l) => onLed(l)} onValjStracka={(l, s) => onLed(l, s)} onValj={onPlats} />}
      {!plats && satt === 'bit' && fel && <Laddfel vad="stugorna" onForsokIgen={forsokIgen} />}
      {svar && (plats ? andar : satt === 'bit') && (
        <FranTill
          fil={svar.fil}
          led={led}
          andar={andar}
          onValj={valj}
          onRensa={() => {
            setSatt('bit')
            onRensa?.()
          }}
        />
      )}
    </div>
  )
}
