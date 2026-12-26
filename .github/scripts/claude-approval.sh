#!/usr/bin/env bash
# Prints the commit of an approval by Claude that covers what a Dependabot PR
# changes at its head, or nothing if there is none. dependabot-review.yml
# skips such a PR and dependabot-label.yml labels it, so they have to agree:
# a PR skipped by one but not accepted by the other would never be labelled.
#
# Compares what the commits change (see change-signature.sh), not their SHAs:
# a rebase changes the SHA but not the update. This covers a re-run at the
# same SHA too; a review's commit_id alone isn't trusted, since GitHub can
# move an approval onto a later commit when the PR is force-pushed (#133).
#
# Usage: .github/scripts/claude-approval.sh <pr> <base> <head>
# Needs GH_TOKEN and GH_REPO in the environment. Fails if a lookup does, so
# call it in a plain assignment, where set -e stops the caller.
set -euo pipefail

if [ $# -ne 3 ] || [ -z "$1" ] || [ -z "$2" ] || [ -z "$3" ]; then
  echo "Usage: $0 <pr> <base> <head>" >&2
  exit 2
fi

signature=$(dirname "$0")/change-signature.sh
approved=$(gh api --paginate "repos/$GH_REPO/pulls/$1/reviews" \
  --jq '.[] | select(.user.login == "claude[bot]" and .user.type == "Bot" and .state == "APPROVED") | .commit_id' |
  sort -u)
head=$("$signature" "$2" "$3")
for sha in $approved; do
  # An approved commit we can no longer compare just doesn't match.
  old=$("$signature" "$2" "$sha") || continue
  if [ "$old" = "$head" ]; then
    echo "$sha"
    exit 0
  fi
done
