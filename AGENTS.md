# Meals — Agent notes

App-specific notes only. Shared stack conventions (wrangler, D1, deploys, PR workflow, UI rules) live in the `app-stack` skill.

## Secrets

- `GOOGLE_CLIENT_SECRET` — Worker secret (from `op://Claude/Google OAuth/credential`).
- `IMPORT_SECRET` — optional Worker secret enabling `POST /api/import` with `Authorization: Bearer <IMPORT_SECRET>` (signed-in JSON uploads on `/recipes` also work without it).

## Data & repo policy

- This repo is **public**. Never commit real recipe exports (`.zip` / cleaned JSON bundles) or personal details. All recipes live in D1.
- Recipes are imported as pre-cleaned JSON (`ImportBundle` in `src/lib/types.ts`). No LLM calls run inside the app.
- Keep `Check` and `Shop` simple — no supermarket links or third-party grocery integrations.

## Ports & CSP

- E2E and `scripts/shot.sh` run on port `5189`.
- `vite.config.ts` allows `img-src` from `https://media.cookbookmanager.com` for recipe thumbnails.
