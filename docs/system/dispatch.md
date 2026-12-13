# Dispatch simulation and live map

## What it does

One Durable Object per city, `CityDispatch` (`src/dispatch.ts`), named by `CITY_NAME` (`bucharest`). It owns the live courier state, moves the courier bots, and pushes their positions to every open map.

- **Tick**: a Durable Object alarm fires every `TICK_SECONDS` = 30 s (`src/sim.ts`). The alarm re-arms first, then runs `tick()`.
- **Movement**: each courier advances along its current route by speed × 30 s. The speed is `COURIER_SPEED_MPS` from `wrangler.toml`, or `SPEED_MPS` = 5 m/s when unset.
- **Jobs**: an assigned courier rides to the restaurant (`order.picked_up` on arrival), then to the customer (`order.delivered`). Idle couriers cruise to a random other restaurant.
- **Events**: each `order.assigned`, `order.picked_up` and `order.delivered` sets the order's `status` and timestamp column in Postgres and is sent to the order queue.
- **State**: kept in the Durable Object's storage under `state`. It survives restarts and deploys.
- **Map**: browsers connect to `/ws`. On each tick the object broadcasts `{type: "tick", interval, couriers}` with the path each courier covers, and `public/app.js` animates them along it.
- **Reset**: `POST /api/admin/reset` with `Authorization: Bearer <ADMIN_TOKEN>` clears the state and restarts the simulation. It returns 401 without the token, and when no token is configured.

## Configuration per environment

| | local (`wrangler dev`) | dev | prod |
|---|---|---|---|
| Worker | `dispatch` (local only) | `dispatch-dev` | `dispatch` |
| `COURIER_SPEED_MPS` | 15 | 15 | 5 |

At 15 m/s a delivery across the area takes a few minutes; at 5 m/s it takes about as long as a real e-bike.

## How to check it works

- `GET /health` → `{"ok":true}`.
- Open the map: the courier markers move every 30 s.
- The Worker's logs show one `[dispatch] tick couriers=… events=… took=…ms` line every 30 s (`npm run dev` output locally, `npx wrangler tail --env <env>` in the cloud).
