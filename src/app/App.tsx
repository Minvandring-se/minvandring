import { lazy, Suspense, type ReactNode } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { FinnsInte } from '@/app/FinnsInte'
import { Felgrans } from '@/app/Felgrans'
import { Layout } from '@/app/Layout'
import { RullaUpp } from '@/app/RullaUpp'
import { useFokusPaFel } from '@/hooks/useFokusPaFel'
import { useSession } from '@/moduler/konto'
import * as komihag from '@/moduler/komihag/rutter'
import * as konto from '@/moduler/konto/rutter'
import * as mat from '@/moduler/mat/rutter'
import * as packning from '@/moduler/packning/rutter'
import * as start from '@/moduler/start/rutter'
import * as turer from '@/moduler/turer/rutter'
import * as utrustning from '@/moduler/utrustning/rutter'
import * as vanner from '@/moduler/vanner/rutter'

// Varje modul har sina sidor i rutter.tsx. Sidorna för inloggade ligger i egna JS-filer och hämtas först när de
// behövs, liksom ramen med sidomenyn (höjdkurvorna och ikonerna är stora). Startsidan, sidorna för konto och
// inloggning, gå med via länk samt integritetssidan ligger kvar i huvudfilen.
const AppSkal = lazy(() => import('@/app/AppSkal').then((m) => ({ default: m.AppSkal })))

function Laddar({ text = 'Hämtar …' }: { text?: string }) {
  return (
    <p role="status" className="text-muted-foreground">
      {text}
    </p>
  )
}

/** Ramen för en sida som inte finns: den inloggade ramen med sidomenyn, eller den vanliga sidan för den som inte är inloggad. */
function FinnsInteRam() {
  const session = useSession()
  if (session === undefined) return <Laddar />
  return session ? <AppSkal /> : <Outlet />
}

/** Sidor som kräver inloggning. Skickar till inloggningen och tillbaka efteråt. */
function Inloggad({ children }: { children: ReactNode }) {
  const session = useSession()
  const { pathname, search, hash } = useLocation()
  if (session === undefined) return <Laddar />
  // Hela adressen följer med, så att till exempel filtret i förrådet eller #bjud-in i en tur finns kvar efter inloggningen.
  if (session === null) return <Navigate to={`/logga-in?vidare=${encodeURIComponent(pathname + search + hash)}`} replace />
  return children
}

export default function App() {
  const { pathname } = useLocation()
  useFokusPaFel()
  return (
    <Layout>
      <RullaUpp />
      {/* Fångar fel på sidorna utan sidomeny. De inloggade sidorna har en egen felgräns inne i ramen. */}
      <Felgrans aterstall={pathname}>
      {/* Medan en sidas fil hämtas visas en tom yta, utan text som blinkar förbi. Inne i ramen har sidorna en egen
          laddning med platshållare. */}
      <Suspense fallback={<div aria-busy className="min-h-dvh" />}>
      <Routes>
        {start.oppnaRutter}
        {konto.oppnaRutter}
        {mat.oppnaRutter}
        {turer.oppnaRutter}
        {vanner.oppnaRutter}
        {/* De inloggade sidorna, i ramen med sidomeny och bottennavigation. */}
        <Route element={<Inloggad><AppSkal /></Inloggad>}>
          {turer.inloggadeRutter}
          {/* Turen är en ram med delsidor. Ramen hämtar turen och deltagarna en gång. */}
          <Route path="/tur/:id" element={<turer.TurRam />}>
            {turer.turflikar}
            {mat.turflikar}
            {packning.turflikar}
          </Route>
          {utrustning.inloggadeRutter}
          {packning.inloggadeRutter}
          {komihag.inloggadeRutter}
          {start.inloggadeRutter}
          {konto.inloggadeRutter}
          {mat.inloggadeRutter}
          {vanner.inloggadeRutter}
        </Route>
        <Route element={<FinnsInteRam />}>
          <Route path="*" element={<FinnsInte />} />
        </Route>
      </Routes>
      </Suspense>
      </Felgrans>
    </Layout>
  )
}
