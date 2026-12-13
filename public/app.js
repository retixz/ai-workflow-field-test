const $ = (id) => document.getElementById(id);
const money = (cents) => (cents / 100).toFixed(2) + " lei";
let data, couriers = new Map(); // id -> { marker, path, start, interval }

const map = new maplibregl.Map({ container: "map", style: "https://tiles.openfreemap.org/styles/liberty", center: [26.1, 44.44], zoom: 14.3 });

function courierMarker(c) {
  const el = document.createElement("div");
  el.className = "courier";
  el.title = c.name;
  return new maplibregl.Marker({ element: el }).setLngLat(c.position ?? c.path[0]).addTo(map);
}

// position at fraction t (0..1) along a polyline, by length
function along(path, t) {
  if (path.length === 1) return path[0];
  const seg = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]));
  let d = t * seg.reduce((a, b) => a + b, 0);
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) {
      const f = seg[i] ? Math.min(1, d / seg[i]) : 1;
      return [path[i][0] + (path[i + 1][0] - path[i][0]) * f, path[i][1] + (path[i + 1][1] - path[i][1]) * f];
    }
    d -= seg[i];
  }
}

function animate() {
  const now = performance.now();
  for (const c of couriers.values()) if (c.path) c.marker.setLngLat(along(c.path, Math.min(1, (now - c.start) / c.interval)));
  requestAnimationFrame(animate);
}

function connect() {
  const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
  ws.onopen = () => { $("conn").textContent = "live"; $("conn").className = "pill ok"; };
  ws.onclose = () => { $("conn").textContent = "reconnecting…"; $("conn").className = "pill"; setTimeout(connect, 2000); };
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.type === "hello") for (const c of msg.couriers) upsert(c, [c.position], 1);
    if (msg.type === "tick") for (const c of msg.couriers) upsert(c, c.path, msg.interval);
    if (msg.type === "orders") loadOrders();
  };
}

function upsert(c, path, interval) {
  let entry = couriers.get(c.id);
  if (!entry) couriers.set(c.id, (entry = { marker: courierMarker({ ...c, path }) }));
  entry.marker.getElement().classList.toggle("busy", c.busy);
  Object.assign(entry, { path, interval, start: performance.now() });
}

async function loadOrders() {
  const orders = await (await fetch("/api/orders?limit=30")).json();
  const options = (selected) =>
    `<option value="">—</option>` + data.couriers.map((k) => `<option value="${k.id}" ${k.id === selected ? "selected" : ""}>${k.name}</option>`).join("");
  $("orders").innerHTML = orders.map((o) => `
    <tr>
      <td>${o.id}</td>
      <td class="status-${o.status}">${o.status}</td>
      <td>${o.restaurant_name}</td>
      <td>${o.customer_name}</td>
      <td>${o.status === "delivered" || o.status === "cancelled" ? (o.courier_name ?? "") : `<select data-order="${o.id}">${options(o.courier_id)}</select>`}</td>
    </tr>`).join("");
}

$("orders").addEventListener("change", async (e) => {
  if (!e.target.dataset.order || !e.target.value) return;
  await fetch(`/api/orders/${e.target.dataset.order}/assign`, { method: "POST", body: JSON.stringify({ courier_id: e.target.value }) });
  loadOrders();
});

function renderMenu() {
  const r = data.restaurants.find((r) => r.id == $("restaurant").value);
  $("menu").innerHTML = r.menu.map((m, i) => `<label><input type="checkbox" value="${i}" ${i === 0 ? "checked" : ""}/> ${m.item} — ${money(m.price_cents)}</label>`).join("");
}

$("restaurant").addEventListener("change", renderMenu);

$("order-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const r = data.restaurants.find((r) => r.id == $("restaurant").value);
  const items = [...$("menu").querySelectorAll("input:checked")].map((i) => ({ ...r.menu[i.value], qty: 1 }));
  const res = await fetch("/api/orders", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      customer_id: Number($("customer").value),
      restaurant_id: r.id,
      items,
      total_cents: items.reduce((s, i) => s + i.price_cents * i.qty, 0),
      notes: e.target.notes.value || undefined,
    }),
  });
  const order = await res.json();
  $("order-msg").textContent = res.ok ? `Order #${order.id} placed (${money(order.total_cents)})` : order.error;
  loadOrders();
});

(async () => {
  data = await (await fetch("/api/bootstrap")).json();
  $("city").textContent = data.city;
  $("customer").innerHTML = data.customers.map((c) => `<option value="${c.id}">${c.name} — ${c.address}</option>`).join("");
  $("restaurant").innerHTML = data.restaurants.map((r) => `<option value="${r.id}">${r.name} (${r.cuisine})</option>`).join("");
  renderMenu();
  for (const r of data.restaurants) {
    const el = document.createElement("div");
    el.className = "restaurant";
    new maplibregl.Marker({ element: el }).setLngLat([r.lng, r.lat]).setPopup(new maplibregl.Popup().setText(`${r.name} — ${r.address}`)).addTo(map);
  }
  for (const c of data.live) upsert(c, [c.position], 1);
  loadOrders();
  connect();
  animate();
})();
