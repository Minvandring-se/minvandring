import { Ungefar } from '@/moduler/utrustning/komponenter/Kryssruta'
import { formateraVikt, viktstatus } from '@/moduler/utrustning/logik/forrad'
import type { Forradssak } from '@/lib/typer'

/** Vikten för alla exemplar till höger i raden, med ≈ när den är uppskattad. */
export function Radvikt({ sak }: { sak: Forradssak }) {
  if (sak.vikt_g === null)
    return <span className="text-[0.9375rem] font-normal whitespace-nowrap text-muted-foreground">Vikt saknas</span>
  return (
    <span className="whitespace-nowrap">
      {viktstatus(sak) === 'uppskattad' && <Ungefar />}
      {formateraVikt(sak.antal * sak.vikt_g)}
    </span>
  )
}
