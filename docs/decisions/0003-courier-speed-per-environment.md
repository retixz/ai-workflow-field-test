# 0003: Courier speed is set per environment

Status: accepted · Date: 2026-12-13

## Context

At a realistic e-bike speed (5 m/s), a demo delivery takes 15 to 20 minutes, too long for development and demos. Production should look real.

## Decision

The speed comes from `COURIER_SPEED_MPS` in `wrangler.toml`: 15 m/s locally and on dev, 5 m/s on prod. `SPEED_MPS` = 5 in `src/sim.ts` is the default when the variable is missing. The tick interval stays 30 s everywhere.

## Alternatives rejected

- One fast speed everywhere: production would look fake.
- A shorter tick on dev: more Durable Object alarms and database writes, and a timing difference between environments that tests wouldn't cover.
- A speed parameter in the API: a public knob on a public demo.

## Consequences

- Timing seen on dev is 3 times faster than on prod; anything time-based (delivery estimates) must take the speed into account.
- The variable must exist in every `[env.<name>]` block.
