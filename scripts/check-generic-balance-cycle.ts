import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { evaluatePrediction, planGenericBalanceFollowUp, runGenericBalanceCycle } from "./run-generic-balance-cycle.js";

const { observationVerifier } = createRequire(import.meta.url)("./review-generic-balance-evm.cjs");
import { ScientificPipeline } from "../laboratory/orchestration/scientific-pipeline/ScientificPipeline.js";

const args = process.argv.slice(2);
const [dependency, prior, priorPin, output] = args.length ? args : [
    process.env.OECL_BALANCE_DEPENDENCY, process.env.OECL_BALANCE_PRIOR,
    process.env.OECL_BALANCE_PRIOR_PIN, process.env.OECL_BALANCE_CHECK_OUTPUT
];
assert(dependency && prior && priorPin && output,
    "Set OECL_BALANCE_DEPENDENCY, OECL_BALANCE_PRIOR, OECL_BALANCE_PRIOR_PIN and OECL_BALANCE_CHECK_OUTPUT for the official fixture.");
const cycleArgs = [dependency, prior, priorPin, output];
const outputRoot = output;
if (!args.length) runGenericBalanceCycle(cycleArgs);
const bytes = (file: string) => readFileSync(file);
const hash = (buffer: Buffer) => createHash("sha256").update(buffer).digest("hex");
const stage = join(output, "experiments", "A");
const fresh = join(output, "preregistered");
const pin = bytes(join(output, "trust", "A.sha256")).toString().trim();
const finishName = "generic-balance-acquisition-finish.json";
const prediction = JSON.parse(bytes(join(stage, "prediction.json")).toString());
const start = JSON.parse(bytes(join(stage, "generic-balance-acquisition-start.json")).toString());
const summary = JSON.parse(bytes(join(output, "summary.json")).toString());
const followUp = JSON.parse(bytes(join(output, "follow-up.json")).toString());
assert.equal(followUp.lineage.evidenceId, summary.first.row.evidenceId);
assert.equal(followUp.lineage.observationIdentity, summary.first.row.observationIdentity);
assert.equal(followUp.plan.targetId, prediction.binding.claim);
assert.equal(summary.second.observed.simulation, "ETH_CALL_REVERT");
assert.notEqual(summary.first.row.observationIdentity, summary.second.row.observationIdentity);
assert.equal(summary.after[1].contradictionCount, 2);
const unresolved = { row: { ...summary.first.row, observationIdentity: undefined, assimilated: false },
    revision: { ...summary.first.revision, decision: "DEFER", requiresFurtherExperiment: true } };
const plannedUnresolved = planGenericBalanceFollowUp(unresolved, "unresolved-source", "unresolved-retest",
    "2026-01-01T00:00:00.000Z");
assert(plannedUnresolved);
assert.equal(plannedUnresolved.independenceCriteriaSatisfied, false);
assert.equal(plannedUnresolved.lineage.observationIdentity, undefined);
assert.equal(plannedUnresolved.plan.targetEvidenceIds[0], unresolved.row.evidenceId);
assert.equal(planGenericBalanceFollowUp({ ...unresolved, revision: {
    ...unresolved.revision, requiresFurtherExperiment: false
} }, "unresolved-source", "unresolved-retest", "2026-01-01T00:00:00.000Z"), undefined);

assert.deepEqual(summary.before[0], summary.after[0]);
for (const s of [summary.first, summary.second]) {
    const [auth] = s.assessment.scientificBeliefTransitionAuthorization.authorizations;
    assert.deepEqual([auth.confidenceMutationAuthorized, auth.statusMutationAuthorized,
        auth.sourceIndependenceEstablished], [false, false, false]);
}
const checkpoints = ["follow-up.json", "summary.json", "trust/A.sha256", "trust/B.sha256",
    ...["A", "B"].map(stage => "experiments/" + stage + "/" + finishName)];
