# Orders stay `placed`

## Recognise it

New orders show `placed` in the orders panel and never change to `assigned`. This is often confused with orders that are waiting for a free courier: those are assigned on a later tick, within a few minutes.

## Check

1. `npx wrangler tail --env <env>`: each new order should log `[queue] order.placed order=<id>` within a few seconds.
   - No `[queue]` lines: the consumer isn't receiving. `npx wrangler queues list` should show `order-events-<env>`, with this Worker as both producer and consumer.
   - `[queue]` lines followed by an error: read it; the consumer's database query or the city object failed.
2. Run [`queries/stuck-orders.sql`](../queries/stuck-orders.sql) against the environment's database. Orders `placed` for more than 2 minutes are stuck.
3. Couriers: if every courier is busy (the panel shows them all with a job), new orders wait. That isn't a fault.

## Fix

- Missing queue or consumer → the developer creates the queue (`npx wrangler queues create order-events-<env>`) and deploys again with `npm run deploy:<env>`.
- Consumer errors → fix the cause in the code, through an issue and a PR.
- An order stuck while couriers are free → assign it by hand: `POST /api/orders/<id>/assign` with `{"courier_id": <id>}`, done by a dispatcher.

## Escalate

If more than 5 orders are stuck while couriers are free, open an `incident` issue with the query's output and the `wrangler tail` lines.

## Seen in

- None yet.
