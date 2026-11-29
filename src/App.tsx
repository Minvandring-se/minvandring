import { lazy, Suspense, type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router'
import { Felgrans } from '@/components/Felgrans'
import { Layout } from '@/components/Layout'
import { RullaUpp } from '@/components/RullaUpp'
import { useSession, GlomtLosenord, LoggaIn, NyttLosenord, SkapaKonto } from '@/moduler/konto'
import { GaMed } from '@/moduler/turer'
import { Integritet, Start } from '@/moduler/start'

// Sidorna för inloggade ligger i egna JS-filer och hämtas först när de behövs, liksom ramen med sidomenyn
// (höjdkurvorna och ikonerna är stora). Startsidan, sidorna för konto och inloggning samt integritetssidan ligger kvar
// i huvudfilen.
const AppSkal = lazy(() => import('@/components/app/AppSkal').then((m) => ({ default: m.AppSkal })))
const Hem = lazy(() => import('@/moduler/start/sidor/Hem').then((m) => ({ default: m.Hem })))
const HittaVandring = lazy(() => import('@/moduler/start/sidor/HittaVandring').then((m) => ({ default: m.HittaVandring })))
const MinaTurer = lazy(() => import('@/moduler/turer/sidor/MinaTurer').then((m) => ({ default: m.MinaTurer })))
const Forrad = lazy(() => import('@/moduler/utrustning/sidor/Forrad').then((m) => ({ default: m.Forrad })))
const Profil = lazy(() => import('@/moduler/konto/sidor/Profil').then((m) => ({ default: m.Profil })))
const TurRam = lazy(() => import('@/moduler/turer/sidor/TurRam').then((m) => ({ default: m.TurRam })))
const TurOversikt = lazy(() => import('@/moduler/turer/sidor/TurOversikt').then((m) => ({ default: m.TurOversikt })))
const TurMat = lazy(() => import('@/moduler/mat/sidor/TurMat').then((m) => ({ default: m.TurMat })))
const TurEtapper = lazy(() => import('@/moduler/turer/sidor/TurEtapper').then((m) => ({ default: m.TurEtapper })))
const TurPackning = lazy(() => import('@/moduler/packning/sidor/TurPackning').then((m) => ({ default: m.TurPackning })))
const TurInkopslista = lazy(() => import('@/moduler/mat/sidor/TurInkopslista').then((m) => ({ default: m.TurInkopslista })))
const TurAnteckningar = lazy(() => import('@/moduler/turer/sidor/TurAnteckningar').then((m) => ({ default: m.TurAnteckningar })))
const Packlistor = lazy(() => import('@/moduler/packning/sidor/Packlistor').then((m) => ({ default: m.Packlistor })))
const Packlista = lazy(() => import('@/moduler/packning/sidor/Packlista').then((m) => ({ default: m.Packlista })))
const Startmallsida = lazy(() => import('@/moduler/packning/sidor/Packlista').then((m) => ({ default: m.Startmallsida })))
const KomIhag = lazy(() => import('@/moduler/komihag/sidor/KomIhag').then((m) => ({ default: m.KomIhag })))
const TurKommerSnart = lazy(() => import('@/moduler/turer/sidor/TurKommerSnart').then((m) => ({ default: m.TurKommerSnart })))
const Installningar = lazy(() => import('@/moduler/konto/sidor/Installningar').then((m) => ({ default: m.Installningar })))
const Matplanering = lazy(() => import('@/moduler/mat/sidor/Matplanering').then((m) => ({ default: m.Matplanering })))
const Matkatalog = lazy(() => import('@/moduler/mat/sidor/Matkatalog').then((m) => ({ default: m.Matkatalog })))
const Torkapost = lazy(() => import('@/moduler/mat/sidor/Torkapost').then((m) => ({ default: m.Torkapost })))
const Kallor = lazy(() => import('@/moduler/mat/sidor/Kallor').then((m) => ({ default: m.Kallor })))
const Skafferi = lazy(() => import('@/moduler/mat/sidor/Skafferi').then((m) => ({ default: m.Skafferi })))
const Recept = lazy(() => import('@/moduler/mat/sidor/Recept').then((m) => ({ default: m.Recept })))
const Mattips = lazy(() => import('@/moduler/mat/sidor/Mattips').then((m) => ({ default: m.Mattips })))
const Receptsida = lazy(() => import('@/moduler/mat/sidor/Receptsida').then((m) => ({ default: m.Receptsida })))
const Mattipsartikel = lazy(() => import('@/moduler/mat/sidor/Mattipsartikel').then((m) => ({ default: m.Mattipsartikel })))
const Vanner = lazy(() => import('@/moduler/vanner/sidor/Vanner').then((m) => ({ default: m.Vanner })))
const VanLank = lazy(() => import('@/moduler/vanner/sidor/VanLank').then((m) => ({ default: m.VanLank })))
const PlaneradSida = lazy(() => import('@/moduler/start/sidor/PlaneradSida').then((m) => ({ default: m.PlaneradSida })))

/** Sidorna i menyn som inte är byggda än. De visar vad sidan blir, med "Kommer snart". */
const PLANERADE = ['dagbok', 'statistik'] as const
const Utrustningskatalog = lazy(() => import('@/moduler/utrustning/sidor/Utrustningskatalog').then((m) => ({ default: m.Utrustningskatalog })))

function Laddar({ text = 'Hämtar …' }: { text?: string }) {
  return (
    <p role="status" className="text-muted-foreground">
      {text}
    </p>
  )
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
  return (
    <Layout>
      <RullaUpp />
      {/* Fångar fel på sidorna utan sidomeny. De inloggade sidorna har en egen felgräns inne i ramen. */}
      <Felgrans aterstall={pathname}>
      {/* Medan en sidas fil hämtas visas en tom yta, utan text som blinkar förbi. Inne i ramen har sidorna en egen
          laddning med platshållare. */}
      <Suspense fallback={<div aria-busy className="min-h-dvh" />}>
      <Routes>
        <Route path="/" element={<Start />} />
        <Route path="/logga-in" element={<LoggaIn />} />
        <Route path="/skapa-konto" element={<SkapaKonto />} />
        <Route path="/glomt-losenord" element={<GlomtLosenord />} />
        <Route path="/nytt-losenord" element={<NyttLosenord />} />
        <Route path="/integritet" element={<Integritet />} />
        <Route path="/kallor" element={<Kallor />} />
        <Route path="/ga-med/:kod" element={<GaMed />} />
        <Route path="/van/:kod" element={<VanLank />} />
        {/* De inloggade sidorna, i ramen med sidomeny och bottennavigation. */}
        <Route element={<Inloggad><AppSkal /></Inloggad>}>
          <Route path="/turer" element={<MinaTurer />} />
          {/* Turen är en ram med delsidor. Ramen hämtar turen och deltagarna en gång. */}
          <Route path="/tur/:id" element={<TurRam />}>
            <Route index element={<TurOversikt />} />
            <Route path="mat" element={<TurMat />} />
            <Route path="etapper" element={<TurEtapper />} />
            <Route path="packning" element={<TurPackning />} />
            <Route path="anteckningar" element={<TurAnteckningar />} />
            <Route path="mat/inkopslista" element={<TurInkopslista />} />
            {/* Flikarna som inte är byggda än. Okända delar visar översikten. */}
            <Route path=":del" element={<TurKommerSnart />} />
            <Route path="*" element={<TurOversikt />} />
          </Route>
          <Route path="/forrad" element={<Forrad />} />
          <Route path="/packlistor" element={<Packlistor />} />
          <Route path="/packlistor/minvandring/:id" element={<Startmallsida />} />
          <Route path="/packlistor/:id" element={<Packlista />} />
          <Route path="/kom-ihag" element={<KomIhag />} />
          <Route path="/hem" element={<Hem />} />
          <Route path="/hitta-vandring" element={<HittaVandring />} />
          <Route path="/profil" element={<Profil />} />
          <Route path="/installningar" element={<Installningar />} />
          <Route path="/utrustning" element={<Utrustningskatalog />} />
          <Route path="/matplanering" element={<Matplanering />} />
          <Route path="/matplanering/katalog" element={<Matkatalog />} />
          <Route path="/matplanering/katalog/torka-sjalv/:slug" element={<Torkapost />} />
          <Route path="/matplanering/skafferi" element={<Skafferi />} />
          <Route path="/matplanering/recept" element={<Recept />} />
          <Route path="/matplanering/recept/:id" element={<Receptsida />} />
          <Route path="/matplanering/tips" element={<Mattips />} />
          <Route path="/matplanering/tips/:nyckel" element={<Mattipsartikel />} />
          <Route path="/vanner" element={<Vanner />} />
          {/* Sidan hette Vandringskompisar och låg på /kompisar. */}
          <Route path="/kompisar" element={<Navigate to="/vanner" replace />} />
          {PLANERADE.map((sida) => (
            <Route key={sida} path={`/${sida}`} element={<PlaneradSida key={sida} sida={sida} />} />
          ))}
        </Route>
        <Route
          path="*"
          element={
            <p>
              Sidan finns inte. <Link to="/" className="underline hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">Till startsidan</Link>
            </p>
          }
        />
      </Routes>
      </Suspense>
      </Felgrans>
    </Layout>
  )
}
