import { X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { glomUppdaterade, useUppdaterade } from '@/moduler/packning/hookar/kopplingar'
import { andringstext, uppdateratRubrik } from '@/moduler/packning/logik/sakensTurer'

const VISAS = 3

/** Raden efter att en tur har kopierats eller en packlista lagts in: vilka av mina saker som fick förrådets uppgifter. */
export function UppdateratFranForrad({ turId, omgang }: { turId: string; omgang: number }) {
  const uppdaterade = useUppdaterade(turId, omgang)
  const [stangd, setStangd] = useState<number | null>(null)
  const [alla, setAlla] = useState(false)
  if (uppdaterade.length === 0 || stangd === omgang) return null
  const synliga = alla ? uppdaterade : uppdaterade.slice(0, VISAS)
  return (
    <section aria-label="Uppdaterat från ditt förråd" className="flex items-start gap-2 rounded-yta border border-border bg-card p-4">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{uppdateratRubrik(uppdaterade.length)}</p>
        <ul className="mt-1 text-sm text-muted-foreground">
          {synliga.map((u) => (
            <li key={u.id} className="break-words">
              {andringstext(u)}
            </li>
          ))}
        </ul>
        {!alla && uppdaterade.length > VISAS && (
          <Button variant="ghost" className="-ml-5" onClick={() => setAlla(true)}>
            Visa alla {uppdaterade.length}
          </Button>
        )}
      </div>
      <IkonKnapp
        etikett="Stäng"
        className="-mt-2 -mr-2"
        onClick={() => {
          setStangd(omgang)
          void glomUppdaterade(uppdaterade.map((u) => u.id))
        }}
      >
        <X className="size-4" aria-hidden />
      </IkonKnapp>
    </section>
  )
}
