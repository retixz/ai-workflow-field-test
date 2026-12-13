# 0002: The local database is PGlite behind a Postgres socket server

Status: accepted · Date: 2026-12-13

## Context

`wrangler dev` runs the Worker locally, and it talks to Postgres with `pg` over TCP. The cloud environments use Neon. A local run must use seed data only, never a shared database, and Docker isn't installed on the development machine.

## Decision

`npm run db` starts `pglite-server` (`@electric-sql/pglite-socket`) on port 5433 with the data in `.pglite/` (gitignored). Locally, `DATABASE_URL` points to it with `sslmode=disable`. `npm run seed` fills it with generated data.

## Alternatives rejected

- Postgres in Docker: needs a container engine that isn't installed.
- A Neon branch per developer: a cloud resource for every local run, and a run that can reach the network.
- SQLite or D1 locally: a different SQL dialect than production.

## Consequences

- No installation beyond `npm install`; the local database is a folder that can be deleted.
- PGlite isn't the Postgres version Neon runs: SQL that works locally still needs a run on dev.
- At most 10 connections; `withDb` opens one per request.
