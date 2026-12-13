import { DurableObject } from "cloudflare:workers";
import { Client } from "pg";
import { Env, withDb } from "./db";
import { PendingOrder, SimEvent, SPEED_MPS, State, TICK_SECONDS, assign, assignPending, newState, position, tick } from "./sim";

const STATUS: Record<SimEvent["type"], [string, string]> = {
  "order.assigned": ["assigned", "assigned_at"],
  "order.picked_up": ["picked_up", "picked_up_at"],
  "order.delivered": ["delivered", "delivered_at"],
};

// One instance per city: owns live courier state, moves the bots every tick, pushes positions to map clients.
export class CityDispatch extends DurableObject<Env> {
  async load(db?: Client): Promise<State> {
    const saved = await this.ctx.storage.get<State>("state");
    if (saved) return saved;
    const couriers = db
      ? (await db.query("SELECT id, name FROM couriers WHERE active ORDER BY id")).rows
      : await withDb(this.env, async (db) => (await db.query("SELECT id, name FROM couriers WHERE active ORDER BY id")).rows);
    console.log(`[dispatch] starting simulation with ${couriers.length} couriers`);
    return newState(couriers);
  }

  async ensureRunning() {
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + 1000);
  }

  async record(db: Client, events: SimEvent[]) {
    for (const e of events) {
      const [status, col] = STATUS[e.type];
      await db.query(`UPDATE orders SET status = $1, courier_id = $2, ${col} = now() WHERE id = $3`, [status, e.courierId, e.orderId]);
      await this.env.ORDER_EVENTS.send({ ...e, at: new Date().toISOString() });
    }
    if (events.length) this.broadcast({ type: "orders" });
  }

  async dispatch(order: PendingOrder) {
    await withDb(this.env, async (db) => {
      const state = await this.load(db);
      state.pending.push(order);
      await this.record(db, assignPending(state));
      await this.ctx.storage.put("state", state);
    });
    await this.ensureRunning();
  }

  async assignManually(order: PendingOrder, courierId: number) {
    await withDb(this.env, async (db) => {
      const state = await this.load(db);
      await this.record(db, assign(state, order, courierId));
      await this.ctx.storage.put("state", state);
    });
  }

  async snapshot() {
    const state = await this.load();
    return state.couriers.map((c) => ({ id: c.id, name: c.name, busy: !!c.job, orderId: c.job?.orderId ?? null, position: position(c) }));
  }

  async reset() {
    await this.ctx.storage.delete("state");
    await this.ensureRunning();
  }

  async alarm() {
    const started = Date.now();
    await this.ctx.storage.setAlarm(started + TICK_SECONDS * 1000);
    await withDb(this.env, async (db) => {
      const state = await this.load(db);
      const { moves, events } = tick(state, Number(this.env.COURIER_SPEED_MPS) || SPEED_MPS);
      await this.ctx.storage.put("state", state);
      this.broadcast({ type: "tick", interval: TICK_SECONDS * 1000, couriers: moves });
      await this.record(db, events);
      // location history for the courier app / disputes
      const values = moves.map((m, i) => `($${i * 3 + 1}, $${i * 3 + 2}, $${i * 3 + 3})`).join(",");
      const params = moves.flatMap((m) => [m.id, m.path.at(-1)![0], m.path.at(-1)![1]]);
      if (moves.length) await db.query(`INSERT INTO courier_locations (courier_id, lat, lng) VALUES ${values}`, params);
      console.log(`[dispatch] tick couriers=${moves.length} events=${JSON.stringify(events)} pending=${state.pending.length} took=${Date.now() - started}ms`);
    });
  }

  async fetch(req: Request) {
    if (req.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.send(JSON.stringify({ type: "hello", couriers: await this.snapshot() }));
    await this.ensureRunning();
    return new Response(null, { status: 101, webSocket: client });
  }

  broadcast(msg: unknown) {
    const data = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(data);
      } catch {}
    }
  }
}
