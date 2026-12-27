import { ClipboardList, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'

/** Packlistor i turen: hämta en sparad packlista, eller spara turens som en ny. Öppnas från raden under packlistan. */
export function Packlistval({ onHamta, onSpara, onStang }: { onHamta?: () => void; onSpara: () => void; onStang: () => void }) {
  return (
    <Panel etikett="Packlistor" mitten liten onStang={onStang} rubrik={<h2 className="text-2xl">Packlistor</h2>}>
      <div className="flex flex-col gap-3 pb-2">
        {onHamta && (
          <Button variant="outline" className="w-full" onClick={onHamta}>
            <ClipboardList className="size-4" aria-hidden />
            Från packlista
          </Button>
        )}
        <Button variant="outline" className="w-full" onClick={onSpara}>
          <Save className="size-4" aria-hidden />
          Spara som packlista
        </Button>
      </div>
    </Panel>
  )
}
