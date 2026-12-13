import { describe, expect, it } from "vitest";
import { CITY, meters, pathLength, restaurantPlaces, route, slice } from "../src/city";
import { SPEED_MPS, TICK_SECONDS, assignPending, newState, tick } from "../src/sim";

const firstAddress = CITY.places.findIndex((p) => p.kind === "address");

describe("routes", () => {
  it("has a route from every restaurant to every address, both ways", () => {
    for (const r of restaurantPlaces) {
      const there = route(r, firstAddress);
      const back = route(firstAddress, r);
      expect(there.length).toBeGreaterThan(1);
      expect(back).toEqual([...there].reverse());
    }
  });

  it("slices a path by distance", () => {
    const path = route(restaurantPlaces[0], firstAddress);
    const len = pathLength(path);
    const part = slice(path, 0, len / 2);
    expect(part[0]).toEqual(path[0]);
    expect(pathLength(part)).toBeCloseTo(len / 2, 0);
    expect(meters(slice(path, 0, len + 100).at(-1)!, path.at(-1)!)).toBeLessThan(0.01);
  });
});

describe("simulation", () => {
  const couriers = [{ id: 1, name: "A" }, { id: 2, name: "B" }];

  it("assigns a pending order to the nearest free courier", () => {
    const state = newState(couriers, () => 0); // everyone starts at the first restaurant
    state.couriers[1].at = restaurantPlaces[1];
    state.pending.push({ orderId: 9, restaurant: restaurantPlaces[1], customer: firstAddress });
    expect(assignPending(state)).toEqual([{ type: "order.assigned", orderId: 9, courierId: 2 }]);
    expect(state.pending).toEqual([]);
  });

  it("delivers an order: assigned, picked up, delivered", () => {
    const state = newState(couriers, () => 0);
    state.pending.push({ orderId: 1, restaurant: restaurantPlaces[2], customer: firstAddress });
    const events: string[] = [];
    for (let i = 0; i < 200 && !events.includes("order.delivered"); i++) events.push(...tick(state).events.map((e) => e.type));
    expect(events).toEqual(["order.assigned", "order.picked_up", "order.delivered"]);
    expect(state.couriers.every((c) => !c.job)).toBe(true);
  });

  it.each([SPEED_MPS, 15])("moves each courier at most %d m/s * tick per tick", (speed) => {
    const state = newState(couriers);
    const moved = Array.from({ length: 20 }, () => tick(state, speed).moves.map((m) => pathLength(m.path))).flat();
    expect(Math.max(...moved)).toBeLessThanOrEqual(speed * TICK_SECONDS + 0.5);
    expect(Math.max(...moved)).toBeGreaterThan(speed * TICK_SECONDS - 0.5);
  });
});
