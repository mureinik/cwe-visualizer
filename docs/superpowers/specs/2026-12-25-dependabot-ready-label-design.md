# Dependabot ready label — Design

Issue: [#457](https://github.com/mureinik/cwe-visualizer/issues/457). Builds
on the [merge candidate](2026-11-25-dependabot-merge-candidate-design.md) and
the [Dependabot PR reviewer](2026-10-10-dependabot-review-design.md).

## Intent

The owner wants to see in the list of open PRs which Dependabot PR can be
merged, without opening each one. The list's green tick doesn't say: a PR
whose checks all passed may still be behind `main`, and then it can't merge.

## Goals

- `ready to merge` marks an open Dependabot PR against `main` that:
  1. is not behind `main`, which also means it can't conflict with it;
  2. passed every required check on its head commit;
  3. has an approval from Claude for the changes it makes now.
- `needs manual review` marks one that meets 1 and 2 but changes
  `.github/workflows/`, which Claude can't review. The owner reads it, then
  merges it.
- A PR has at most one of the two, and loses it once it no longer applies.
- Several PRs may be labelled at once. Merging one clears the others.

## Non-goals

- Merging, approving or rebasing anything.
- Marking a PR that is stuck. If the merge candidate fails CI or isn't
  approved, there may be no label at all, which means it needs attention.
- PRs that aren't Dependabot's, and cleaning up the labels of merged or
  closed PRs.

## Constraints

- The workflow only runs `main`'s own code and calls GitHub's API. It never
  checks out or runs anything from a PR, since it runs with a token that can
  write to PRs.
- No new secret: the job's own token sets the labels.
- No label on missing data: a failed lookup fails the run and never adds one.

## Approaches

- **A. Steps in the existing workflows.** `ci.yml` would clear the labels when
  it starts and set one after the review, and `dependabot-rebase.yml` would
  clear them after a merge. No new workflow, but the rules would be spread
  over two files, and a cancelled run could leave a wrong label behind.
- **B. One workflow that works out every label from scratch (picked by the
  owner).** The rules are in one place, and each run corrects whatever an
  earlier one left. It costs more short runs and a `workflow_run` trigger.
- A saved search can't filter on being behind `main`, and a scheduled job
  would leave the labels wrong between runs.

## Design

`.github/workflows/dependabot-label.yml` runs on:

- a push to `main`, which leaves PRs behind;
- `workflow_run` of `CI`, `requested` and `completed`, only for pull request
  runs on `dependabot/` branches: new commits make a label outdated, and a
  finished run may earn one;
- `workflow_dispatch`.

Each run lists the open Dependabot PRs, works out which label each should
have, and adds or removes only what differs. The merged PR may still be in the
list, which comes from GitHub's search index, so PRs whose own state isn't
open are dropped, as in `dependabot-rebase.yml`.

- **Required checks** come from the branch's `protection` summary, names and
  app IDs, so a change to branch protection needs no change here. A check
  that hasn't reported counts as not passed.
- **The approval** counts if the commit it is on makes the same changes as the
  PR's head does. The reviewer compares the same way before it skips a second
  review, so an approval survives a rebase but not a new version. Both use
  `.github/scripts/claude-approval.sh`, which this workflow checks out from
  `main`. `package-lock.json` is compared by the updates Dependabot declares,
  so newer transitive dependencies don't need a new approval
  ([#459](https://github.com/mureinik/cwe-visualizer/issues/459)). They share
  a known limit: GitHub sometimes moves an approval onto a later commit
  ([#133](https://github.com/mureinik/cwe-visualizer/issues/133)).
- **Codecov** reports on its own, up to 41 seconds after CI finished on the
  PRs checked. If all a PR lacks is a required check from an app other than
  GitHub Actions, and that check hasn't finished, the run sets the labels it can, then looks again every 15 seconds
  for up to 5 minutes. After that the PR stays unlabelled until the next run.
- **Concurrency:** a newer run replaces one in progress, since it sees
  everything. The group is on the job, not the workflow, so that a run skipped
  for not being Dependabot's doesn't cancel a real one.
- **Permissions:** `contents: read`, `checks: read` and
  `pull-requests: write`, on the job alone.
- **zizmor** flags `workflow_run`, which is suppressed with a comment that
  says why it is safe here (see Constraints).

The two labels are created once by hand with `gh label create`, as creating
them in the workflow would need a wider permission. `CONTRIBUTING.md`,
"Dependabot reviewer", describes the labels, what having none means, and the
commands that create them.

## Testing

There is no unit-test harness for workflow shell. The step is run locally
against a stubbed `gh`, with one case per rule: behind, failing, pending, missing Codecov, approved, approved before a new version, approved
before a rebase, a workflow change, and an outdated label. A dry run against
the real open PRs checks the queries, and `lint-workflows` covers the file.
The triggers can only be confirmed after the merge, since `workflow_run` uses
the workflow on `main`.
