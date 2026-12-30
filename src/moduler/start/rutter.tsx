// Filen exporterar rutter, inte komponenter, så snabb omladdning (fast refresh) gäller inte här.
/* oxlint-disable react/only-export-components */
import { lazy } from 'react'
import { Route } from 'react-router'
import { Integritet } from './sidor/Integritet'
import { Start } from './sidor/Start'

// Modulens rutter, som ramen (src/app/App.tsx) sätter ihop. Startsidan och integritetssidan ligger i huvudfilen.
// Sidorna för inloggade ligger i egna JS-filer och hämtas först när de behövs.
const Hem = lazy(() => import('./sidor/Hem').then((m) => ({ default: m.Hem })))
const HittaVandring = lazy(() => import('./sidor/HittaVandring').then((m) => ({ default: m.HittaVandring })))
const PlaneradSida = lazy(() => import('./sidor/PlaneradSida').then((m) => ({ default: m.PlaneradSida })))

/** Sidorna som inte är byggda än och inte står i menyn. De visar vad sidan blir, med "Kommer snart". */
const PLANERADE = ['dagbok', 'statistik'] as const

/** Sidorna utan inloggning. */
export const oppnaRutter = (
  <>
    <Route path="/" element={<Start />} />
    <Route path="/integritet" element={<Integritet />} />
  </>
)

/** Sidorna för inloggade, i ramen med sidomeny och bottennavigation. */
export const inloggadeRutter = (
  <>
    <Route path="/hem" element={<Hem />} />
    <Route path="/hitta-vandring" element={<HittaVandring />} />
    {PLANERADE.map((sida) => (
      <Route key={sida} path={`/${sida}`} element={<PlaneradSida key={sida} sida={sida} />} />
    ))}
  </>
)
