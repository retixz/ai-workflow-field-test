import { LngLat, meters, pathLength, placePoint, restaurantPlaces, route, slice } from "./city";

export const TICK_SECONDS = 30;
export const SPEED_MPS = 5; // e-bike in city traffic; dev overrides with COURIER_SPEED_MPS for faster demos

export type Job = { orderId: number; restaurant: number; customer: number; stage: "pickup" | "dropoff" };
export type Leg = { to: number; path: LngLat[]; length: number; progress: number };
export type Courier = { id: number; name: string; at: number; leg: Leg | null; job: Job | null };
export type PendingOrder = { orderId: number; restaurant: number; customer: number };
export type State = { couriers: Courier[]; pending: PendingOrder[] };
export type SimEvent = { type: "order.assigned" | "order.picked_up" | "order.delivered"; orderId: number; courierId: number };

export function position(c: Courier): LngLat {
  return c.leg ? slice(c.leg.path, c.leg.progress, c.leg.progress).at(-1)! : placePoint(c.at);
}

export function newState(couriers: { id: number; name: string }[], rand = Math.random): State {
  return {
    couriers: couriers.map((c) => ({ ...c, at: restaurantPlaces[Math.floor(rand() * restaurantPlaces.length)], leg: null, job: null })),
    pending: [],
  };
}

export function assign(state: State, order: PendingOrder, courierId: number): SimEvent[] {
  const c = state.couriers.find((c) => c.id === courierId);
  if (!c) throw new Error(`unknown courier ${courierId}`);
  state.pending = state.pending.filter((p) => p.orderId !== order.orderId);
  c.job = { ...order, stage: "pickup" };
  return [{ type: "order.assigned", orderId: order.orderId, courierId }];
}

// nearest free courier (straight line) gets the oldest pending order
export function assignPending(state: State): SimEvent[] {
  const events: SimEvent[] = [];
  for (const order of [...state.pending]) {
    const free = state.couriers.filter((c) => !c.job);
    if (!free.length) break;
    const target = placePoint(order.restaurant);
    free.sort((a, b) => meters(position(a), target) - meters(position(b), target));
    events.push(...assign(state, order, free[0].id));
  }
  return events;
}

function arrive(c: Courier): SimEvent[] {
  if (c.job?.stage === "pickup" && c.at === c.job.restaurant) {
    c.job.stage = "dropoff";
    return [{ type: "order.picked_up", orderId: c.job.orderId, courierId: c.id }];
  }
  if (c.job?.stage === "dropoff" && c.at === c.job.customer) {
    const orderId = c.job.orderId;
    c.job = null;
    return [{ type: "order.delivered", orderId, courierId: c.id }];
  }
  return [];
}

function plan(c: Courier, rand: () => number) {
  let to: number;
  if (c.job) to = c.job.stage === "pickup" ? c.job.restaurant : c.job.customer;
  else {
    // idle: cruise to another restaurant and wait for work there
    const others = restaurantPlaces.filter((r) => r !== c.at);
    to = others[Math.floor(rand() * others.length)];
  }
  const path = route(c.at, to);
  c.leg = { to, path, length: pathLength(path), progress: 0 };
}

// Advance every courier by one tick. Returns the path each one drives (for the map) and order events.
export function tick(state: State, speed = SPEED_MPS, rand = Math.random) {
  const events: SimEvent[] = [...assignPending(state)];
  const moves: { id: number; name: string; busy: boolean; path: LngLat[] }[] = [];
  for (const c of state.couriers) {
    if (!c.leg) {
      events.push(...arrive(c));
      plan(c, rand);
    }
    const leg = c.leg!;
    const next = Math.min(leg.length, leg.progress + speed * TICK_SECONDS);
    moves.push({ id: c.id, name: c.name, busy: !!c.job, path: slice(leg.path, leg.progress, next) });
    leg.progress = next;
    if (next >= leg.length) {
      c.at = leg.to;
      c.leg = null;
      events.push(...arrive(c));
    }
  }
  return { moves, events };
}
