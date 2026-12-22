import { Ungefar } from '@/moduler/utrustning/komponenter/Kryssruta'
import { formateraVikt, viktstatus } from '@/moduler/utrustning/logik/forrad'
import type { Forradssak } from '@/lib/typer'

/** Vikten för alla exemplar till höger i raden, med ≈ när den är uppskattad. */
export function Radvikt({ sak }: { sak: Forradssak }) {
  if (sak.vikt_g === null)
    return (
      <span className="text-right text-sm whitespace-nowrap text-accent-strong">
        {/* Pricken är bara en markering. Texten bär betydelsen. */}
        <span aria-hidden className="mr-1.5 inline-block size-2 rounded-full bg-accent" />
        Vikt saknas
      </span>
    )
  return (
    <span className="text-right text-[0.9375rem] whitespace-nowrap tabular-nums">
      {viktstatus(sak) === 'uppskattad' && <Ungefar />}
      {formateraVikt(sak.antal * sak.vikt_g)}
    </span>
  )
}
