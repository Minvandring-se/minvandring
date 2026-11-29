# MinVandring

Planera. Packa. Upplev. Planera vandringen tillsammans: packning, mat och rutt på ett ställe.

Ny i koden? Börja med [docs/arkitektur.md](docs/arkitektur.md): vad appen gör, tekniken, modulerna och hur data går till Supabase. Varje modul i `src/moduler/` och ramen i `src/app/` har en egen README.md.

## Kom igång

```bash
npm install
cp .env.example .env.local   # fyll i nycklarna från Supabase → Project Settings → API
npm run dev
```

## Databasen

Migreringarna i `supabase/migrations/` körs med Supabase CLI. Första gången:

```bash
npx supabase login
npx supabase link --project-ref psvuzkkauiqhimnhtjep
```

Se vilka migreringar som är körda och kör de nya:

```bash
npx supabase migration list
npx supabase db push --remote
```

## Kommandon

| Kommando | Gör |
|---|---|
| `npm run dev` | Startar appen lokalt |
| `npm run build` | Bygger för produktion |
| `npm test` | Kör testerna |
| `npm run lint` | Kollar koden |

Mer i [docs/arkitektur.md](docs/arkitektur.md). Vad som finns och vad som är planerat står i [docs/funktioner.md](docs/funktioner.md), och vad som skulle byggas först i [docs/version-1.md](docs/version-1.md). Regler för koden (och för Claude Code) står i [CLAUDE.md](CLAUDE.md), och designen i [docs/design/riktning.md](docs/design/riktning.md).
