import { Navigate, useParams, useSearchParams } from 'react-router'
import { receptadress } from '@/moduler/mat/logik/receptkatalog'

/**
 * Den gamla adressen till ett av MinVandrings recept (/matplanering/recept/<id>). Recepten öppnas nu i detaljvyn på
 * receptsidan, så adressen leder dit med receptet öppet och turen kvar, och gamla länkar fungerar.
 */
export function Receptsida() {
  const { id } = useParams()
  const [adress] = useSearchParams()
  return <Navigate replace to={id ? receptadress(id, adress.get('tur') ?? undefined) : '/matplanering/recept'} />
}
