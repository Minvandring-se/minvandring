import { ClipboardList, ListChecks, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'

/** Packlistor i turen: fyll i det egna från en av sina listor, hämta en sparad packlista, eller spara turens som en ny. Öppnas från raden under packlistan. */
export function Packlistval({ onMin, onHamta, onSpara, onStang }: { onMin?: () => void; onHamta?: () => void; onSpara: () => void; onStang: () => void }) {
  return (
    <Panel etikett="Packlistor" mitten liten onStang={onStang} rubrik={<h2 className="text-2xl">Packlistor</h2>}>
      <div className="flex flex-col gap-3 pb-2">
        {onMin && (
          <Button variant="outline" className="w-full" onClick={onMin}>
            <ListChecks className="size-4" aria-hidden />
            Fyll i med min packlista
          </Button>
        )}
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
