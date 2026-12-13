# Support

How we diagnose and fix problems in operation. Like `docs/`, this holds current truth: edit it in place.

| Folder | Holds |
|---|---|
| [`runbooks/`](runbooks/) | One page per symptom: how to recognise it, the checks with exact commands, the fix, and when to escalate and to whom. Template: [`runbooks/_template.md`](runbooks/_template.md) |
| [`queries/`](queries/) | Read-only diagnostic queries, listed in its README. They select no personal data |
| [`issues/`](issues/) | `<n>-<short>/`: the scripts, patches and data files for one issue, named by its number. No secrets, no personal data |

## Incidents

1. Open an issue from `.github/ISSUE_TEMPLATE/incident.md`, with the label `incident`. It records the impact, timeline, evidence, mitigation, root cause and follow-ups.
2. Follow the symptom's runbook, if there is one. Agents read code and logs and propose; a person runs anything against an environment.
3. When the incident is over, each follow-up becomes its own issue, and the runbook is created or updated with what would have made the fix faster. The incident issue stays as the record; the runbook keeps the lesson.

## Runbooks

- [The couriers on the map don't move](runbooks/couriers-not-moving.md)
- [Orders stay `placed`](runbooks/orders-stay-placed.md)
