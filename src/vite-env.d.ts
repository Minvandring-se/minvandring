/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
  /** Thunderforest-nyckeln för kartan över Sverige. Syns i webbläsaren, det är ingen hemlighet. Tom betyder bara Norge. */
  readonly VITE_THUNDERFOREST_KEY?: string
}

/** Början av commitens id i den publicerade appen, annars "lokal". Sätts i vite.config.ts. */
declare const __APPVERSION__: string

interface ImportMeta {
  readonly env: ImportMetaEnv
}
