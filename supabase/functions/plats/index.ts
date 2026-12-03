// Edge Function plats: söker en ort i OpenStreetMaps Nominatim åt kartan, så att den kan zooma dit när man börjar rita.
// Nominatim kräver en egen User-Agent, därför går frågan hit. Bara inloggade når den (JWT krävs), så publicera med
//   npx supabase functions deploy plats
// utan --no-verify-jwt. Inga hemligheter behövs. Svaren sparas en vecka, och appen visar källan OpenStreetMap.
import { forstaTraff, nominatimAdress, tolkaFraga, USER_AGENT } from './sok.ts'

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
  let kropp: { fraga?: unknown }
  try {
    kropp = await req.json()
  } catch {
    return svar(400, { fel: 'Ogiltig fråga' })
  }
  const fraga = tolkaFraga(kropp.fraga)
  if (!fraga) return svar(400, { fel: 'Ogiltig fråga' })
  let osm: Response
  try {
    osm = await fetch(nominatimAdress(fraga), { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } })
  } catch {
    return svar(502, { fel: 'Platsen gick inte att söka' })
  }
  if (!osm.ok) return svar(502, { fel: `Nominatim svarade ${osm.status}` })
  return svar(200, { traff: forstaTraff(await osm.json()) }, { 'Cache-Control': 'private, max-age=604800' })
})
