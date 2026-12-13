---
name: Incident
about: An environment people depend on is down, wrong or degraded.
labels: incident
---

## Impact

Who and what is affected, which environment, how badly. Still ongoing?

## Timeline (UTC)

- `YYYY-MM-DD HH:MM` detected by …
- `HH:MM` …

## Evidence

Log lines (`npx wrangler tail --env <env>`), record ids, requests. Never paste secrets or personal data.

## Mitigation

What was done to stop the impact, by whom, with whose OK.

## Root cause

## Follow-ups

- [ ] #<issue>: the fix (each follow-up is its own issue)

## Done when

- [ ] Impact over and confirmed
- [ ] Root cause known, or the reason it isn't
- [ ] Follow-ups opened
