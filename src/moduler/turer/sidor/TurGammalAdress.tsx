import { Navigate, useLocation, useParams } from 'react-router'
import { useTur } from '@/moduler/turer/komponenter/turKontext'
import { malForGammalAdress } from '@/moduler/turer/logik/turdelar'

/**
 * En adress under turen som inte är en flik: de borttagna flikarna (karta, gruppen, kostnader, sakerhet), gamla
 * adresser (packa, rutt) och okända delar. En byggd del leder till sin flik, allt annat till turens översikt.
 * Det som kommer står under Det här kommer på översikten.
 */
export function TurGammalAdress() {
  const { tur } = useTur()
  const { state } = useLocation()
  return <Navigate to={malForGammalAdress(tur.id, useParams().del)} replace state={state} />
}
