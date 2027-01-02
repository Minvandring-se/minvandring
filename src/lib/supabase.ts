import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { fetchMedRapport } from '@/lib/felrapport'
import { glomVidAndring } from '@/lib/senastSett'
import { sessionsnyckel } from '@/lib/session'
import { supabaseAdress } from '@/lib/supabaseAdress'

const url = supabaseAdress(import.meta.env.VITE_SUPABASE_URL)
const nyckel = import.meta.env.VITE_SUPABASE_ANON_KEY

/** Var inloggningen ligger sparad i webbläsaren, se src/lib/session.ts. */
export const sessionsplats: string | null = url ? sessionsnyckel(url) : null

/** null när nycklarna saknas i .env.local. Då visar appen en ruta om hur man kommer igång. */
export const supabase: SupabaseClient | null = url && nyckel ? createClient(url, nyckel, { auth: { storageKey: sessionsplats ?? undefined }, global: { fetch: glomVidAndring(fetchMedRapport) } }) : null
