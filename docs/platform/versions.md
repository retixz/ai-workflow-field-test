# Versions

| Component | Version | Read it with | Docs for this version |
|---|---|---|---|
| Workers runtime | compatibility date 2026-12-01, `nodejs_compat` | `compatibility_date` in `wrangler.toml` | [Compatibility dates](https://developers.cloudflare.com/workers/configuration/compatibility-dates/) |
| Wrangler | 4.x (4.173.1 at the time of writing) | `npx wrangler --version`, `package-lock.json` | [Wrangler](https://developers.cloudflare.com/workers/wrangler/) |
| Durable Objects | SQLite-backed (`new_sqlite_classes`) | `[[migrations]]` in `wrangler.toml` | [Durable Objects](https://developers.cloudflare.com/durable-objects/) |
| Postgres driver | `pg` 8.x | `package-lock.json` | [node-postgres](https://node-postgres.com/) |
| Neon Postgres | managed, region aws-eu-central-1 | Neon console | [Neon](https://neon.com/docs) |
| PGlite (local database) | `@electric-sql/pglite` 0.6, `pglite-socket` 0.3 | `package-lock.json` | [PGlite](https://pglite.dev/docs/) |
| MapLibre GL JS | 5.x from unpkg | `public/index.html` | [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) |
| TypeScript, Vitest | 7.x, 5.x | `package-lock.json` | |
| Node (scripts) | 18 or later | `node --version` | |

## Upgrade checklist

- Read the vendor's breaking changes between the old and new version.
- Re-verify every statement in `docs/platform/` that names the old version.
- Update this table and the links in `AGENTS.md`.
