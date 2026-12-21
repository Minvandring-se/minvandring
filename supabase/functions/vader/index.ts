// Edge Function vader: hämtar väderprognosen för en plats från MET Norway (api.met.no) åt appen. Webbläsaren kan inte
// skicka den User-Agent som MET kräver, därför går anropet hit. Bara inloggade når den (JWT krävs), så publicera med
//   npx supabase functions deploy vader
// utan --no-verify-jwt. Inga hemligheter behövs. Datan är CC BY 4.0, och appen visar källan.
import { forenklaMet, metAdress, sparasSekunder, tolkaPlats, USER_AGENT } from './met.ts'

declare const Deno: { serve(hanterare: (req: Request) => Response | Promise<Response>): void }

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function svar(status: number, kropp: unknown, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(kropp), { status, headers: { ...CORS, 'Content-Type': 'application/json', ...extra } })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  if (req.method !== 'POST') return svar(405, { fel: 'Bara POST' })
  let kropp: { lat?: unknown; lon?: unknown }
  try {
    kropp = await req.json()
  } catch {
    return svar(400, { fel: 'Ogiltig fråga' })
  }
  const plats = tolkaPlats(kropp.lat, kropp.lon)
  if (!plats) return svar(400, { fel: 'Ogiltig plats' })

  let met: Response
  try {
    met = await fetch(metAdress(plats), { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } })
  } catch {
    return svar(502, { fel: 'Prognosen gick inte att hämta' })
  }
  if (!met.ok) return svar(502, { fel: `MET svarade ${met.status}` })
  const punkter = forenklaMet(await met.json())
  return svar(200, { plats, punkter }, { 'Cache-Control': `private, max-age=${sparasSekunder(met.headers.get('Expires'), Date.now())}` })
})
