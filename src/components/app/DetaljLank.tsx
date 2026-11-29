import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useDetaljParam } from '@/hooks/useDetaljParam'

/** Parametrarna som öppnar en sak i detaljvyn. */
export type Detaljparam = 'produkt' | 'sak' | 'pase' | 'vara' | 'livsmedel' | 'recept' | 'torka'

/**
 * En länk som öppnar en sak i detaljvyn där man står: samma sida, med parametern (till exempel ?pase=<id>) och resten
 * av adressen kvar, så att filter, flik och ?tur= står kvar bakom vyn. Bakåtknappen och krysset stänger vyn, också
 * när den har öppnats i flera steg. På katalogsidorna visar katalogen vyn, och på andra sidor DetaljerDarManStar i
 * ramen (påsar, varor, livsmedel och recept).
 */
export function DetaljLank({ param, varde, className, children }: { param: Detaljparam; varde: string; className?: string; children: ReactNode }) {
  const { to, state } = useDetaljParam(param).lank(varde)
  return (
    <Link to={to} state={state} aria-haspopup="dialog" className={className}>
      {children}
    </Link>
  )
}
