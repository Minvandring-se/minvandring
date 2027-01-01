import { ChartColumn, ListChecks, SlidersHorizontal } from 'lucide-react'
import { useId, useState, type Ref } from 'react'
import { Button } from '@/components/ui/button'
import { Segmentval } from '@/components/ui/segmentval'
import { Filterpanel } from '@/components/ui/sokruta'
import { Kategorifilter } from '@/moduler/utrustning/komponenter/Kategorifilter'
import { Kryssruta } from '@/moduler/utrustning/komponenter/Kryssruta'
import { behoverGranskas } from '@/moduler/utrustning/logik/forrad'
import { SORTERINGAR, kategorivalIForradet, underkategorivalIForradet, utanFilter, valjKategori, type Listval } from '@/moduler/utrustning/logik/forradslista'
import type { Forradssak } from '@/lib/typer'

const ORDNING = SORTERINGAR.map((s) => ({ varde: s.varde, namn: s.etikett }))

/** Ikonen vid sökfältet, och panelen den öppnar: ordningen, filtren, Viktöversikt och Markera flera. */
export function Forradsval({
  val,
  onVal,
  saker,
  onOversikt,
  onMarkera,
  ref,
}: {
  val: Listval
  onVal: (val: Listval) => void
  saker: readonly Forradssak[]
  onOversikt: () => void
  onMarkera: () => void
  ref?: Ref<HTMLButtonElement>
}) {
  const id = useId()
  const [oppen, setOppen] = useState(false)
  const granskbara = saker.filter(behoverGranskas).length
  const filtrerat = val.kategori !== '' || !!val.granska || !!val.utanVikt
  const sedan = (gor: () => void) => () => {
    setOppen(false)
    gor()
  }
  return (
    <>
      <Button ref={ref} variant="outline" aria-haspopup="dialog" aria-label={filtrerat ? 'Visa och sortera, filter är på' : 'Visa och sortera'} onClick={() => setOppen(true)} className="relative h-14 w-12 shrink-0 px-0 sm:w-14">
        <SlidersHorizontal className="size-5" aria-hidden />
        {filtrerat && <span aria-hidden className="absolute top-2 right-2 size-2.5 rounded-full bg-primary" />}
      </Button>
      {oppen && (
        <Filterpanel visa="Visa sakerna" rubrik="Visa och sortera" onStang={() => setOppen(false)} harFilter={filtrerat} onRensaAllt={() => onVal({ ...utanFilter(val), sok: val.sok })}>
          <div className="space-y-2">
            <p id={`${id}-ordning`} className="text-sm font-medium">
              Ordning i varje kategori
            </p>
            <Segmentval aria-labelledby={`${id}-ordning`} segment={ORDNING} vald={val.sortering} onValj={(sortering) => onVal({ ...val, sortering })} />
          </div>
          <Kategorifilter
            kategorier={kategorivalIForradet(saker, val.kategori)}
            underkategorier={underkategorivalIForradet(saker, val.kategori, val.underkategori)}
            kategori={val.kategori}
            underkategori={val.underkategori}
            onAndra={(kategori, underkategori) => onVal(valjKategori(val, kategori, underkategori))}
          />
          {/* Granska vikter: bara saker vars vikt saknas eller är uppskattad. Visas bara när det finns sådana saker. */}
          {(granskbara > 0 || !!val.granska) && (
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <Kryssruta checked={!!val.granska} onChange={(e) => onVal({ ...val, granska: e.target.checked })} />
              <span>
                <span className="block font-medium">Granska vikter</span>
                <span className="block text-sm text-muted-foreground">Bara saker vars vikt saknas eller är uppskattad ({granskbara})</span>
              </span>
            </label>
          )}
          <div className="grid gap-2 border-t border-border pt-5 sm:grid-cols-2">
            <Button variant="outline" aria-haspopup="dialog" onClick={sedan(onOversikt)}>
              <ChartColumn className="size-4" aria-hidden />
              Viktöversikt
            </Button>
            <Button variant="outline" onClick={sedan(onMarkera)}>
              <ListChecks className="size-4" aria-hidden />
              Markera flera
            </Button>
          </div>
        </Filterpanel>
      )}
    </>
  )
}
