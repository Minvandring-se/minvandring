// Filen exporterar rutter, inte komponenter, så snabb omladdning (fast refresh) gäller inte här.
/* oxlint-disable react/only-export-components */
import { lazy } from 'react'
import { Navigate, Route } from 'react-router'

// Modulens rutter, som ramen (src/app/App.tsx) sätter ihop. Sidorna ligger i egna JS-filer och hämtas först när de
// behövs.
const Vanner = lazy(() => import('./sidor/Vanner').then((m) => ({ default: m.Vanner })))
const VanLank = lazy(() => import('./sidor/VanLank').then((m) => ({ default: m.VanLank })))

/** Sidorna utan inloggning. */
export const oppnaRutter = <Route path="/van/:kod" element={<VanLank />} />

/** Sidorna för inloggade, i ramen med sidomeny och bottennavigation. */
export const inloggadeRutter = (
  <>
    <Route path="/vanner" element={<Vanner />} />
    {/* Sidan hette Vandringskompisar och låg på /kompisar. */}
    <Route path="/kompisar" element={<Navigate to="/vanner" replace />} />
  </>
)
