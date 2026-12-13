import city from "./data/city.json";

export type LngLat = [number, number];
export const CITY = city as unknown as {
  city: string;
  timezone: string;
  center: LngLat;
  places: { kind: "restaurant" | "address"; street: string; point: number }[];
  points: LngLat[];
  routes: Record<string, number[]>;
};

export const placePoint = (place: number): LngLat => CITY.points[CITY.places[place].point];
export const restaurantPlaces = CITY.places.flatMap((p, i) => (p.kind === "restaurant" ? [i] : []));

// routes are stored once per pair (from a restaurant); the other direction is the same path reversed
export function route(from: number, to: number): LngLat[] {
  const fwd = CITY.routes[`${from}>${to}`];
  const ids = fwd ?? CITY.routes[`${to}>${from}`]?.slice().reverse();
  if (!ids) throw new Error(`no route ${from}>${to}`);
  return ids.map((i) => CITY.points[i]);
}

export function meters([lng1, lat1]: LngLat, [lng2, lat2]: LngLat) {
  const R = 6371000, rad = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export const pathLength = (path: LngLat[]) =>
  path.reduce((sum, p, i) => (i ? sum + meters(path[i - 1], p) : 0), 0);

// The points a courier passes moving from distance `from` to distance `to` along `path` (both clamped).
export function slice(path: LngLat[], from: number, to: number): LngLat[] {
  const out: LngLat[] = [];
  let walked = 0;
  const at = (d: number) => {
    let acc = 0;
    for (let i = 1; i < path.length; i++) {
      const seg = meters(path[i - 1], path[i]);
      if (acc + seg >= d && seg > 0) {
        const t = (d - acc) / seg;
        return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * t, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * t] as LngLat;
      }
      acc += seg;
    }
    return path[path.length - 1];
  };
  out.push(at(from));
  for (let i = 1; i < path.length; i++) {
    walked += meters(path[i - 1], path[i]);
    if (walked > from && walked < to) out.push(path[i]);
  }
  out.push(at(to));
  return out;
}
