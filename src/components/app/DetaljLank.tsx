import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useDetaljParam } from '@/hooks/useDetaljParam'

/**
 * En länk som öppnar en sak i detaljvyn där man står, med samma parameter som i katalogen (?pase=, ?vara=,
 * ?livsmedel=, ?recept=). Vyn visas av DetaljerDarManStar i ramen, och bakåtknappen och krysset stänger den.
 */
export function DetaljLank({ param, varde, className, children }: { param: 'pase' | 'vara' | 'livsmedel' | 'recept'; varde: string; className?: string; children: ReactNode }) {
  const { to, state } = useDetaljParam(param).lank(varde)
  return (
    <Link to={to} state={state} aria-haspopup="dialog" className={className}>
      {children}
    </Link>
  )
}
