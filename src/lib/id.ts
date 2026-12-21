// Id:n i adressen. Ett id som inte är ett uuid skickas aldrig till databasen, eftersom Postgres svarar med 400.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Är texten ett uuid, till exempel ett id ur adressen? */
export function arUuid(text: string | null | undefined): text is string {
  return typeof text === 'string' && UUID.test(text)
}
