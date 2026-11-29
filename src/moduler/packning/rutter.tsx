// Filen exporterar rutter, inte komponenter, så snabb omladdning (fast refresh) gäller inte här.
/* oxlint-disable react/only-export-components */
import { lazy } from 'react'
import { Route } from 'react-router'

// Modulens rutter, som ramen (src/app/App.tsx) sätter ihop. Sidorna ligger i egna JS-filer och hämtas först när de
// behövs.
const TurPackning = lazy(() => import('./sidor/TurPackning').then((m) => ({ default: m.TurPackning })))
const Packlistor = lazy(() => import('./sidor/Packlistor').then((m) => ({ default: m.Packlistor })))
const Packlista = lazy(() => import('./sidor/Packlista').then((m) => ({ default: m.Packlista })))
const Startmallsida = lazy(() => import('./sidor/Packlista').then((m) => ({ default: m.Startmallsida })))

/** Sidorna för inloggade, i ramen med sidomeny och bottennavigation. */
export const inloggadeRutter = (
  <>
    <Route path="/packlistor" element={<Packlistor />} />
    <Route path="/packlistor/minvandring/:id" element={<Startmallsida />} />
    <Route path="/packlistor/:id" element={<Packlista />} />
  </>
)

/** Turens flik Packning, under /tur/:id. */
export const turflikar = <Route path="packning" element={<TurPackning />} />
