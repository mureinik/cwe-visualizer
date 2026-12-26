#!/usr/bin/env bash
# Prints a signature of what a commit changes relative to a base branch, the
# same for two commits that make the same change. claude-approval.sh uses it
# to tell whether Claude's approval of a Dependabot PR covers what the PR
# changes now.
#
# Each rebase gives a PR a new head SHA without changing the update, so this
# covers what the commit changes instead: each file's name and its added and
# removed lines, without the hunk headers and context a rebase can shift. A
# file GitHub sends no patch for (too large) counts by its blob SHA, so it can
# only make equal changes look different, never the other way round.
#
# package-lock.json counts by the updates Dependabot declares in its commit
# message ("Updates `vite` from 8.4.2 to 8.4.4") instead of by its lines. A
# rebase can resolve transitive dependencies to newer versions, which the
# review never looks at (#459). Its lines count after all unless the change is
# a single commit that Dependabot signed, with versions for every dependency
# it lists: it gives none for one it removes, for example.
#
# Usage: .github/scripts/change-signature.sh <base> <commit>
# Needs GH_TOKEN and GH_REPO in the environment. Fails if GitHub can't compare
# the two, for example because the commit is gone.
set -euo pipefail

if [ $# -ne 2 ] || [ -z "$1" ] || [ -z "$2" ]; then
  echo "Usage: $0 <base> <commit>" >&2
  exit 2
fi

# The backticks and $ below are jq's and the commit message's, not the shell's.
# shellcheck disable=SC2016
gh api "repos/$GH_REPO/compare/$1...$2" --jq '
  # The declared updates, or an empty array if they do not cover everything.
  (if (.commits | length) == 1
      and .commits[0].author.login == "dependabot[bot]"
      and .commits[0].commit.verification.verified
    then
      (.commits[0].commit.message | split("\n")) as $lines
      | [$lines[] | select(test("^(Updates `[^`]+`|Bumps \\[[^\\]]+\\]\\([^)]+\\)) from [^ ]+ to [^ ]+$"))] as $updates
      | [$lines[] | select(startswith("- dependency-name: "))] as $names
      | if ($updates | length) == ($names | length) then $updates else [] end
    else [] end) as $declared
  | .files[]
  | .filename,
    if .filename == "package-lock.json" and ($declared | length) > 0
      then .filename + " declared " + $declared[]
    elif .patch
      then .filename + " " + (.patch | split("\n")[] | select(startswith("+") or startswith("-")))
    else .filename + " blob " + .sha end' |
  sort | sha256sum
