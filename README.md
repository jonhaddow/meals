# Meals

A small household meal-planning web app structured as a three-step weekly order ticket:

1. **Plan** — Fill Monday–Sunday slots with imported recipes, reusable quick meals, or separate kids meals.
2. **Check** — Combine the week's ingredients by group (fresh, cupboard, staples), see which meals each item comes from, and mark what is already in the kitchen.
3. **Shop** — A plain tick-off list of what remains, plus any extra items added for the week.

## Tech stack

- SvelteKit 3 (Svelte 5 runes)
- Cloudflare Workers + D1 (SQLite via Drizzle ORM)
- Google OAuth allowlist sign-in
- Self-hosted Zilla Slab and IBM Plex Mono typography

## Local development

```bash
npm install
cp .dev.vars.example .dev.vars
npm run db:migrate:local
npm run dev
```

Run checks and tests:

```bash
npm run lint
npm run check
npm test
npm run test:e2e
```
