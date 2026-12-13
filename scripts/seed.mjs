// Resets the database and fills it with fake but realistic data.
// Usage: npm run seed   (reads DATABASE_URL from .env)
import { readFileSync } from "node:fs";
import pg from "pg";
import { fakerRO as faker } from "@faker-js/faker";

const city = JSON.parse(readFileSync(new URL("../src/data/city.json", import.meta.url)));
const point = (place) => city.points[city.places[place].point]; // [lng, lat]
faker.seed(2026);

const RESTAURANTS = [
  ["Casa Ciorbei", "Romanian", [["Ciorbă de burtă", 2400], ["Sarmale cu mămăligă", 3800], ["Papanași", 2200]]],
  ["Pizzeria Nonna Ada", "Italian", [["Margherita", 3200], ["Diavola", 3900], ["Tiramisu", 2100]]],
  ["Shaorma Bulevard", "Middle Eastern", [["Shaorma mare", 2800], ["Falafel box", 2500], ["Ayran", 800]]],
  ["Sushi Kumo", "Japanese", [["Salmon maki (8)", 3600], ["Chicken teriyaki bowl", 4200], ["Miso soup", 1400]]],
  ["Burger Lab 41", "American", [["Classic smash", 3700], ["Truffle fries", 1900], ["Milkshake", 1800]]],
  ["Pho Saigon Mic", "Vietnamese", [["Pho bo", 3900], ["Bun cha", 3700], ["Spring rolls", 2000]]],
  ["Covrigăria Dulce", "Bakery", [["Covrigi cu sare (5)", 900], ["Merdenea", 1100], ["Cafea", 1200]]],
  ["Taverna Olimp", "Greek", [["Gyros pita", 2900], ["Moussaka", 4100], ["Salată grecească", 2700]]],
];

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
await db.query(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));

const restaurantPlaces = city.places.flatMap((p, i) => (p.kind === "restaurant" ? [i] : []));
const addressPlaces = city.places.flatMap((p, i) => (p.kind === "address" ? [i] : []));

const restaurants = [];
for (const [i, [name, cuisine, menu]] of RESTAURANTS.entries()) {
  const place = restaurantPlaces[i];
  const [lng, lat] = point(place);
  const { rows } = await db.query(
    "INSERT INTO restaurants (name, cuisine, place_id, address, lat, lng, menu) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, place_id",
    [name, cuisine, place, `${city.places[place].street} ${faker.number.int({ min: 1, max: 120 })}, București`, lat, lng,
      JSON.stringify(menu.map(([item, price_cents]) => ({ item, price_cents })))],
  );
  restaurants.push({ ...rows[0], menu });
}

const customers = [];
for (let i = 0; i < 60; i++) {
  const place = addressPlaces[i % addressPlaces.length];
  const [lng, lat] = point(place);
  const firstName = faker.person.firstName(), lastName = faker.person.lastName();
  const flat = faker.datatype.boolean() ? `, bl. ${faker.number.int({ min: 1, max: 40 })}, ap. ${faker.number.int({ min: 1, max: 90 })}` : "";
  const { rows } = await db.query(
    "INSERT INTO customers (name, phone, email, address, place_id, lat, lng, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id",
    [`${firstName} ${lastName}`, faker.helpers.replaceSymbols("07## ### ###"), faker.internet.email({ firstName, lastName }).toLowerCase(),
      `${city.places[place].street} ${faker.number.int({ min: 1, max: 150 })}${flat}, București`, place, lat, lng, faker.date.past({ years: 2 })],
  );
  customers.push(rows[0].id);
}

const couriers = [];
for (let i = 0; i < 10; i++) {
  const { rows } = await db.query("INSERT INTO couriers (name, phone, vehicle) VALUES ($1,$2,$3) RETURNING id", [
    faker.person.fullName(), faker.helpers.replaceSymbols("07## ### ###"), faker.helpers.arrayElement(["e-bike", "e-bike", "scooter", "bicycle"]),
  ]);
  couriers.push(rows[0].id);
}

// two weeks of finished orders
for (let i = 0; i < 300; i++) {
  const r = faker.helpers.arrayElement(restaurants);
  const items = faker.helpers.arrayElements(r.menu, { min: 1, max: 3 }).map(([item, price_cents]) => ({ item, price_cents, qty: faker.number.int({ min: 1, max: 2 }) }));
  const created = faker.date.recent({ days: 14 });
  const min = (m) => new Date(created.getTime() + m * 60000);
  const cancelled = faker.number.int(100) < 4;
  await db.query(
    `INSERT INTO orders (customer_id, restaurant_id, courier_id, status, items, total_cents, created_at, assigned_at, picked_up_at, delivered_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [faker.helpers.arrayElement(customers), r.id, cancelled ? null : faker.helpers.arrayElement(couriers), cancelled ? "cancelled" : "delivered",
      JSON.stringify(items), items.reduce((s, x) => s + x.price_cents * x.qty, 0), created,
      cancelled ? null : min(faker.number.int({ min: 1, max: 4 })), cancelled ? null : min(faker.number.int({ min: 8, max: 15 })),
      cancelled ? null : min(faker.number.int({ min: 20, max: 38 }))],
  );
}

// last 2 hours of GPS pings, one every 30 s, along real routes
for (const id of couriers) {
  const path = Object.values(city.routes)[faker.number.int(Object.keys(city.routes).length - 1)].map((p) => city.points[p]);
  const rows = [];
  for (let t = 0; t < 240; t++) {
    const [lng, lat] = path[Math.min(path.length - 1, Math.floor((t / 240) * path.length))];
    rows.push([id, lat, lng, new Date(Date.now() - (240 - t) * 30000)]);
  }
  await db.query(
    `INSERT INTO courier_locations (courier_id, lat, lng, recorded_at) SELECT * FROM unnest($1::int[], $2::float8[], $3::float8[], $4::timestamptz[])`,
    [rows.map((r) => r[0]), rows.map((r) => r[1]), rows.map((r) => r[2]), rows.map((r) => r[3])],
  );
}

console.log(`seeded ${restaurants.length} restaurants, ${customers.length} customers, ${couriers.length} couriers, 300 orders`);
console.log("sample customer:", (await db.query("SELECT * FROM customers LIMIT 1")).rows[0]);
await db.end();

// the running worker keeps courier state in its Durable Object; tell it to start over
await fetch("http://localhost:8787/api/admin/reset", { method: "POST", headers: { authorization: `Bearer ${process.env.ADMIN_TOKEN}` } }).catch(() => {});
