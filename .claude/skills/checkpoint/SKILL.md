---
name: checkpoint
description: Save the state of the current work into its issue, docs/, the ADRs, releases/ and support/ so anyone can pick it up, or close it when it is done. Use when the user says they finished a task, reached a conclusion, want a handoff, want to leave, compact or switch sessions, or runs /checkpoint.
argument-hint: "[issue number] [done]"
---

# Checkpoint: sync the shared knowledge with this session

Goal: after this runs, a teammate or a new agent with **no access to this conversation** can continue or audit the work from the issue and the repository alone. Nothing important may stay only in the chat or in an agent's memory.

Rules: `AGENTS.md`. Optional input: an issue number, and `done`.

## 1. Gather

- Read `AGENTS.md`, the issue with its comments (`gh issue view <n> --comments`), the `backlog` issue, `docs/README.md`, and the release being prepared (`releases/`).
- `git status`, `git diff`, `git diff --cached`, and `git log --oneline` since the work started.
- Go through the conversation: symptoms, evidence (log lines, record ids, queries), root causes, what was tried and failed, decisions and why, what the developer confirmed or asked for, configuration changed by hand, open questions.

## 2. Identify the issue

- Number given → that issue. Else: the branch name (`feature/<n>-...`), the conversation, or `gh issue list --assignee @me`.
- No issue yet → create it from the template, assigned to the developer (`AGENTS.md`, "New work").
- Several issues touched → checkpoint each. Not sure which → ask (one question) before writing.
- The issue is not assigned to the developer → ask before changing it.
- **Done** only if the input says `done`, the developer said so, or every "Done when" item is met and verified. When it looks done but nobody said so, ask.

## 3. Update the issue

- **Body** (current truth, edited in place, keeping what others wrote): fill the template sections with facts, not narrative. Tick finished plan steps; the Changes table says per item whether it is committed and whether it is deployed; manual configuration with exact names and values (never secret values); Test with what ran, record ids, results. `gh issue view <n> --json body -q .body > <file>`, edit, `gh issue edit <n> --body-file <file>`.
- **Labels**: `blocked` on or off.
- **Not done** → add a comment `## Handoff (<YYYY-MM-DD>)`:
  - **State**: what works, what is deployed vs only local or uncommitted (file list).
  - **Next steps**: numbered, concrete, smallest first, with exact commands.
  - **Open questions / waiting on**: who has to answer.
  - **Gotchas**: dead ends already tried and why they failed; things that look wrong but are intended.
  - **Resume with**: one line to paste into a new session, e.g. `Continue #42 from its last Handoff comment.`
- **Done** → tick "Done when"; the PR closes it with `Fixes #<n>`; without a PR, close it only when the developer says so.

## 4. Docs (current truth only)

For every flow or behaviour discovered, changed or removed:
- the system's behaviour → `docs/system/<area>.md`; a framework's, platform's or vendor's behaviour → `docs/platform/<topic>.md`, with the version it was verified on;
- edit the existing section in place (replace stale statements, delete removed behaviour); a new file only for a new area, plus a line in `docs/README.md`;
- no status, plans, test logs, dates of work or open items in `docs/`; mark facts not verified as such.

Nothing changed in the flows → "no flow change" in the issue's "Done when".

## 5. Decisions

A choice between real alternatives was made, or a proposed one settled → a new ADR in `docs/decisions/` from its template (context, decision, alternatives rejected, consequences), plus a row in its `README.md`, or update the existing one's status. Link it from the issue.

## 6. Releases and support

- Anything that has to reach another environment → `releases/<version>.md`: the change, manual steps in order (exact names and values, never secret values), blockers, smoke test.
- A new way to diagnose or fix something in operation → a runbook in `support/runbooks/` or a query in `support/queries/` (with a line in its index). Incident lessons go into the runbook of that symptom.

## 7. Backlog

- Side findings not acted on → one checklist line each in the `backlog` issue (file:line, evidence).
- Backlog lines fixed or turned into an issue → remove them.

## 8. Finish

- Never write credentials, tokens, connection strings, secret values or personal data anywhere. Dates absolute (`YYYY-MM-DD`).
- Re-check cheap facts instead of trusting memory (file:line, a query from `support/queries/` against the local PGlite).
- Commit and push only to the issue's branch. Never merge, push to `main` or deploy: the developer reviews and merges the PR.
- Reply with: the issue link and its state, one line per file changed and why, and the "Resume with" line when not done.
