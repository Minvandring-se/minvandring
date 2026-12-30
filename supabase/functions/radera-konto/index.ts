// Edge Function radera-konto: raderar den inloggades eget konto (Inställningar, Radera kontot). Appen får inte ta bort
// konton själv, eftersom det kräver service role, som bara finns här på servern. Bara inloggade når den, så publicera med
//   npx supabase functions deploy radera-konto
// utan --no-verify-jwt. SUPABASE_URL och SUPABASE_SERVICE_ROLE_KEY finns redan i funktionen.
import { raderaKonto } from './radera.ts'

declare const Deno: {
  env: { get(namn: string): string | undefined }
  serve(hanterare: (req: Request) => Response | Promise<Response>): void
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const svar = (status: number, kropp: unknown) => Response.json(kropp, { status, headers: CORS })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  if (req.method !== 'POST') return svar(405, { fel: 'Bara POST' })
  const url = Deno.env.get('SUPABASE_URL')
  const nyckel = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !nyckel) return svar(500, { fel: 'Funktionen saknar inställningar' })
  try {
    const { status, fel } = await raderaKonto(req.headers.get('Authorization'), { url, nyckel, hamta: fetch })
    return svar(status, fel ? { fel } : { raderat: true })
  } catch {
    return svar(502, { fel: 'Kontot gick inte att radera' })
  }
})
