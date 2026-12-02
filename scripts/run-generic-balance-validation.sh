#!/usr/bin/env bash
# Run only in a dedicated checkout with locked dependencies already installed.
set -euo pipefail

report=${1:?Usage: bash scripts/run-generic-balance-validation.sh status.tsv}
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
printf 'control\tstatus\treason\n' > "$report"
unset OECL_BALANCE_CAMPAIGN OECL_BALANCE_ALTERNATE_OUTPUT
export HARDHAT_NETWORK=hardhat
export XDG_CONFIG_HOME="$scratch/config" XDG_CACHE_HOME="$scratch/cache" XDG_DATA_HOME="$scratch/data"
export TMPDIR="$scratch/tmp"
mkdir -p "$XDG_CONFIG_HOME" "$XDG_CACHE_HOME" "$XDG_DATA_HOME" "$TMPDIR"
export OECL_BALANCE_CHECK_OUTPUT="$scratch/cycle"
export OECL_BALANCE_UNEXPECTED_OUTPUT="$scratch/unexpected"
export OECL_BALANCE_EXPLANATION_ARCHIVE="$scratch/unexpected"
failed=0
incomplete=0

record() {
    printf '%s\t%s\t%s\n' "$@" | tee -a "$report"
}

run_check() {
    local script=$1
    if node_modules/.bin/tsx "scripts/$script" > "$scratch/$script.log" 2>&1; then
        record "$script" PASS ""
    else
        local code=$?
        record "$script" FAIL "exit $code"
        failed=1
        return 1
    fi
}

dependency=${OECL_BALANCE_DEPENDENCY:-}
if [[ -z "$dependency" || ! -d "$dependency" || ! -x node_modules/.bin/tsx ]]; then
    for script in check-generic-balance-cycle.ts check-generic-balance-unexpected.ts check-grounded-explanations.ts; do
        record "$script" PENDING "locked toolchain and pinned dependency checkout required"
    done
    exit 2
fi
expected_revision=c7eed906835ab39fbc8439eb0493e5a5371b23a2
expected_lock=73a70b40bad9d064a244d1a36986b78be9adedc85d2043a6431add0c428b41b1
if [[ "$(git -C "$dependency" rev-parse HEAD)" != "$expected_revision" ]] ||
   ! printf '%s  %s\n' "$expected_lock" "$dependency/package-lock.json" | sha256sum --check --status ||
   [[ -n "$(git -C "$dependency" status --porcelain --untracked-files=no)" ]]; then
    for script in check-generic-balance-cycle.ts check-generic-balance-unexpected.ts check-grounded-explanations.ts; do
        record "$script" NOT_RUN "dependency failed revision, lockfile or tracked cleanliness check"
    done
    exit 1
fi

if [[ -d "${OECL_BALANCE_PRIOR:-}" && -f "${OECL_BALANCE_PRIOR_PIN:-}" ]]; then
    run_check check-generic-balance-cycle.ts || :
else
    record check-generic-balance-cycle.ts PENDING "prior acquisition A and its separately trusted finish pin required"
    incomplete=1
fi

if run_check check-generic-balance-unexpected.ts; then
    run_check check-grounded-explanations.ts || :
else
    record check-grounded-explanations.ts NOT_RUN "same-run adversarial fixture producer failed"
fi

if (( failed )); then exit 1; fi
if (( incomplete )); then exit 2; fi
