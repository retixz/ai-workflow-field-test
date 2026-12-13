# Cloudflare Workers, Neon and PGlite: how they behave here

Verified on Wrangler 4.173.1, compatibility date 2026-12-01, unless marked *unverified*.

## Postgres from a Worker

- `pg` connects over TCP from Workers with `nodejs_compat` on. `withDb` (`src/db.ts`) opens one client per request and closes it.
- Neon: the connection string Neon shows includes `channel_binding=require`. The setup removed it before storing `DATABASE_URL`. *Unverified* whether `pg` in Workers would fail with it.
- With `sslmode=require`, `pg` prints a warning that it treats the mode as `verify-full`. The connection works.
- Locally, `pglite-server` (`npm run db`) speaks the Postgres protocol on port 5433, without SSL (`sslmode=disable`), up to 10 connections.

## Durable Objects

- Alarms: one alarm per object. `setAlarm` replaces it, and `getAlarm()` is `null` when none is set. The tick re-arms at the start of `alarm()`, so a slow tick doesn't drift the schedule.
- WebSockets use the hibernation API (`ctx.acceptWebSocket`, `getWebSockets()`); a broadcast sends to every accepted socket.

## Queues

- Producer and consumer can be the same Worker. A queue must exist before deploying a Worker that binds it (`npx wrangler queues create <name>`, by the developer).

## Rate-limiting binding

- `[[ratelimits]]` with `simple = { limit, period }`; `period` can only be 10 or 60 seconds.
- The count is per Cloudflare location and eventually consistent: on dev, about 18 writes got through in the first minute against a limit of 10 before the 429s started. Treat it as abuse protection, not an exact quota.

## Secrets

- Worker secrets (`npx wrangler secret put <NAME> --env <env>`) aren't readable after they're set; `npx wrangler secret list` shows only names. `wrangler dev` reads local values from `.dev.vars`.
