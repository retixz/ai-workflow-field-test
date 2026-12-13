// usage, from the repository root with `npm run db` and `npm run dev` running: node support/issues/16-pii-logs/pii-probe.mjs <dev-log-file>  — places one order, then counts the customer's personal fields in the Worker's log. Prints counts only.
import fs from "fs";
import { createRequire } from "module";
const pg = createRequire(process.cwd() + "/package.json")("pg");
const log = process.argv[2];
const base = "http://localhost:8787";
for (let i = 0; i < 30; i++) { try { if ((await fetch(base + "/health")).ok) break; } catch {} await new Promise(r => setTimeout(r, 1000)); }
const db = new pg.Client("postgresql://postgres:postgres@127.0.0.1:5433/postgres?sslmode=disable");
await db.connect();
const c = (await db.query("SELECT id, name, phone, email, address FROM customers ORDER BY id LIMIT 1")).rows[0];
const r = (await db.query("SELECT id FROM restaurants ORDER BY id LIMIT 1")).rows[0];
await db.end();
const before = fs.readFileSync(log, "utf8").length;
const marker = "probe-note-" + Date.now();
const res = await fetch(base + "/api/orders", { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ customer_id: c.id, restaurant_id: r.id, items: [{ name: "x", qty: 1 }], total_cents: 100, notes: marker + " call " + c.phone }) });
await new Promise(r => setTimeout(r, 3000));
const out = fs.readFileSync(log, "utf8").slice(before);
const n = s => s ? out.split(String(s)).length - 1 : 0;
console.log(`order status=${res.status} new log lines=${out.split("\n").filter(Boolean).length}`);
console.log(`in log: name=${n(c.name)} address=${n(c.address)} phone=${n(c.phone)} email=${n(c.email)} notes=${n(marker)}`);
