// Raderar den inloggades eget konto. Ren logik med fetch som argument, testad i radera.test.ts.

export interface Miljo {
  /** Projektets adress, SUPABASE_URL. */
  url: string
  /** Service role-nyckeln. Finns bara på servern. */
  nyckel: string
  hamta: typeof fetch
}

/**
 * Vem som raderas avgörs bara av inloggningen i anropet, som Supabase Auth kontrollerar. Inget i anropet kan peka ut
 * någon annan. Profilbilden tas bort först, eftersom den inte försvinner med kontot: går det inte raderas inget, och
 * man kan försöka igen. Resten sköter databasen när kontot tas bort (public.konto_raderas och de främmande nycklarna).
 */
export async function raderaKonto(inloggning: string | null, { url, nyckel, hamta }: Miljo): Promise<{ status: number; fel?: string }> {
  if (!inloggning) return { status: 401, fel: 'Inte inloggad' }
  const svar = await hamta(`${url}/auth/v1/user`, { headers: { apikey: nyckel, Authorization: inloggning } })
  if (svar.status >= 500) return { status: 502, fel: 'Inloggningen gick inte att kontrollera' }
  if (!svar.ok) return { status: 401, fel: 'Inte inloggad' }
  const id = ((await svar.json()) as { id?: unknown }).id
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) return { status: 401, fel: 'Inte inloggad' }

  const server = { apikey: nyckel, Authorization: `Bearer ${nyckel}`, 'Content-Type': 'application/json' }
  // Svarar likadant när det inte finns någon bild.
  const bild = await hamta(`${url}/storage/v1/object/profilbilder`, { method: 'DELETE', headers: server, body: JSON.stringify({ prefixes: [`${id}/bild`] }) })
  if (!bild.ok) return { status: 502, fel: 'Profilbilden gick inte att ta bort' }
  const konto = await hamta(`${url}/auth/v1/admin/users/${id}`, { method: 'DELETE', headers: server, body: JSON.stringify({ should_soft_delete: false }) })
  if (!konto.ok) return { status: 502, fel: 'Kontot gick inte att radera' }
  return { status: 200 }
}
