import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { TomtLage } from '@/components/app/TomtLage'
import { Kostfilterval } from '@/components/mat/Kostfilterval'
import { Receptbild } from '@/components/mat/Receptbild'
import { Receptbrickor } from '@/components/mat/Receptbrickor'
import { Receptvy } from '@/components/mat/Receptvy'
import { Bildkort } from '@/components/ui/bildkort'
import { DETALJ_ATTRIBUT } from '@/components/ui/detaljvy'
import { useDetaljParam, type Detaljlage } from '@/hooks/useDetaljParam'
import { useReceptkatalog } from '@/hooks/useReceptkatalog'
import { passarFilter, TOMT_FILTER, type Kostfilter } from '@/lib/kost'
import { kcalPerPortion, kostdelar, kostForRecept, RECEPTMALTID_ETIKETT, receptadress, type Katalogrecept } from '@/lib/receptkatalog'
import { cn } from '@/lib/utils'

/** En länk som täcker hela bildkortet, med fokusringen runt kortet. */
const tackande = 'after:absolute after:inset-0 after:rounded-[1.375rem] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring'

/** Kcal på kortet, "ca 650 kcal", när den går att räkna. */
function kcalText(r: Katalogrecept): string | null {
  const kcal = kcalPerPortion(r)
  return kcal === null ? null : `ca ${kcal.toLocaleString('sv-SE')} kcal`
}

/**
 * MinVandrings recept som kort, med kostfilter. Ett tryck öppnar receptet i detaljvyn. Det öppna receptet står i
 * adressen (?recept=<id>), så att bakåtknappen stänger vyn och en länk kan öppna den direkt.
 */
export function MinvandringsRecept() {
  const recept = useReceptkatalog()
  const detalj = useDetaljParam('recept')
  const [adress] = useSearchParams()
  const [filter, setFilter] = useState<Kostfilter>(TOMT_FILTER)
  const filtrerar = filter.val.length > 0 || filter.utan.length > 0
  const visade = useMemo(() => (Array.isArray(recept) ? recept.filter((r) => passarFilter(kostForRecept(kostdelar(r)), filter)) : []), [recept, filter])
  // Det öppna receptet söks i hela katalogen, så att det går att öppna även när filtret döljer kortet.
  const oppet = detalj.id && Array.isArray(recept) ? recept.find((r) => r.id === detalj.id) : undefined
  const oppnat: Detaljlage = { panel: true, djup: 1 }

  if (recept === null)
    return (
      <Laddar text="Hämtar recepten" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Skelett className="h-48 rounded-lg" />
        <Skelett className="h-48 rounded-lg" />
      </Laddar>
    )
  if (recept === 'fel') return <p className="text-destructive">Det gick inte att hämta MinVandrings recept. Kontrollera uppkopplingen och ladda om sidan.</p>

  return (
    <div className="space-y-4">
      <Kostfilterval filter={filter} onAndra={setFilter} />
      {filtrerar && <p className="text-sm text-muted-foreground">Recept där någon ingrediens är okänd visas inte när du filtrerar.</p>}
      {detalj.id && !oppet && (
        <p role="status" className="text-sm text-muted-foreground">
          Receptet finns inte. Adressen kan vara fel, eller så har receptet tagits bort.
        </p>
      )}
      {visade.length === 0 ? (
        <TomtLage kompakt text="Inga recept passar filtret." />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visade.map((r) => (
            <li key={r.id}>
              <Bildkort {...{ [DETALJ_ATTRIBUT]: r.id }} klickbar bildKlass="aspect-[5/2] @2xl:aspect-auto" ljusBild={r.bild} className="h-full" bild={<Receptbild recept={r} typ="kort" className="absolute inset-0 size-full" />} textKlass="flex-1 gap-2 px-4 pt-1 pb-4 @2xl:p-6">
                <span className="text-sm text-muted-foreground">{[RECEPTMALTID_ETIKETT[r.maltid], kcalText(r)].filter(Boolean).join(', ')}</span>
                {/* Länken täcker hela kortet, så att det går att trycka var som helst på det. Själva länken är minst 44 px hög. */}
                <Link
                  to={receptadress(r.id)}
                  state={oppnat}
                  aria-haspopup="dialog"
                  className={cn(tackande, 'flex min-h-11 items-center font-heading text-lg font-semibold break-words text-primary')}
                >
                  {r.namn}
                </Link>
                <Receptbrickor recept={r} />
              </Bildkort>
            </li>
          ))}
        </ul>
      )}
      {oppet && <Receptvy recept={oppet} startTur={adress.get('tur') ?? ''} onByt={detalj.byt} onStang={detalj.stang} />}
    </div>
  )
}
