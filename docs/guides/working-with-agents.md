# Working in this repository with a coding agent

For people: what to set up once, how a piece of work runs from issue to deploy, and what stops the agent where. Two worked examples are at the end. The agent's own rules are in [`AGENTS.md`](../../AGENTS.md); the reasons behind them are in [the AI workflow guide](https://github.com/retixz/ai-workflow-boilerplate/tree/main/guide).

## Set up once

1. **Docker Desktop and VS Code's Dev Containers extension.** On Windows, Docker runs on WSL2, which needs the Virtual Machine Platform feature and a reboot. It works when `docker run --rm hello-world` prints "Hello from Docker!".
2. **VS Code settings**, so your own git login doesn't reach the container:
   - `dev.containers.copyGitConfig: false`
   - `dev.containers.gitCredentialHelperConfigLocation: "none"`
3. **The agent's GitHub token.** On GitHub, go to Settings → Developer settings → Fine-grained tokens. Scope it to this repository only, with read/write on contents, issues and pull requests, and read on actions. It's used only inside the container.
4. **Open the container:** run **Dev Containers: Reopen in Container**. Its firewall starts first. On each attach, `check-credentials.js` must print "Container check OK".
5. **Inside the container, log in:**
   - `gh auth login`: paste the token.
   - `gh auth setup-git`
   - `claude`: sign in with your Claude subscription. Never set `ANTHROPIC_API_KEY`.

   Both logins survive rebuilds.