const before = checkpoints.map(p => hash(bytes(join(output, p))));
assert.deepEqual(runGenericBalanceCycle([dependency, prior, priorPin, output]), summary);
assert.deepEqual(checkpoints.map(p => hash(bytes(join(output, p)))), before);
const temp = mkdtempSync(join(tmpdir(), "sic-vertical-control-"));
try {
    const copy = join(temp, "A");
    cpSync(stage, copy, { recursive: true });
    const selfPin = join(copy, "self.sha256");
    writeFileSync(selfPin, pin);
    assert.throws(() => runGenericBalanceCycle([dependency, copy, selfPin, join(temp, "out")]),
        /PRIOR_PIN_MUST_BE_OUTSIDE_IMPORTED_PACKAGE/);
    assert.doesNotThrow(() => observationVerifier(copy, fresh, pin, prediction.binding));
    assert.throws(() => observationVerifier(copy, fresh, pin, { ...prediction.binding, claim: "wrong" }),
        /WRONG_OBSERVATION_CLAIM/);
    assert.throws(() => observationVerifier(copy, fresh, pin, { ...prediction.binding, scope: "wrong" }),
        /WRONG_OBSERVATION_SCOPE/);
    const alteredFinish = join(copy, finishName);
    const finish = JSON.parse(bytes(alteredFinish).toString());
    const call = finish.calls.find((c: {participant: string; step: string}) =>
        c.participant === "ERC-20" && c.step === "OVER_BALANCE");
    assert(call);
    const calldata = call.data;
    for (const data of ["0xdeadbeef" + calldata.slice(10), calldata.slice(0, -2) + "66"]) {
        call.data = data;
        writeFileSync(alteredFinish, JSON.stringify(finish));
        const modified = hash(bytes(alteredFinish));
        assert.throws(() => observationVerifier(copy, fresh, pin, prediction.binding),
            /UNTRUSTED_ACQUISITION_FINISH/);
        assert.throws(() => observationVerifier(copy, fresh, modified, prediction.binding),
            /UNMINED_CALLDATA_DIFFERS_FROM_PLAN/);
    }
    // Editing an operational ID invalidates the acquisition even if the finish is rehashed.
    const alteredStart = join(copy, "generic-balance-acquisition-start.json");
    writeFileSync(alteredStart, JSON.stringify({ ...start, acquisition: "33333333-3333-3333-3333-333333333333" }));
    assert.throws(() => observationVerifier(copy, fresh, hash(bytes(alteredFinish)), prediction.binding),
        /ACQUISITION_START_CHANGED/);
} finally {
    rmSync(temp, { recursive: true, force: true });
}
console.log("PASS: two acquisitions, automatic lineage, preserved prior, no authority escalation, replay, external pin, claim/scope, selectors/arguments and modified acquisition ID");

assert.deepEqual(evaluatePrediction("MINED_SUCCESS", "MINED_SUCCESS", summary.first.observed.simulation),
    { action: "CHALLENGE", predictionConfirmed: false });
assert.deepEqual(evaluatePrediction("MINED_SUCCESS", "MINED_SUCCESS"),
    { action: "HOLD", predictionConfirmed: null });
assert.deepEqual(evaluatePrediction("MINED_SUCCESS", "ETH_CALL_REVERT", "MINED_SUCCESS"),
    { action: "STRENGTHEN", predictionConfirmed: false });

