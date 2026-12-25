# Dependabot Ready Label Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Label each open Dependabot PR `ready to merge` or `needs manual review` when it can be merged, and remove the label when it can't.

**Architecture:** One new workflow with one shell step. Each run works out the label of every open Dependabot PR from GitHub's API and changes only what differs.

**Tech Stack:** GitHub Actions, bash, `gh api` with `--jq`.

**Spec:** [`2026-12-25-dependabot-ready-label-design.md`](../specs/2026-12-25-dependabot-ready-label-design.md)

## Global Constraints

- Label names, exactly: `ready to merge`, `needs manual review`.
- Never check out or run anything from a PR. No new secret.
- Job permissions: `contents: read`, `checks: read`, `pull-requests: write`; `permissions: {}` at the top level.
- A failed lookup fails the run and never adds a label.
- Codecov wait: every 15 seconds, for up to 5 minutes.
- Issue numbers in repo Markdown are links. Never use `--no-verify`.

## Review Focus

- A check that was re-run has two results: only the latest counts.
- An approved commit that no longer exists after a force-push: it doesn't match, and the run goes on.
- A required check that failed, from Codecov or anyone: no label, and no waiting for it.
- The PR merged a moment ago is still listed: it is dropped by its own state.
- No open Dependabot PRs: the run says so and succeeds.

Each is a case in Task 1's test.

---

### Task 1: The labelling workflow

**Files:**

- Create: `.github/workflows/dependabot-label.yml`
- Modify: `.github/workflows/dependabot-review.yml` (comment above `signature()` only)
- Test: `test-label.sh` and a stub `gh`, in the session's scratch directory, not committed (the repo has no harness for workflow shell)

**Interfaces:**

- Produces: a job `label` whose single step's `run` script reads `GH_TOKEN`, `GH_REPO`, `WAIT_SECONDS` (15) and `WAIT_TRIES` (20) from `env`. The last two let the test avoid real waits.

- [ ] **Step 1: Write the failing test**

The test extracts the `run` script from the YAML, runs it once per case with the stub first in `PATH`, and compares the label writes the stub recorded. The stub serves JSON files per endpoint, pipes them through real `jq` for `--jq`, and fails on an endpoint it has no file for.

| Case | Starting labels | Expected writes |
| --- | --- | --- |
| up to date, all passed, approved on head | none | add `ready to merge` |
| same, already labelled | `ready to merge` | none |
| approved on an older commit, same changed lines | none | add `ready to merge` |
| approved on an older commit, different lines | none | none |
| approved commit no longer exists | none | none, exit 0 |
| no approval | none | none |
| approval by a user other than `claude[bot]` | none | none |
| changes `.github/workflows/ci.yml`, no approval | none | add `needs manual review` |
| behind by 1 | both | remove both |
| `build` failed | `ready to merge` | remove it |
| `build` failed, then passed on a re-run | none | add `ready to merge` |
| `build` in progress | `ready to merge` | remove it, no wait |
| `codecov/project` missing, appears on the 2nd look | none | add `ready to merge` |
| `codecov/project` never appears | none | none, exit 0 after `WAIT_TRIES` |
| `codecov/project` failed | none | none, no wait |
| a check named `build` from another app | none | none |
| listed PR has state `MERGED` | none | none |
| no PRs | none | none, exit 0 |
| two PRs, one waiting for Codecov | none | the other's label is added before the wait |
| checks lookup fails | none | none, exit non-zero |

- [ ] **Step 2: Run it to see it fail**

Run: `bash test-label.sh`. Expected: every case fails, since the workflow doesn't exist.

- [ ] **Step 3: Write the workflow**

Triggers: `push` to `main`; `workflow_run` for `CI`, types `requested` and `completed`; `workflow_dispatch`. Suppress `zizmor: ignore[dangerous-triggers]` with a comment saying the job only calls the API. The job:

- `if`: any event but `workflow_run`, or one whose `event` is `pull_request`, whose `head_repository.full_name` is this repository and whose `head_branch` starts with `dependabot/`;
- `concurrency` on the job: group `${{ github.workflow }}`, `cancel-in-progress: true`;
- `runs-on: ubuntu-24.04`, `timeout-minutes: 15`.

Decisions for the script:

- PRs: the `gh pr list` call of `dependabot-rebase.yml`, with fields `number,state,headRefOid,labels`, dropping any whose state isn't `OPEN`.
- Required checks: `repos/$GH_REPO/branches/main`, `.protection.required_status_checks.checks`; fail if there are none, so that a lost setting can't make every PR ready.
- A PR's checks: `repos/$GH_REPO/commits/$sha/check-runs?filter=latest&per_page=100`, paginated. Match on name and app ID (any app if the ID is null). `success`, `skipped` and `neutral` pass.
- Behind, and files changed: `repos/$GH_REPO/compare/main...$sha`.
- Approval: the reviewer's own query for approved commits and its `signature()`, copied. The comment above each copy names the other file.
- Outcome per PR: `ready`, `manual`, `none`, or `wait` (all that is missing is an unfinished required check whose app isn't GitHub Actions, 15368). `wait` counts as `none` for now. While any PR is `wait`, sleep and look at every PR again.
- Writes: `POST repos/$GH_REPO/issues/$pr/labels` and `DELETE .../labels/ready%20to%20merge`, only for differences. `gh pr edit` is avoided, since it asks for more than the job's token may read.
- Log one line per PR with its outcome and the reason.

- [ ] **Step 4: Run the test**

Run: `bash test-label.sh`. Expected: every case passes.

- [ ] **Step 5: Lint**

Run actionlint, zizmor and shellcheck as `lint-workflows` in `ci.yml` does, at the versions pinned there. Expected: no findings.

- [ ] **Step 6: Dry run on the real PRs**

Run the script with the real `gh`, wrapped so that `POST` and `DELETE` are printed instead of sent. Expected: each outcome matches what the PR's page shows.

- [ ] **Step 7: Commit** as `ci: label the Dependabot PRs that are ready to merge`.

### Task 2: Documentation and labels

**Files:**

- Modify: `CONTRIBUTING.md`, "Dependabot reviewer"

**Interfaces:**

- Consumes: the label names and behaviour of Task 1.

- [ ] **Step 1: Document it.** "Two workflows" becomes three. Say what each label means, that merging one PR clears the others, that no label for more than a few minutes after a merge means the candidate needs attention, and how to run the workflow by hand. Include the commands of Step 2.

- [ ] **Step 2: Create the labels**

```bash
gh label create 'ready to merge' --color 0E8A16 --description 'Dependabot PR that is up to date, green and approved'
gh label create 'needs manual review' --color FBCA04 --description "Dependabot PR that is up to date and green, but Claude can't review"
```

- [ ] **Step 3: Verify.** Run `npm run lint:md`, `npm run lint`, `npx tsc --noEmit` and `npm test`. Expected: all pass.

- [ ] **Step 4: Commit** as `docs(contributing): describe the Dependabot PR labels`, push, update the PR description and mark the PR ready.

### After the merge

- [ ] The push to `main` starts the workflow. Check that its labels match the open PRs, and that the next Dependabot CI run starts it twice (`requested`, `completed`).
