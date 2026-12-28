import { useId, useState } from 'react'
import { Segmentval } from '@/components/ui/segmentval'
import { lasKategorilage, sparaKategorilage, type Kategorilage } from '@/moduler/utrustning/logik/forradslista'

const VAL: { varde: Kategorilage; namn: string }[] = [
  { varde: 'infallda', namn: 'Infällda' },
  { varde: 'utfallda', namn: 'Utfällda' },
]

/** Hur kategorierna visas när man går in i Mitt förråd. Valet sparas på enheten och finns i Inställningar och i förrådets filter. */
export function Kategorilagesval({ onValt }: { onValt?: (lage: Kategorilage) => void }) {
  const id = useId()
  const [lage, setLage] = useState(() => lasKategorilage(() => window.localStorage))
  const [fel, setFel] = useState(false)
  return (
    <div className="space-y-2">
      <div>
        <p id={`${id}-rubrik`} className="font-medium">
          Kategorier i förrådet
        </p>
        <p className="text-sm text-muted-foreground">Så visas de när du går in i Mitt förråd. Gäller på den här enheten.</p>
      </div>
      <Segmentval
        aria-labelledby={`${id}-rubrik`}
        segment={VAL}
        vald={lage}
        onValj={(v) => {
          setLage(v)
          setFel(!sparaKategorilage(() => window.localStorage, v))
          onValt?.(v)
        }}
      />
      {fel && (
        <p role="alert" className="text-sm text-destructive">
          Valet gick inte att spara på enheten. Det gäller tills du laddar om.
        </p>
      )}
    </div>
  )
}
