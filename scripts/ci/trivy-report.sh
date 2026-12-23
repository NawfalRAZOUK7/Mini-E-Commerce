#!/usr/bin/env bash
# Report of one Trivy scan (#156): every HIGH and CRITICAL vulnerability in the log; their
# counts and the table of the CRITICAL ones that have a fix in the summary of the run.
# Fails if there is a fixable CRITICAL vulnerability (the image must not be used).
#
#   trivy-report.sh <trivy JSON report> <image name>
set -euo pipefail

report=$1
image=$2
summary=${GITHUB_STEP_SUMMARY:-/dev/null}

# shellcheck disable=SC2016 # jq variables, not shell ones
vulns='[.Results[]? | .Target as $target | .Vulnerabilities[]? | . + {Target: $target}]'
count() { jq "$vulns | map(select($1)) | length" "$report"; }

high=$(count '.Severity == "HIGH"')
critical=$(count '.Severity == "CRITICAL"')
fixable=$(count '.Severity == "CRITICAL" and (.FixedVersion // "") != ""')

{
  echo "### Trivy: $image"
  echo
  echo "| HIGH | CRITICAL | CRITICAL with a fix |"
  echo "|---|---|---|"
  echo "| $high | $critical | $fixable |"
  if [ "$fixable" -gt 0 ]; then
    echo
    echo "| Package | Installed | Fixed in | Vulnerability | Where |"
    echo "|---|---|---|---|---|"
    jq -r "$vulns | map(select(.Severity == \"CRITICAL\" and (.FixedVersion // \"\") != \"\"))
      | .[] | \"| \(.PkgName) | \(.InstalledVersion) | \(.FixedVersion) | [\(.VulnerabilityID)](\(.PrimaryURL // \"\")) | \(.Target) |\"" "$report"
  fi
  echo
} >> "$summary"

# Every HIGH and CRITICAL vulnerability in the log, CRITICAL first
echo "::group::$image: every HIGH and CRITICAL vulnerability"
jq -r "$vulns | sort_by(.Severity != \"CRITICAL\", .PkgName) | .[]
  | [.Severity, .PkgName, .InstalledVersion, (.FixedVersion // \"-\"), .VulnerabilityID, .Target] | @tsv" "$report" \
  | awk -F'\t' '{ printf "%-9s %-28s %-16s %-16s %-20s %s\n", $1, $2, $3, $4, $5, $6 }'
echo "::endgroup::"
echo "$image: $high HIGH, $critical CRITICAL ($fixable with a fix)"
if [ "$fixable" -gt 0 ]; then
  echo "::error::$image contains $fixable CRITICAL vulnerabilities that have a fix: update the base image or the package"
  exit 1
fi
