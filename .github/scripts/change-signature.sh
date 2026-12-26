#!/usr/bin/env bash
# Prints a signature of what a commit changes relative to a base branch, the
# same for two commits that make the same change. Tells whether Claude's
# approval of a Dependabot PR covers what the PR changes now: for
# .github/workflows/dependabot-review.yml and dependabot-label.yml.
#
# Each rebase gives a PR a new head SHA without changing the update, so this
# covers what the commit changes instead: each file's name and its added and
# removed lines, without the hunk headers and context a rebase can shift. A
# file GitHub sends no patch for (too large) counts by its blob SHA, so it can
# only make equal changes look different, never the other way round.
#
# Usage: .github/scripts/change-signature.sh <base> <commit>
# Needs GH_TOKEN and GH_REPO in the environment. Fails if GitHub can't compare
# the two, for example because the commit is gone.
set -euo pipefail

if [ $# -ne 2 ] || [ -z "$1" ] || [ -z "$2" ]; then
  echo "Usage: $0 <base> <commit>" >&2
  exit 2
fi

gh api "repos/$GH_REPO/compare/$1...$2" \
  --jq '.files[] | (if .patch then .filename + " " + (.patch | split("\n")[] | select(startswith("+") or startswith("-"))) else .filename + " blob " + .sha end), .filename' |
  sort | sha256sum
