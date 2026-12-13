# 0001: Courier routes are precomputed offline from OpenStreetMap

Status: accepted · Date: 2026-12-13

## Context

The courier bots need street-following routes between restaurants and addresses. Everything must run on free tiers, with no credit card. A Worker has a small CPU budget per invocation, and each tick moves 10 couriers.

## Decision

`scripts/build-city.mjs` downloads the street graph of a fixed area of central Bucharest from Overpass once, picks 8 restaurants and 40 addresses with a fixed seed, and runs Dijkstra from each restaurant to every other place. The result ships in the bundle as `src/data/city.json`, and `route()` only looks routes up.

## Alternatives rejected

- A routing API at runtime (OSRM demo server, Mapbox, Google): rate limits or a billing account, a network call per assignment, and a dependency that can fail mid-demo.
- Computing shortest paths in the Worker: CPU time per request on a graph of about 2,500 points, for every order.
- Straight lines between places: couriers would ride through buildings on the map.

## Consequences

- Couriers can only go between the 48 known places; new places mean a rebuild.
- `city.json` (about 170 KB) is bundled with the Worker.
- A rebuild depends on the public Overpass server, which sometimes answers 502 (`OVERPASS_URL` selects a mirror).
