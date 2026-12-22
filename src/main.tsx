import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/fraunces/wght.css'
import '@fontsource-variable/inter/wght.css'
import '@fontsource-variable/inter/wght-italic.css'
import '@fontsource-variable/montserrat/wght.css'
import './index.css'
import App from './app/App.tsx'
import { startaUppdateringar, webblasaren } from './lib/uppdatering'
import { supabase } from './lib/supabase'
import { glomAllt, telefonen } from './lib/utanNat'

// Loggas man ut i en annan flik, eller gäller inloggningen inte längre, raderas det sparade på telefonen också.
supabase?.auth.onAuthStateChange((handelse) => {
  if (handelse === 'SIGNED_OUT') glomAllt(telefonen())
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)

// Service workern finns bara i den byggda appen.
if (import.meta.env.PROD) void startaUppdateringar(webblasaren())
