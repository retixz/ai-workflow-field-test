# 0004: Public endpoints are rate-limited with the Workers binding, per IP

Status: accepted · Date: 2026-12-13

## Context

Dev and prod are public `*.workers.dev` URLs with no login. One visitor, or a script, could use up the free tiers' daily requests, queue operations or Neon compute.

## Decision

Every request that reaches the Worker goes through the Workers rate-limiting binding, keyed by `cf-connecting-ip`: 60 reads and 10 writes per 60 s, 429 over the limit. Each environment has its own `namespace_id`s. A banner tells visitors the data is fake.

## Alternatives rejected

- WAF rate-limiting rules: they need a zone on a custom domain; `*.workers.dev` has none.
- A counter in the Durable Object or in Postgres: exact, but it adds a write to every request and a hot spot.
- A login: not wanted for a public demo.

## Consequences

- The limits are approximate: they're counted per location and eventually consistent (see `docs/platform/workers.md`).
- Visitors behind one NAT share a limit.
