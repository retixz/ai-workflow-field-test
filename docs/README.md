# Dispatch knowledge base

Living knowledge: only what is true now. Update the file of the area you touched, in the same change. Work in progress, plans and history belong in the issues.

## Where each kind of knowledge lives

| Kind | Where | Lives |
|---|---|---|
| Rules for agents | `AGENTS.md` | Current; changed by PR |
| How people work with agents here | `docs/guides/` | Current |
| Setup, API, deploying | `README.md` | Current |
| How the system behaves | `docs/system/` | Current truth, edited in place |
| How frameworks, platforms and vendors behave | `docs/platform/` | Current truth, with the version it was verified on |
| Decisions and why | `docs/decisions/` | Permanent; superseded, never deleted |
| What an environment needs for a release | `releases/` | Until the release reaches every environment |
| Runbooks and diagnostic queries | `support/` | Current truth, edited in place |
| A piece of work and its history | GitHub issues | Until closed, then the record |
| Side findings | the `backlog` issue | Until picked |
| Incidents | `incident` issues | The record |
| Secrets | never in the repository: Worker secrets, and `.env` / `.dev.vars` locally (gitignored) | |

## System (`docs/system/`)

- [`dispatch.md`](system/dispatch.md): the city's Durable Object, the 30-second tick that moves the courier bots, and the live map.
- [`orders.md`](system/orders.md): the HTTP API, the order queue and automatic assignment, rate limits.
- [`city-data.md`](system/city-data.md): the street graph, places and precomputed routes in `src/data/city.json`.

## Platform (`docs/platform/`)

- [`versions.md`](platform/versions.md): versions in use, how to read them, docs links, upgrade checklist.
- [`workers.md`](platform/workers.md): how Workers, Durable Objects, Queues, the rate-limiting binding and Postgres over TCP behave here.

## Guides (`docs/guides/`)

- [`working-with-agents.md`](guides/working-with-agents.md): for people. Set up once, a piece of work from issue to deploy, what stops the agent where, and two worked examples.

## Decisions (`docs/decisions/`)

The index with one line per ADR: [`decisions/README.md`](decisions/README.md).

The reasons behind every rule: [the AI workflow guide](https://github.com/retixz/ai-workflow-boilerplate/tree/main/guide).
