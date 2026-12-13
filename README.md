# Dispatch

A small food delivery dispatcher. Customers order from (fake) restaurants in Bucharest, the dispatcher assigns
each order to a courier, and a live map shows the courier bots riding along real streets.

All people, phone numbers and addresses are generated with Faker. Street data © OpenStreetMap contributors (ODbL).

## Stack

- **Cloudflare Workers** (TypeScript) for the API, static frontend (`public/`) and queue consumer
- **Durable Object** `CityDispatch` (one per city): live courier state, WebSocket to the map, alarm every 30 s that moves all bots
- **Cloudflare Queues** `order-events-*` for order events (placed / assigned / picked up / delivered)
- **Postgres** (Neon in the cloud, [PGlite](https://pglite.dev) locally) for restaurants, customers, couriers, orders and courier GPS history
- **MapLibre** + **OpenFreeMap** tiles for the map
- Routes are precomputed from OSM by `scripts/build-city.mjs` into `src/data/city.json` (no routing service at runtime)

## Running locally

Needs Node 22+.

```sh
npm install
```

Create `.env` and `.dev.vars` (both gitignored) with:

```
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/postgres?sslmode=disable
ADMIN_TOKEN=<any long random string>
```

How the system and its platforms behave is in [`docs/`](docs/README.md). Rules for coding agents are in [`AGENTS.md`](AGENTS.md) (Claude Code reads it through `CLAUDE.md`). Claude Code can't read these files: `.claude/settings.json` denies them to its file tools, and the `.claude/hooks/no-env.js` hook refuses shell commands that name them or search recursively through ignored files. That's a guard against accidents, not a security boundary. Keep the values in these files limited to local and dev.

Then in three terminals:

```sh
npm run db      # local Postgres (PGlite) on port 5433, data in .pglite/
npm run seed    # creates tables and fake data (wipes everything!)
npm run dev     # http://localhost:8787
```

Open http://localhost:8787, pick a customer and restaurant and place an order. It gets assigned to the nearest free
courier, picked up and delivered in a few minutes.

Run `npm run seed` again any time to start over (it also resets the simulation if the dev server is running).

### Running the agent in the devcontainer

How a piece of work runs, from issue to deploy, with worked examples: [`docs/guides/working-with-agents.md`](docs/guides/working-with-agents.md).

Coding agents work in `.devcontainer/`: they reach only this repository, their own logins and the hosts in `.devcontainer/allowed-domains.txt` (GitHub, Claude and the npm registry). Neon, Cloudflare and any other host are refused, so an agent can't deploy, reach a database or send out what it reads. The container keeps its own `node_modules` in a volume, because the host's holds Windows binaries.

1. Install Docker Desktop (on Windows, with WSL2) and VS Code's Dev Containers extension. Check that `docker run --rm hello-world` works.
2. In VS Code's settings, turn off sharing git credentials with containers and copying `~/.gitconfig`, and stop any SSH agent on your machine.
3. Run **Dev Containers: Reopen in Container**. The container starts only if its firewall proves itself (`example.com` unreachable, GitHub and the Claude API reachable). On each attach, `check-credentials.js` must print "Container check OK".
4. Inside it, log `gh` in with the agent's fine-grained token (this repository only), and only there: `gh auth login` (paste the token), then `gh auth setup-git`. Then run `claude` and sign in with your Claude subscription. Never set `ANTHROPIC_API_KEY`. Both logins stay in volumes across rebuilds.

A host the build needs is unreachable? Add it to `allowed-domains.txt` in a PR, then **Dev Containers: Rebuild Container**: the firewall reads the list only at build time.

## Tests

```sh
npm test
```

## API

| Method | Path | |
|---|---|---|
| GET | `/api/bootstrap` | restaurants, customers, couriers and live courier positions |
| GET | `/api/orders?limit=50` | latest orders |
| POST | `/api/orders` | `{ customer_id, restaurant_id, items, total_cents, notes }` |
| POST | `/api/orders/:id/assign` | `{ courier_id }` manual assignment |
| GET | `/api/couriers/:id/history` | last hour of GPS points |
| POST | `/api/admin/reset` | restart the courier simulation (needs `Authorization: Bearer <ADMIN_TOKEN>`) |
| GET | `/ws` | WebSocket: `hello`, `tick` (courier paths for the next 30 s), `orders` |

## Deploying

There are two environments in `wrangler.toml`: `dev` (worker `dispatch-dev`) and `prod` (worker `dispatch`), both on
`*.workers.dev`. Each needs its own Neon database and queue:

```sh
npx wrangler queues create order-events-dev
npx wrangler secret put DATABASE_URL --env dev
npx wrangler secret put ADMIN_TOKEN --env dev
DATABASE_URL=<neon url> node scripts/seed.mjs
npm run deploy:dev
```

Same for prod with `order-events-prod`, `--env prod` and `npm run deploy:prod`.

Couriers ride at `COURIER_SPEED_MPS` (in `wrangler.toml`): 15 m/s locally and on dev so a demo delivery takes a few
minutes, 5 m/s (a real e-bike) on prod. Every API and WebSocket request is rate limited per IP (60 reads and 10 writes
a minute).

## Changing the city

Edit `BBOX` in `scripts/build-city.mjs`, run `npm run build-city`, then re-seed.
