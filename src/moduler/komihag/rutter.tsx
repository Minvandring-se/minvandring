// Filen exporterar rutter, inte komponenter, så snabb omladdning (fast refresh) gäller inte här.
/* oxlint-disable react/only-export-components */
import { lazy } from 'react'
import { Route } from 'react-router'

// Modulens rutter, som ramen (src/app/App.tsx) sätter ihop. Sidan ligger i en egen JS-fil och hämtas först när den
// behövs.
const KomIhag = lazy(() => import('./sidor/KomIhag').then((m) => ({ default: m.KomIhag })))

/** Sidorna för inloggade, i ramen med sidomeny och bottennavigation. */
export const inloggadeRutter = <Route path="/kom-ihag" element={<KomIhag />} />
