import { ClipboardList, ListChecks, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'

/** Sparade listor i turen: fyll i det egna från en av sina listor, hämta en sparad lista, eller spara turens som en ny. Öppnas från raden under packlistan. */
export function Packlistval({ onMin, onHamta, onSpara, onStang }: { onMin?: () => void; onHamta?: () => void; onSpara: () => void; onStang: () => void }) {
  return (
    <Panel etikett="Sparade listor" mitten liten onStang={onStang} rubrik={<h2 className="text-2xl">Sparade listor</h2>}>
      <div className="flex flex-col gap-3 pb-2">
        {onMin && (
          <Button variant="outline" className="w-full" onClick={onMin}>
            <ListChecks className="size-4" aria-hidden />
            Fyll i med min lista
          </Button>
        )}
        {onHamta && (
          <Button variant="outline" className="w-full" onClick={onHamta}>
            <ClipboardList className="size-4" aria-hidden />
            Från sparad lista
          </Button>
        )}
        <Button variant="outline" className="w-full" onClick={onSpara}>
          <Save className="size-4" aria-hidden />
          Spara turens packlista
        </Button>
      </div>
    </Panel>
  )
}
