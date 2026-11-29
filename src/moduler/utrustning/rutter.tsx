// Filen exporterar rutter, inte komponenter, så snabb omladdning (fast refresh) gäller inte här.
/* oxlint-disable react/only-export-components */
import { lazy } from 'react'
import { Route } from 'react-router'

// Modulens rutter, som ramen (src/app/App.tsx) sätter ihop. Sidorna ligger i egna JS-filer och hämtas först när de
// behövs.
const Forrad = lazy(() => import('./sidor/Forrad').then((m) => ({ default: m.Forrad })))
const Utrustningskatalog = lazy(() => import('./sidor/Utrustningskatalog').then((m) => ({ default: m.Utrustningskatalog })))

/** Sidorna för inloggade, i ramen med sidomeny och bottennavigation. */
export const inloggadeRutter = (
  <>
    <Route path="/forrad" element={<Forrad />} />
    <Route path="/utrustning" element={<Utrustningskatalog />} />
  </>
)
