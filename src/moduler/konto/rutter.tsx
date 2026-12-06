// Filen exporterar rutter, inte komponenter, så snabb omladdning (fast refresh) gäller inte här.
/* oxlint-disable react/only-export-components */
import { lazy } from 'react'
import { Navigate, Route } from 'react-router'
import { GlomtLosenord } from './sidor/GlomtLosenord'
import { LoggaIn } from './sidor/LoggaIn'
import { NyttLosenord } from './sidor/NyttLosenord'
import { SkapaKonto } from './sidor/SkapaKonto'

// Modulens rutter, som ramen (src/app/App.tsx) sätter ihop. Sidorna för konto och inloggning ligger i huvudfilen.
// Sidorna för inloggade ligger i egna JS-filer och hämtas först när de behövs.
const Avregistrera = lazy(() => import('./sidor/Avregistrera').then((m) => ({ default: m.Avregistrera })))
const Installningar = lazy(() => import('./sidor/Installningar').then((m) => ({ default: m.Installningar })))

/** Sidorna utan inloggning. */
export const oppnaRutter = (
  <>
    <Route path="/logga-in" element={<LoggaIn />} />
    <Route path="/skapa-konto" element={<SkapaKonto />} />
    <Route path="/glomt-losenord" element={<GlomtLosenord />} />
    <Route path="/nytt-losenord" element={<NyttLosenord />} />
    <Route path="/avregistrera/:kod" element={<Avregistrera />} />
  </>
)

/** Sidorna för inloggade, i ramen med sidomeny och bottennavigation. */
export const inloggadeRutter = (
  <>
    {/* Profil finns inte längre. Allt därifrån står i Inställningar, och gamla länkar leder dit. */}
    <Route path="/profil" element={<Navigate to="/installningar" replace />} />
    <Route path="/installningar" element={<Installningar />} />
  </>
)
