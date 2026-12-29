import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/fraunces/wght.css'
import '@fontsource-variable/inter/wght.css'
import '@fontsource-variable/inter/wght-italic.css'
import '@fontsource-variable/montserrat/wght.css'
import './index.css'
import App from './app/App.tsx'
import { kopplaFelrapport, lyssnaPaFel } from './lib/felrapport'
import { startaUppdateringar, webblasaren } from './lib/uppdatering'
import { supabase } from './lib/supabase'
import { glomAllt, telefonen } from './lib/utanNat'

// Loggas man ut i en annan flik, eller gäller inloggningen inte längre, raderas det sparade på telefonen också.
supabase?.auth.onAuthStateChange((handelse) => {
  if (handelse === 'SIGNED_OUT') glomAllt(telefonen())
})

// Fel rapporteras bara från den riktiga sajten och bara för inloggade, som databasen kräver. Går rapporten inte fram händer inget.
if (supabase && window.location.hostname.endsWith('minvandring.se')) {
  const klient = supabase
  kopplaFelrapport((rapport) => {
    void klient.auth
      .getSession()
      .then(({ data }) => data.session && klient.rpc('rapportera_fel', rapport))
      .catch(() => {})
  })
  lyssnaPaFel()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)

// Service workern finns bara i den byggda appen.
if (import.meta.env.PROD) void startaUppdateringar(webblasaren())
