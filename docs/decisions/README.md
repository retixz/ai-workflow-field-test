# Decisions (ADRs)

Write one for each choice made between real alternatives, from [the template](template.md). When a decision is superseded, keep its ADR and change its status.

| ADR | Decision |
|:----------|:----------|
| [0001](0001-precompute-routes-offline.md) | Courier routes are precomputed offline from OpenStreetMap |
| [0002](0002-pglite-for-local-database.md) | The local database is PGlite behind a Postgres socket server |
| [0003](0003-courier-speed-per-environment.md) | Courier speed is set per environment |
| [0004](0004-rate-limit-with-workers-binding.md) | Public endpoints are rate-limited with the Workers binding, per IP |
| [0005](0005-ruleset-without-code-owner-review.md) | The ruleset on main requires a PR and the Harness check, not a code-owner review |
