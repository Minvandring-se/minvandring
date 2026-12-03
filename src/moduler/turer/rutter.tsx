// Filen exporterar rutter, inte komponenter, så snabb omladdning (fast refresh) gäller inte här.
/* oxlint-disable react/only-export-components */
import { lazy } from 'react'
import { Route } from 'react-router'
import { GaMed } from './sidor/GaMed'

// Modulens rutter, som ramen (src/app/App.tsx) sätter ihop. Sidan för att gå med via länk ligger i huvudfilen.
// Sidorna för inloggade ligger i egna JS-filer och hämtas först när de behövs.
const MinaTurer = lazy(() => import('./sidor/MinaTurer').then((m) => ({ default: m.MinaTurer })))
const TurOversikt = lazy(() => import('./sidor/TurOversikt').then((m) => ({ default: m.TurOversikt })))
const TurEtapper = lazy(() => import('./sidor/TurEtapper').then((m) => ({ default: m.TurEtapper })))
const TurAnteckningar = lazy(() => import('./sidor/TurAnteckningar').then((m) => ({ default: m.TurAnteckningar })))
const TurUtskrift = lazy(() => import('./sidor/TurUtskrift').then((m) => ({ default: m.TurUtskrift })))
const TurFardplan = lazy(() => import('./sidor/TurFardplan').then((m) => ({ default: m.TurFardplan })))
const TurGammalAdress = lazy(() => import('./sidor/TurGammalAdress').then((m) => ({ default: m.TurGammalAdress })))

/** Turens ram med delsidor. Ramen hämtar turen och deltagarna en gång. Flikarna läggs i den i App.tsx. */
export const TurRam = lazy(() => import('./sidor/TurRam').then((m) => ({ default: m.TurRam })))

/** Sidorna utan inloggning. */
export const oppnaRutter = <Route path="/ga-med/:kod" element={<GaMed />} />

/** Sidorna för inloggade, i ramen med sidomeny och bottennavigation. */
export const inloggadeRutter = <Route path="/turer" element={<MinaTurer />} />

/** Turens flikar, under /tur/:id. Borttagna flikar, gamla adresser och okända delar leder vidare (TurGammalAdress). */
export const turflikar = (
  <>
    <Route index element={<TurOversikt />} />
    <Route path="etapper" element={<TurEtapper />} />
    <Route path="anteckningar" element={<TurAnteckningar />} />
    <Route path="utskrift" element={<TurUtskrift />} />
    <Route path="fardplan" element={<TurFardplan />} />
    <Route path=":del" element={<TurGammalAdress />} />
    <Route path="*" element={<TurGammalAdress />} />
  </>
)
