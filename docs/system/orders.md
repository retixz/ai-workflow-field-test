# Orders: API, queue and assignment

## Flow

1. `POST /api/orders` with `customer_id`, `restaurant_id` and `items` inserts the order (`status = placed`) and sends `{type: "order.placed", orderId}` to the queue bound as `ORDER_EVENTS`.
2. The same Worker consumes the queue (`queue()` in `src/index.ts`). For `order.placed` it calls the city object's `dispatch()`.
3. The object adds the order to `pending` and runs `assignPending` (`src/sim.ts`): the oldest pending order goes to the nearest free courier, by straight-line distance to the restaurant. If no courier is free, the order waits and is assigned on a later tick.
4. From there the tick drives it to `picked_up` and `delivered` ([`dispatch.md`](dispatch.md)).

A dispatcher can also assign by hand: `POST /api/orders/:id/assign` with `courier_id` (the dropdowns on the map page).

## Endpoints

The table in `README.md` lists them. The ones the map page uses are `GET /api/bootstrap`, `GET /api/orders?limit=` and `/ws`.

## Queues per environment

| local | dev | prod |
|---|---|---|
| `order-events-local` | `order-events-dev` | `order-events-prod` |

Consumers take batches of up to 10 messages and wait at most 1 s.

## Rate limits

Every request that reaches the Worker goes through the Workers rate-limiting binding, keyed by `cf-connecting-ip`. That includes opening `/ws`, a `GET`. Static files in `public/` are served before the Worker runs (the Static Assets default; not measured here).

- `GET`: `READ_LIMIT`, 60 per 60 s.
- Other methods: `WRITE_LIMIT`, 10 per 60 s.
- Over the limit: `429` with `retry-after: 60`.

The limits are approximate ([`../platform/workers.md`](../platform/workers.md)). Each environment uses its own `namespace_id`s.
