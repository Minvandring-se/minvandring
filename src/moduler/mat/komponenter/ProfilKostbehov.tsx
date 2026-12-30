import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Laddfel } from '@/components/app/Laddfel'
import { Skelett } from '@/components/app/Laddar'
import { Bricka } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { Behovspanel } from '@/moduler/mat/komponenter/Kostbehov'
import { sparaProfilkost, taBortProfilkost, useProfilkost } from '@/moduler/mat/hookar/useProfilkost'
import { kostetiketter, PROFILKOST_TEXT, SAMTYCKE_PROFIL } from '@/moduler/mat/logik/kost'

/**
 * Kostbehov på profilen under Följer med i dina turer: fylls i och godkänns en gång och följer med in i varje tur.
 * Det man har fyllt i för en viss tur gäller före profilen, och man kan dölja dem i en tur.
 */
export function ProfilKostbehov({ anvandarId }: { anvandarId: string }) {
  const { lage, laddaOm } = useProfilkost(anvandarId)
  const [andrar, setAndrar] = useState(false)

  if (lage.lage === 'fel') return <Laddfel vad="dina kostbehov" onForsokIgen={() => void laddaOm()} />
  if (lage.lage === 'laddar')
    return (
      <div aria-busy>
        <span className="sr-only">Hämtar dina kostbehov</span>
        <Skelett className="h-16 w-full" />
      </div>
    )

  const etiketter = lage.profil ? kostetiketter(lage.profil) : []
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-sans text-base font-semibold">Kostbehov</h3>
          <p className="text-sm text-muted-foreground">{PROFILKOST_TEXT}</p>
        </div>
        <Button variant="outline" onClick={() => setAndrar(true)} aria-label={lage.profil ? 'Ändra dina kostbehov' : 'Lägg till dina kostbehov'}>
          {!lage.profil && <Plus className="size-4 text-hjortron-ikon" aria-hidden />}
          {lage.profil ? 'Ändra' : 'Lägg till'}
        </Button>
      </div>
      {etiketter.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Dina kostbehov">
          {etiketter.map((e) => (
            <li key={e}>
              <Bricka ton="gron">{e}</Bricka>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">{lage.profil ? 'Inga kostbehov' : 'Inga kostbehov angivna'}</p>
      )}
      {andrar && (
        <Behovspanel
          finns={!!lage.profil}
          forsta={lage.profil ?? { vegetarisk: false, vegansk: false, utan: [], annat: null }}
          hjalptext={`Frivilligt. ${PROFILKOST_TEXT} Det du fyller i för en viss tur gäller före profilen, och du kan dölja dem i en tur.`}
          samtycke={SAMTYCKE_PROFIL}
          onStang={() => setAndrar(false)}
          onSpara={async (b) => {
            const ok = await sparaProfilkost(anvandarId, b)
            if (ok) {
              await laddaOm()
              setAndrar(false)
            }
            return ok
          }}
          onTaBort={async () => {
            const ok = await taBortProfilkost(anvandarId)
            if (ok) {
              await laddaOm()
              setAndrar(false)
            }
            return ok
          }}
        />
      )}
    </div>
  )
}
