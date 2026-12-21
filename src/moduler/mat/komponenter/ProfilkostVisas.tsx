import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { doljProfilkost } from '@/moduler/mat/hookar/useProfilkost'

/**
 * Raden högst upp i turen första gången man själv öppnar en tur som någon annan lade till en i: profilens kostbehov
 * visas nu för deltagarna, och Dölj döljer dem i turen som ett eget val.
 */
export function ProfilkostVisas({ deltagareId, onKlar }: { deltagareId: string; onKlar: () => void }) {
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState(false)

  async function dolj() {
    setSparar(true)
    setFel(false)
    const ok = await doljProfilkost(deltagareId, true)
    setSparar(false)
    if (ok) onKlar()
    else setFel(true)
  }

  return (
    <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-yta border border-border bg-card px-4 py-3">
      <p className="min-w-0 flex-1">Dina kostbehov från profilen visas nu för deltagarna.</p>
      <Button variant="outline" disabled={sparar} onClick={() => void dolj()}>
        Dölj
      </Button>
      {fel && <p className="w-full text-sm text-destructive">Det gick inte att dölja. Kontrollera uppkopplingen och försök igen.</p>}
    </div>
  )
}
