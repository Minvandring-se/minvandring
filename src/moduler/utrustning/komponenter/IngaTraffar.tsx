import { Plus, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { TomtLage } from '@/components/app/TomtLage'
import { Button } from '@/components/ui/button'
import { supabase } from '@/lib/supabase'
import { sokfilter, sokforslag, type Sokforslag } from '@/moduler/utrustning/logik/katalogsokning'

/**
 * När en sökning i katalogen inte gav något: andra sökningar som ger träffar, och att lägga in saken själv. Förslagen
 * provas mot katalogen först, så att inget av dem leder till en ny tom lista.
 */
export function IngaTraffar({
  sok,
  kategoriVald,
  onForslag,
  onEgen,
}: {
  sok: string
  /** Sökningen gjordes i en vald kategori. Utelämnas när kategorin inte går att byta. */
  kategoriVald: boolean
  onForslag?: (f: Sokforslag) => void
  onEgen?: () => void
}) {
  const [forslag, setForslag] = useState<{ sok: string; lista: Sokforslag[] } | null>(null)
  const kanForesla = !!onForslag

  useEffect(() => {
    if (!supabase || !kanForesla) return
    const klient = supabase
    let avbruten = false
    void Promise.all(
      sokforslag(sok, kategoriVald).map(async (f) => {
        let fraga = klient.from('produkter').select('id').limit(1)
        for (const filter of sokfilter(f.text)) fraga = fraga.or(filter)
        const { data } = await fraga
        return data?.length ? f : null
      }),
    ).then((lista) => {
      if (!avbruten) setForslag({ sok, lista: lista.filter((f) => f !== null) })
    })
    return () => {
      avbruten = true
    }
  }, [sok, kategoriVald, kanForesla])

  const lista = forslag?.sok === sok ? forslag.lista : []
  return (
    <TomtLage
      kompakt
      text={`Inga produkter matchar ”${sok.trim()}”.${onEgen ? ' Finns saken inte i katalogen kan du lägga in den själv.' : ''}`}
      knapp={
        (lista.length > 0 || onEgen) && (
          <div className="flex flex-wrap gap-2">
            {lista.map((f) => (
              <Button key={f.text} variant="outline" className="h-auto min-h-11 max-w-full whitespace-normal text-left" onClick={() => onForslag?.(f)}>
                <Search className="size-4 shrink-0" aria-hidden />
                <span className="min-w-0 break-words">{f.text === sok.trim() ? 'Sök i alla kategorier' : `Sök på ”${f.text}”`}</span>
              </Button>
            ))}
            {onEgen && (
              <Button variant="outline" onClick={onEgen}>
                <Plus className="size-4 shrink-0 text-hjortron-ikon" aria-hidden />
                Skapa egen produkt
              </Button>
            )}
          </div>
        )
      }
    />
  )
}
