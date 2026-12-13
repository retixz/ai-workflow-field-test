# 0005: The ruleset on main requires a PR and the Harness check, not a code-owner review

Status: accepted · Date: 2026-12-13

## Context

The guide's harness asks for a ruleset on `main` with a required code-owner review, so that no change to the harness merges on an agent's word. Dispatch has one developer. GitHub doesn't count an author's approval of their own PR, so with one person as the only code owner, a required code-owner review would block every merge, or need that person on the bypass list.

## Decision

The ruleset on `main` restricts deletions, blocks force pushes, requires a pull request, and requires the `Harness` status check. It doesn't require approvals or a code-owner review. The bypass list is empty. `.github/CODEOWNERS` still lists the harness files and their owner, so GitHub asks that person to review them. Merging stays the developer's step on GitHub: the agent is denied `gh pr merge`, and the agent's token has no Administration permission.

## Alternatives rejected

- Code-owner review with a second account as code owner: every harness PR needs a second login by the same person, which is ceremony rather than review.
- Code-owner review with the developer on the bypass list: the guide advises an empty bypass list, because GitHub's docs don't say whether an admin's limited token also bypasses.
- No ruleset: nothing outside the agent's own settings would stop a direct push to `main` or a force push.

## Consequences

- No second person reviews harness changes. The developer's own review on GitHub is the stop. An agent with the developer's admin login could still merge, so the fine-grained agent token, kept for the devcontainer, matters more.
- Revisit this when a second developer joins: then require code-owner review.
