import { Navigate, useParams } from 'react-router'
import { torkadressFor } from '@/moduler/mat/logik/torkasjalv'

/**
 * Den gamla adressen till ett recept eller en råvara i Torka själv (/matplanering/katalog/torka-sjalv/<namn>). De öppnas
 * nu i den stora detaljvyn i Matkatalogen, så adressen leder dit och gamla länkar fungerar.
 */
export function Torkapost() {
  const { slug } = useParams()
  return <Navigate replace to={torkadressFor(slug ?? '')} />
}
