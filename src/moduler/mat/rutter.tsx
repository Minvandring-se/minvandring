// Filen exporterar rutter, inte komponenter, så snabb omladdning (fast refresh) gäller inte här.
/* oxlint-disable react/only-export-components */
import { lazy } from 'react'
import { Route } from 'react-router'

// Modulens rutter, som ramen (src/app/App.tsx) sätter ihop. Sidorna ligger i egna JS-filer och hämtas först när de
// behövs.
const TurMat = lazy(() => import('./sidor/TurMat').then((m) => ({ default: m.TurMat })))
const TurInkopslista = lazy(() => import('./sidor/TurInkopslista').then((m) => ({ default: m.TurInkopslista })))
const Matplanering = lazy(() => import('./sidor/Matplanering').then((m) => ({ default: m.Matplanering })))
const Matkatalog = lazy(() => import('./sidor/Matkatalog').then((m) => ({ default: m.Matkatalog })))
const Torkapost = lazy(() => import('./sidor/Torkapost').then((m) => ({ default: m.Torkapost })))
const Kallor = lazy(() => import('./sidor/Kallor').then((m) => ({ default: m.Kallor })))
const Skafferi = lazy(() => import('./sidor/Skafferi').then((m) => ({ default: m.Skafferi })))
const Recept = lazy(() => import('./sidor/Recept').then((m) => ({ default: m.Recept })))
const Mattips = lazy(() => import('./sidor/Mattips').then((m) => ({ default: m.Mattips })))
const Receptsida = lazy(() => import('./sidor/Receptsida').then((m) => ({ default: m.Receptsida })))
const Mattipsartikel = lazy(() => import('./sidor/Mattipsartikel').then((m) => ({ default: m.Mattipsartikel })))

/** Sidorna utan inloggning. */
export const oppnaRutter = <Route path="/kallor" element={<Kallor />} />

/** Sidorna för inloggade, i ramen med sidomeny och bottennavigation. */
export const inloggadeRutter = (
  <>
    <Route path="/matplanering" element={<Matplanering />} />
    <Route path="/matplanering/katalog" element={<Matkatalog />} />
    <Route path="/matplanering/katalog/torka-sjalv/:slug" element={<Torkapost />} />
    <Route path="/matplanering/skafferi" element={<Skafferi />} />
    <Route path="/matplanering/recept" element={<Recept />} />
    <Route path="/matplanering/recept/:id" element={<Receptsida />} />
    <Route path="/matplanering/tips" element={<Mattips />} />
    <Route path="/matplanering/tips/:nyckel" element={<Mattipsartikel />} />
  </>
)

/** Turens flikar Mat och Inköpslista, under /tur/:id. */
export const turflikar = (
  <>
    <Route path="mat" element={<TurMat />} />
    <Route path="mat/inkopslista" element={<TurInkopslista />} />
  </>
)
