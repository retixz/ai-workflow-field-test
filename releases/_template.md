# Release <version>

Follows [<previous version>](<previous version>.md). Lists only what is new since then, but every step a new environment needs for it.

## Where it is

| Environment | Deployed | By |
|---|---|---|
| {{each environment}} | | |

Status: proposed. Needs <previous version> on the target first.

## Changes

| Change | Issue | Decision |
|---|---|---|
| **<what changed>**: what it does and why, which environments | #<n> | <ADR link, or empty> |

## Deployment

Each pipeline run needs the developer's OK.

### Before

- Checks that must pass on the target first.

### Steps

| # | Step | Inputs |
|---|---|---|
| 1 | <pipeline or command> | <inputs> |

### Manual steps

In order, with exact names and values (never secret values; say where the secret comes from). "None" if none.

## Smoke test

- What to open or call, and what it must show.

## Notes

- Known risks, what was not checked.
