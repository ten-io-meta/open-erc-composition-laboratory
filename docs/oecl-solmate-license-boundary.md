# Solmate experimental licensing and publication boundary

Status: technical risk reduction; not a legal opinion, completed rights review, or production authorization.

## Scope and attribution

OECL's original Core remains under the repository MIT license. The separate
`research-fixtures/solmate/OECL_SolmateVaultResearch.sol` contract explicitly
uses AGPL-3.0-only for the combined Solmate-derived research fixture; the full
license is included in `research-fixtures/solmate/COPYING` (verbatim SPDX license
list v3.26.0 text). This does not revoke prior MIT permissions for original
OECL contributions or change the licensing of independent OECL components.

The reference source is [Solmate at 89365b880c4f3c786bdd453d4b8e8fe410344a69](https://github.com/transmissions11/solmate/tree/89365b880c4f3c786bdd453d4b8e8fe410344a69).
The four pinned AGPL-3.0-only files are:

- `src/tokens/ERC4626.sol` — Solmate.
- `src/tokens/ERC20.sol` — Solmate; upstream credits Uniswap V2.
- `src/utils/SafeTransferLib.sol` — Solmate.
- `src/utils/FixedPointMathLib.sol` — Solmate; upstream credits USM as inspiration.

Preserve their original notices and exact Git identities. The source is not
vendored. No additional permission for proprietary distribution of combined
or derived works is asserted. The AGPL text and sections 4–6 and 13 are
available at https://www.gnu.org/licenses/agpl-3.0.html.

## Technical boundary

The research worker reads the separately identified fixture and compiles
pinned external dependencies for local Hardhat experiments. The fixture
uses a test-only underlying asset; do not deploy it to a live chain.
Do not package the combined Solidity source or object code in a commercial
product or offer remote interaction with the experimental program without
reviewing the applicable license obligations and corresponding source.
Use of a public source as a reference is not a license to incorporate it
into an unrelated proprietary program.

The web source and package manifests are checked for direct references to
these experimental workers and dependencies. The web continues to expose
documentary results and a separate bounded historical reproduction addendum,
not a new Solmate execution endpoint. This is a static check of known
paths, not a proof of all transitive imports or the deployed service.

The four Solmate-related workflows gate each upload using a fixed set of
expected JSON filenames and a report-payload check. The check rejects
unexpected files, links, raw-source/compiler fields, common Solidity source
patterns, unusually long strings and long encoded payloads. SHA-256 digests,
typed observations, receipts and scoped verdicts remain available.
It is intentionally conservative and not a universal detector of source
code or every possible encoding. A failed gate does not publish the
rejected output; the job fails rather than silently filtering evidence.

## Historical and prospective evidence

The fixture's executable statements are unchanged; the SPDX header changes
the Solidity source hash and can change compiler metadata and bytecode hashes.
All new plans and witnesses must be regenerated and checked against the
same newly compiled fixture by the corresponding independent reviewers.
Never rewrite a historical plan, hash, bytecode identity or witness.

The quality-bridge workflow deliberately retains historical source revision
`c7fb535fba976488f3a0c24dba2b700b5938dbfd`, including its original fixture
header, for reproduction of that exact source and its recorded scientific
claims. That historical header does not override upstream AGPL obligations.
The new publication gate is executed from the candidate separately from
historical source and audited tools; it does not change the scientific inputs.
The original web reproduction addendum, hashes, and historical source
remain unchanged. The new fixture is a prospective research revision,
not a claim that historical bytecode is identical.

Ten artifact ZIPs from candidate `c9eda129a449bd37dd693b49a5a5aec0dfb9d729`
(runs 46972428394, 46972428595, 46972428506 and 46972428338) were downloaded
and SHA-256 checked against GitHub artifact metadata. The archive members
were parsed as JSON. No complete Solidity source or executable bytecode
was identified in those reports by inspection of fields and strings.
This does not certify historical public artifacts outside that inventory.

## Remaining human gates

A project maintainer must confirm the rights to original contributions
and review the scope of any combined or distributed work and network
service before authorizing integration and commercial production.
The separation and SPDX declaration do not certify legal compliance.
Existing public MIT material is not made private or relicensed retroactively.
