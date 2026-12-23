import { vikterSaknas } from '@/moduler/packning'
import { Ungefar } from '@/moduler/utrustning/komponenter/Kryssruta'
import { formateraVikt, summeraVikt } from '@/moduler/utrustning/logik/forrad'
import type { Forradssak } from '@/lib/typer'

/**
 * Vikten för flera saker: "4,94 kg", "≈ 4,94 kg" när någon vikt är uppskattad och "minst 4,94 kg" när någon saknas.
 * Hur många som saknas står på en egen rad under, eller efter med enRad. Med utanAntal står det inte alls, när raderna
 * under redan visar Vikt saknas.
 */
export function Viktsumma({ saker, enRad = false, utanAntal = false }: { saker: readonly Forradssak[]; enRad?: boolean; utanAntal?: boolean }) {
  const { viktG, utanVikt, uppskattad, allaSaknas } = summeraVikt(saker)
  if (allaSaknas) return <span className={enRad ? undefined : 'text-sm font-medium text-accent-strong'}>Vikt saknas</span>
  return (
    <>
      <span className="whitespace-nowrap">
        {utanVikt > 0 && !uppskattad && <span className="font-normal">minst </span>}
        {uppskattad && <Ungefar />}
        {formateraVikt(viktG)}
      </span>
      {utanVikt > 0 && !utanAntal && (enRad ? ` · ${vikterSaknas(utanVikt)}` : <span className="block text-xs font-medium text-accent-strong max-[359px]:ml-1.5 max-[359px]:inline">{vikterSaknas(utanVikt)}</span>)}
    </>
  )
}
