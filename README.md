# Lootka

Family money as a game. An installable web app (PWA) on Supabase.

## Run

```sh
npm install
npm run dev        # uses the Supabase project in .env
npm test
npm run build
```

To work against a local database instead: `npx supabase start`, then put the local URL and publishable key in `.env.local` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY`.

## Layout

- `src/screens` – sign-in, build your family, home, money, quests, family
- `src/lib/import` – one parser per bank (Kaspi Gold, Halyk). PDFs are read on the device; only rows are saved. Rows must add up to the statement's own totals or nothing is saved.
- `src/lib/logic.ts` – money map, life events, quest checks
- `src/lib/i18n.ts` – every string in English and Russian
- `src/components/Hero.tsx` – plays the hero animations in `public/heroes/<character>/<character>-<moment>.json`, tinted with the member's colour
- `supabase/migrations` – schema and row-level security; every table is visible only to its family

## Deploy

Pushing to `main` builds and publishes to GitHub Pages (`.github/workflows/deploy.yml`). Set Settings > Pages > Source to "GitHub Actions" once.