6. **Local data:** create `.env` and `.dev.vars` as in [`README.md`](../../README.md#running-locally). They hold local values only; the agent can't read them.

Your own machine keeps your own logins (`gh`, Wrangler, the browser). Use them for what only you do: deploy, merge, change GitHub settings.

## Where the agent runs

**Run the agent inside the container**, in VS Code's terminal, with `claude`. There it reaches:
- this repository;
- GitHub, through the limited token;
- Claude;
- the npm registry.

Nothing else: no Neon, no Cloudflare, no other host. It can't deploy, touch a database or send out what it reads, even by mistake.

A session started on your own machine has your admin login, your Wrangler login and your browser. The ruleset on `main` still applies to it, but nothing else does. Use one only for work the container can't do, and watch it.

## A piece of work, start to end

1. **Issue.** Ask the agent: *"Open an issue: <what and why>"*. It checks that none exists, writes the body from the template and assigns it to you. Or pick an open one and assign yourself.
2. **Plan.** *"Work on #<n>: read the docs of the area, write findings and a plan into the issue."* The agent reads [`docs/`](../README.md) and the code, then edits the issue. **Review the plan before any code.** That's where your time does the most good.
3. **Branch and change.** *"Go ahead."* The agent works on `feature/<n>-<short>`, then:
   - runs `npm test`, the typecheck and the app (`npm run db`, `npm run seed`, `npm run dev`);
   - looks at the result;
   - fixes what it finds.

   When it stops, the `verify.js` hook runs the tests and typecheck again, and it can't finish while they fail.
4. **Keep it current in the same change:**
   - the area's file in `docs/system/`;
   - an ADR in `docs/decisions/` for a real choice;
   - `releases/<version>.md` for anything an environment needs;
   - a runbook in `support/` for a new way to diagnose.
5. **PR.** The agent opens it with `Fixes #<n>` and the template filled in, including what it couldn't check. The `harness` check must pass.
6. **Review and merge: yours.** The agent can't merge.
7. **Deploy: yours.** Run `npm run deploy:dev`, from an up-to-date `main` with a clean tree. Then do the steps on the release page, check dev, and then prod.
8. **Leaving mid-task?** Run `/checkpoint`. The issue gets a `Handoff` comment, and the next session starts with *"Continue #<n> from its last Handoff comment."*

## What stops what

| The agent tries to… | What happens | Who does it instead |
|---|---|---|
| read `.env` / `.dev.vars`, or grep recursively through ignored files | refused (`no-env.js`, deny rules) | nobody; ask it for a key name, never a value |
| change git hooks, git config or remotes, or delete a remote branch | refused (`protect-git.js`) | you; GitHub deletes merged branches |
| push to `main`, force-push, merge without the `harness` check | refused by the ruleset on `main` | a PR, merged by you |
| merge a PR, edit secrets or variables, log in or out of `gh` | refused (deny rules) | you, on GitHub |
| deploy, run `wrangler secret` / `queues` / `rollback`, set `DATABASE_URL=` | asks you first; from the container it can't reach Cloudflare or Neon anyway | you, one OK per action |
| change `.claude/` or `.gitignore` | asks you first; `CODEOWNERS` marks them as harness files | you review the PR |
| reach a host not on `.devcontainer/allowed-domains.txt` | refused by the container's firewall | add the host in a PR, then rebuild |
| finish with failing tests | `verify.js` sends it back to fix them | |

## Example 1: deploying through GitHub Actions

Backlog #10 says deploys run from a developer's checkout, so what reaches an environment depends on that checkout. During the adoption that shipped stale code twice. The aim: deploy to dev on every merge to `main`, and to prod on a button with your approval.

**You:** *"Pick the GitHub Actions deploy line from the backlog and open an issue for it."* The agent creates the issue, assigns it to you and removes the line from #10.

**You:** *"Plan it in the issue."* A plan you'd expect:
- `.github/workflows/deploy.yml`:
  - a `dev` job on `push` to `main`;
  - a `prod` job on `workflow_dispatch`;
  - each in a GitHub environment of the same name, running `npm ci`, `npm test`, the typecheck, then `npm run deploy:dev` or `deploy:prod`.
- A Cloudflare API token limited to editing this account's Workers, stored as an **environment secret** in each environment, with the account id.
- The Worker secrets (`DATABASE_URL`, `ADMIN_TOKEN`) stay Worker secrets: the workflow never sees them.
- The `prod` environment has you as a required reviewer, so a prod deploy waits for your click.
- An ADR "Deploys through CI", the README's "Deploying" section, and a release page with the one-time setup.

**Where the agent stops, and why that's right:**
- **Workflow files:** the agent writes `deploy.yml`, but its token isn't meant to change workflows. Workflows can read the repository's secrets, so you add the file. In this repository's setup, a push of a workflow file without `workflow` permission was refused once; whether the fine-grained token refuses it the same way hasn't been tested. Either way, CODEOWNERS marks `.github/workflows/` as yours to review.
- **Secrets:** it can't create the Cloudflare token or the environment secrets. `gh secret` is denied, and the token gets 403 on secrets.
- **Testing a deploy:** it can't, because the container can't reach Cloudflare. The first run is yours to watch.

**You:**
1. Create the Cloudflare token.
2. On GitHub, go to Settings → Environments and create `dev` and `prod`, with the secrets, and yourself as reviewer on `prod`.
3. Commit the workflow on the PR's branch through GitHub's website.
4. Merge, and watch the first run.

**Then the agent:**
- *"Check the deploy."* It reads `gh run list` / `gh run view`, and checks `/health` on dev from your machine's session or by asking you.
- It closes the loop in the issue and runs `/checkpoint`.
- The `ask` rule on `npm run deploy:*` stays, for the rare local deploy.

## Example 2: an invented feature, cancelling an order

**You:** *"Open an issue: a dispatcher can cancel an order until the courier picks it up."*

**You:** *"Plan #<n>."* The agent:
1. Reads [`docs/system/orders.md`](../system/orders.md) and [`dispatch.md`](../system/dispatch.md), then `src/index.ts`, `src/dispatch.ts`, `src/sim.ts` and the schema in `db/schema.sql`.
2. Writes into the issue:
   - **Endpoint:** `POST /api/orders/:id/cancel`. It's allowed while the order is `placed` or `assigned`, and returns `409` after pickup. It counts against the write rate limit like the other writes.
   - **City object:** drops the order from `pending`, or frees its courier, and broadcasts the change on `/ws`.
   - **Database:** a `cancelled` status and a `cancelled_at` time, so a change to `db/schema.sql` for local, and an `ALTER TABLE` step on the release page for dev and prod.
   - **Map page:** a Cancel button next to orders that can still be cancelled.
   - **Log line:** ids and status only, never the order's notes or the customer.
   - **Tests:** in `test/sim.test.ts`, for freeing a courier and for the refusal after pickup.

**You:** review the plan. Is cancelling an assigned order right for the business? Should the customer be told? Then say *"Go ahead."*

**The agent, inside the container:**
1. Implements the plan.
2. Runs the tests and the typecheck, then the app locally: `npm run db`, `npm run seed`, `npm run dev`.
3. Places an order, cancels it with `curl`, and checks that a courier came free and that a picked-up order returns 409.
4. Updates `docs/system/orders.md`, the API table in the README, and `releases/v0.2.md` with the schema step.
5. Opens the PR and says what it couldn't check, for example the button in a real browser.

**You:**
1. Review and merge.
2. Run the schema step on dev's database (agents never write to Neon), and deploy dev, or let Example 1's workflow do it.
3. Try it on the map, then prod the same way.

## Incidents

Ask the agent to open an issue from the `incident` template. Mitigate first: the agent gathers evidence read-only and proposes, and you act. Follow the symptom's runbook in [`support/runbooks/`](../../support/runbooks/), and update or add a runbook when it's over.