const sandbox = mkdtempSync(join(tmpdir(), "oecl-decision-"));
const original = ScientificPipeline.prototype.assessEvidence;
function branch(name: string) {
    const target = join(sandbox, name);
    cpSync(outputRoot, target, { recursive: true, preserveTimestamps: true });
    for (const path of ["experiments/A/prediction.json", "experiments/B", "trust/B.sha256",
        "follow-up.json", "summary.json"]) {
        rmSync(join(target, path), { recursive: true });
    }
    return target;
}
try {
    const absent = branch("absent");
    const unsupported = branch("unsupported");
    const alternative = branch("alternative");
    let request: "absent" | "unsupported" | "alternative" = "absent";
    ScientificPipeline.prototype.assessEvidence = function (...input) {
        const result = original.apply(this, input);
        if (!input[0].endsWith(":A")) return result;
        const [revision] = result.scientificBeliefRevision.revisions;
        const [row] = result.scientificEvidenceAssimilation.assimilations;
        if (request === "absent") {
            revision.requiresFurtherExperiment = false;
        } else {
            revision.knowledgeId = row.knowledgeId = request === "unsupported" ? "BURN"
                : row.knowledgeId.replace(":over-balance-success:", ":no-allowance-success:");
            revision.statement = request === "unsupported" ? "Burn one token"
                : "An attacker can transfer one token from the holder without allowance in the local ERC-20 fixture";
        }
        return result;
    };
    assert.throws(() => runGenericBalanceCycle([dependency, prior, priorPin, absent]), /NO_FOLLOW_UP_REQUESTED/);
    request = "unsupported";
    assert.throws(() => runGenericBalanceCycle([dependency, prior, priorPin, unsupported]),
        /RETEST_BINDING_NOT_SUPPORTED/);
    for (const blocked of [absent, unsupported]) {
        assert.equal(existsSync(join(blocked, "experiments/B")), false);
        assert.equal(existsSync(join(blocked, "trust/B.sha256")), false);
    }
    request = "alternative";
    runGenericBalanceCycle([dependency, prior, priorPin, alternative]);
    const alt = JSON.parse(bytes(join(alternative, "summary.json")).toString());
    const witness = JSON.parse(bytes(join(alternative, "experiments/B/generic-balance-witness.json")).toString());
    assert.equal(witness.through, "NO_ALLOWANCE_FROM");
    assert.equal(witness.participants[0].cases.at(-1).id, "NO_ALLOWANCE_FROM");
    assert.equal(witness.participants[0].cases.some((step: { id: string }) => step.id === "OVER_BALANCE"), false);
    assert.equal(alt.second.row.knowledgeId, alt.followUp.plan.targetId);
    assert.equal(alt.second.interpretation.action, "CHALLENGE");
    console.log("Alternate verified acquisition", JSON.stringify({
        targetId: alt.followUp.plan.targetId, observation: alt.second.row.observationIdentity,
        scope: witness.through, mined: witness.minedReceiptCount, unmined: witness.unminedNegativeCount
    }));
    assert.deepEqual(runGenericBalanceCycle([dependency, prior, priorPin, alternative]), alt);
    const preserveAlternative = process.env.OECL_BALANCE_ALTERNATE_OUTPUT;
    if (preserveAlternative) {
        assert(!existsSync(preserveAlternative), "ALTERNATE_ARCHIVE_ALREADY_EXISTS");
        cpSync(alternative, preserveAlternative, { recursive: true, preserveTimestamps: true,
            force: false, errorOnExist: true });
    }
    alt.after[2].confidence = 99;
    writeFileSync(join(alternative, "summary.json"), JSON.stringify(alt));
    assert.throws(() => runGenericBalanceCycle([dependency, prior, priorPin, alternative]), /CHECKPOINT_SUMMARY_CHANGED/);
    const witnessPath = join(alternative, "experiments/B/generic-balance-witness.json");
    writeFileSync(witnessPath, bytes(witnessPath).toString() + " ");
    assert.throws(() => runGenericBalanceCycle([dependency, prior, priorPin, alternative]), /ACQUISITION_WITNESS_CHANGED/);
} finally {
    ScientificPipeline.prototype.assessEvidence = original;
    rmSync(sandbox, { recursive: true, force: true });
}
console.log("PASS: absent request, alternative real EVM control, unsupported scope, prediction mismatch, HOLD, UNRESOLVED, restart and tampering");
