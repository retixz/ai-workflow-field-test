import { isAuthorized } from "./auth";
import { CITY } from "./city";
import { Env, OrderEvent, withDb } from "./db";

export { CityDispatch } from "./dispatch";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "access-control-allow-origin": "*" } });

const cityDO = (env: Env) => env.CITY_DO.get(env.CITY_DO.idFromName(env.CITY_NAME));

async function handle(req: Request, env: Env, url: URL): Promise<Response> {
  const { pathname } = url;

  if (pathname === "/ws") return cityDO(env).fetch(req);
  if (pathname === "/health") return json({ ok: true });

  if (pathname === "/api/bootstrap") {
    return withDb(env, async (db) => {
      const [restaurants, customers, couriers] = await Promise.all([
        db.query("SELECT * FROM restaurants ORDER BY id"),
        db.query("SELECT * FROM customers ORDER BY name"),
        db.query("SELECT * FROM couriers ORDER BY id"),
      ]);
      return json({ city: CITY.city, center: CITY.center, restaurants: restaurants.rows, customers: customers.rows, couriers: couriers.rows, live: await cityDO(env).snapshot() });
    });
  }

  if (pathname === "/api/orders" && req.method === "GET") {
    const limit = Number(url.searchParams.get("limit") ?? 50);
    return withDb(env, async (db) => {
      const { rows } = await db.query(
        `SELECT o.*, c.name AS customer_name, c.address AS customer_address, r.name AS restaurant_name, k.name AS courier_name
         FROM orders o JOIN customers c ON c.id = o.customer_id JOIN restaurants r ON r.id = o.restaurant_id
         LEFT JOIN couriers k ON k.id = o.courier_id
         ORDER BY o.created_at DESC LIMIT $1`,
        [limit],
      );
      return json(rows);
    });
  }

  if (pathname === "/api/orders" && req.method === "POST") {
    const body: any = await req.json();
    if (!body.customer_id || !body.restaurant_id || !Array.isArray(body.items) || !body.items.length)
      return json({ error: "customer_id, restaurant_id and items are required" }, 400);
    return withDb(env, async (db) => {
      const customer = (await db.query("SELECT * FROM customers WHERE id = $1", [body.customer_id])).rows[0];
      const restaurant = (await db.query("SELECT * FROM restaurants WHERE id = $1", [body.restaurant_id])).rows[0];
      if (!customer || !restaurant) return json({ error: "unknown customer or restaurant" }, 404);
      const { rows } = await db.query(
        "INSERT INTO orders (customer_id, restaurant_id, items, total_cents, notes) VALUES ($1, $2, $3, $4, $5) RETURNING *",
        [customer.id, restaurant.id, JSON.stringify(body.items), body.total_cents, body.notes ?? null],
      );
      console.log(`[orders] new order #${rows[0].id} from ${restaurant.name} for ${customer.name}, ${customer.address} (notes: ${body.notes ?? "-"})`);
      await env.ORDER_EVENTS.send({ type: "order.placed", orderId: rows[0].id, at: new Date().toISOString() });
      return json(rows[0], 201);
    });
  }

  const assignMatch = pathname.match(/^\/api\/orders\/(\d+)\/assign$/);
  if (assignMatch && req.method === "POST") {
    const { courier_id } = (await req.json()) as any;
    return withDb(env, async (db) => {
      const order = (
        await db.query(
          "SELECT o.id, r.place_id AS restaurant, c.place_id AS customer FROM orders o JOIN restaurants r ON r.id = o.restaurant_id JOIN customers c ON c.id = o.customer_id WHERE o.id = $1",
          [assignMatch[1]],
        )
      ).rows[0];
      if (!order) return json({ error: "order not found" }, 404);
      await cityDO(env).assignManually({ orderId: order.id, restaurant: order.restaurant, customer: order.customer }, Number(courier_id));
      return json({ ok: true });
    });
  }

  const historyMatch = pathname.match(/^\/api\/couriers\/(\d+)\/history$/);
  if (historyMatch) {
    return withDb(env, async (db) => {
      const { rows } = await db.query(
        "SELECT lat, lng, recorded_at FROM courier_locations WHERE courier_id = $1 AND recorded_at > now() - interval '1 hour' ORDER BY recorded_at",
        [historyMatch[1]],
      );
      return json(rows);
    });
  }

  if (pathname === "/api/admin/reset" && req.method === "POST") {
    if (!(await isAuthorized(req, env.ADMIN_TOKEN))) return json({ error: "unauthorized" }, 401);
    await cityDO(env).reset();
    return json({ ok: true });
  }

  return json({ error: "not found" }, 404);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const body = req.method === "POST" ? await req.clone().text() : "";
    console.log(`${req.method} ${url.pathname}${url.search} ${body}`);
    // public demo: per-IP limits so one visitor can't burn the free-tier request budget
    const limiter = req.method === "GET" ? env.READ_LIMIT : env.WRITE_LIMIT;
    if (!(await limiter.limit({ key: req.headers.get("cf-connecting-ip") ?? "unknown" })).success)
      return new Response(JSON.stringify({ error: "Too many requests, try again in a minute" }), {
        status: 429,
        headers: { "content-type": "application/json", "retry-after": "60" },
      });
    try {
      return await handle(req, env, url);
    } catch (err: any) {
      console.log("request failed", err);
      return json({ error: err.message, stack: err.stack }, 500);
    }
  },

  async queue(batch: MessageBatch<OrderEvent>, env: Env) {
    for (const msg of batch.messages) {
      const event = msg.body;
      console.log(`[queue] ${event.type} order=${event.orderId} courier=${event.courierId ?? "-"}`);
      if (event.type !== "order.placed") continue;
      const order = await withDb(env, async (db) =>
        (
          await db.query(
            "SELECT o.id, r.place_id AS restaurant, c.place_id AS customer FROM orders o JOIN restaurants r ON r.id = o.restaurant_id JOIN customers c ON c.id = o.customer_id WHERE o.id = $1",
            [event.orderId],
          )
        ).rows[0],
      );
      await cityDO(env).dispatch({ orderId: order.id, restaurant: order.restaurant, customer: order.customer });
    }
  },
} satisfies ExportedHandler<Env, OrderEvent>;
