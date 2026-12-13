# The couriers on the map don't move

## Recognise it

The markers stay in place for more than 30 s, or the map is empty. The usual confusion: the page is open but its WebSocket isn't connected (the browser console shows the error).

## Check

1. `curl https://<worker>.workers.dev/health` should return `{"ok":true}`. Any other answer means the Worker itself is down: check the latest deploy.
2. `npx wrangler tail --env <env>` should show a `[dispatch] tick couriers=10 …` line every 30 s.
   - No tick lines: the Durable Object's alarm isn't running. Any request to the city object, such as opening the map, re-arms it.
   - `couriers=0`: the courier list was empty when the simulation started.
   - `request failed <method> <path>: <name> <code>` lines. A five-character code is a Postgres SQLSTATE: class `08` (connection) or `28` (authentication) means the database can't be reached, so go to step 3. The line has no error message, by design (#16). To see the message, reproduce the failure locally.
3. Database: run [`queries/health.sql`](../queries/health.sql) against the environment's database. It should list active couriers and the counts of orders by status.
4. The WebSocket: in the browser's network tab, `/ws` should answer `101`. A `429` means the visitor went over `READ_LIMIT` ([0004](../../docs/decisions/0004-rate-limit-with-workers-binding.md)); it clears within a minute.

## Fix

- No tick lines → open the map once, and check again after 30 s.
- `couriers=0` → check that `health.sql` lists active couriers, then the developer calls `POST /api/admin/reset` with `Authorization: Bearer <ADMIN_TOKEN>` to restart the simulation.
- A database error → check the `DATABASE_URL` secret's key and Neon's status page. If the secret has to change, the developer sets it again with `npx wrangler secret put DATABASE_URL --env <env>`.

## Escalate

If ticks are still missing 5 minutes after a deploy or a reset, open an `incident` issue with the `wrangler tail` output, minus any personal data.

## Seen in

- None yet.
