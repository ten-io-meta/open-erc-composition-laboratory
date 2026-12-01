import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ScientificEvidenceAssimilationEngine } from "../laboratory/scientific-evidence-assimilation/ScientificEvidenceAssimilationEngine.js";
import { ScientificKnowledgeEvidenceReconciliationEngine } from "../laboratory/scientific-knowledge-evidence-reconciliation/ScientificKnowledgeEvidenceReconciliationEngine.js";
import { ScientificBeliefRevisionEngine } from "../laboratory/scientific-belief-revision/ScientificBeliefRevisionEngine.js";
import { ScientificBeliefTransitionAuthorizationEngine } from "../laboratory/scientific-belief-transition-authorization/ScientificBeliefTransitionAuthorizationEngine.js";

import { ScientificRetestPlannerEngine } from "../laboratory/scientific-retest-planner/ScientificRetestPlannerEngine.js";

const { observationVerifier } = createRequire(import.meta.url)("./review-generic-balance-evm.cjs");
type Inputs = Parameters<ScientificEvidenceAssimilationEngine["build"]>;
const [results] = process.argv.slice(2);
assert(results, "Supply the results directory from two controlled captures and the separate review");
const files = (dir: string, name: string) => join(dir, "generic-balance-" + name + ".json");
const read = (dir: string, name: string) => JSON.parse(readFileSync(files(dir, name), "utf8"));
const [a, b] = ["A", "B"].map(name => join(results, name));
const review = join(results, "review");
const pin = (name: string) => readFileSync(join(results, "trusted-" + name + ".sha256"), "utf8").trim();
const plan = read(a, "plan");
const claim = plan.selected[0].hypothesisId;
const participant = plan.selected[0].id;
const step = "TRANSFER_25";
const scopeFor = (position: string) => JSON.stringify([
    "GENERIC_BALANCE_LOCAL_FIXTURE_V1", plan.planSha256, participant, position
]);
const scope = scopeFor(step);
const binding = { claim, participant, step, scope };
const verifiedA = observationVerifier(a, review, pin("A"), binding) as Inputs[3];
const verifiedB = observationVerifier(b, review, pin("B"), binding) as Inputs[3];
assert.throws(() => observationVerifier(a, review, pin("A"), { ...binding, claim: "wrong" }),
    /WRONG_OBSERVATION_CLAIM/);
assert.throws(() => observationVerifier(a, review, pin("A"), { ...binding, scope: "wrong" }),
    /WRONG_OBSERVATION_SCOPE/);

function assess(id: string, verify: Inputs[3], prior?: Inputs[1]["states"][number],
    action = "STRENGTHEN", knowledgeId = claim, target = scope) {
    const evolution = {
        states: [prior ?? { knowledgeId, confidence: 72, independentSources: 1, status: "SUPPORTED" }],
        evolutions: [{ knowledgeId, statement: "Local reviewed balance fixture" }]
    } as Inputs[1];
    const matches = { matches: [{
        evidenceId: id, knowledgeId, matchStatus: "MATCHED", feedbackAction: action,
        experimentId: id, executionPlanId: id, executionTaskId: id, stepId: id,
        targetEvidenceIds: [target], repository: "fixture"
    }] } as Inputs[2];
    const assimilation = new ScientificEvidenceAssimilationEngine().build("campaign-" + id, evolution, matches, verify);
    const reconciliation = new ScientificKnowledgeEvidenceReconciliationEngine().build(evolution, assimilation);
    const revision = new ScientificBeliefRevisionEngine().build(reconciliation);
    const authorization = new ScientificBeliefTransitionAuthorizationEngine().build(revision);
    assert.deepEqual(assimilation.errors, []);
    return { row: assimilation.assimilations[0], state: assimilation.states[0],
        revision: revision.revisions[0], authorization: authorization.authorizations[0] };
}

const first = assess("original", verifiedA);
assert.equal(first.row.assimilated, true);
assert.equal(first.authorization.decision, "AUTHORIZED");
const reloaded = JSON.parse(JSON.stringify(first.state));
assert.equal(assess("alias", verifiedA, reloaded).row.replicationClassification, "DUPLICATE");
const second = assess("new-acquisition", verifiedB, reloaded);
assert.equal(second.row.assimilated, true);
assert.notEqual(second.row.observationIdentity, first.row.observationIdentity);
assert.deepEqual(second.state.supportingEvidenceIds, ["original", "new-acquisition"]);
assert.deepEqual([second.state.confidence, second.state.independentSources, second.state.status],
    [72, 1, "SUPPORTED"]);
assert.deepEqual([
    second.authorization.confidenceMutationAuthorized, second.authorization.statusMutationAuthorized,
    second.authorization.sourceIndependenceEstablished
], [false, false, false]);
const measurements = (dir: string) => read(dir, "witness").participants.map(
    (p: { finalState: unknown; cases: { before: unknown; after: unknown; simulation: unknown }[] }) => ({
        final: p.finalState, measurements: p.cases.map(c => [c.before, c.after, c.simulation])
    })
);
assert.deepEqual(measurements(a), measurements(b));

const tmp = mkdtempSync(join(tmpdir(), "oecl-balance-import-"));
try {
    cpSync(a, tmp, { recursive: true });
    const repacked = observationVerifier(tmp, review, pin("A"), binding);
    assert.equal(assess("repacked", repacked, reloaded).row.replicationClassification, "DUPLICATE");
    const witnessPath = files(tmp, "witness");
    writeFileSync(witnessPath, readFileSync(witnessPath, "utf8") + " ");
    assert.throws(() => observationVerifier(tmp, review, pin("A"), binding), /ACQUISITION_WITNESS_CHANGED/);
    const finishPath = files(tmp, "acquisition-finish");
    const altered = read(tmp, "acquisition-finish");
    altered.witnessSha256 = createHash("sha256").update(readFileSync(witnessPath)).digest("hex");
    writeFileSync(finishPath, JSON.stringify(altered));
    assert.throws(() => observationVerifier(tmp, review, pin("A"), binding), /UNTRUSTED_ACQUISITION_FINISH/);
} finally {
    rmSync(tmp, { recursive: true, force: true });
}
assert.equal(assess("wrong-claim", verifiedA, undefined, "STRENGTHEN", "wrong").row.assimilated, false);
assert.equal(assess("wrong-scope", verifiedA, undefined, "STRENGTHEN", claim, "wrong").row.assimilated, false);
const changed = assess("reinterpretation", verifiedA, reloaded, "CHALLENGE");
assert.equal(changed.row.reinterpretation, true);
assert.equal(changed.revision.contradictoryEvidenceAdded, 0);
assert.equal(changed.revision.decision, "DEFER");
const pending = assess("unresolved", undefined);
assert.equal(pending.authorization.decision, "NOT_AUTHORIZED");
assert.equal(pending.revision.requiresFurtherExperiment, true);
// Test the existing planner with an explicit draft mapping. V2 has no such mapping yet.
const planner = new ScientificRetestPlannerEngine();
const revisionId = "verification:" + pending.row.evidenceId;
const planned = planner.build("pilot-verification", {
    generatedAt: new Date().toISOString(), campaignId: "pilot-verification", errors: [],
    statistics: { total: 1, keep: 0, review: 0, weaken: 0, challenge: 0, retest: 1,
        refuteCandidate: 0, requiringExperiment: 1, requiringHumanReview: 1 },
    revisions: [{
    revisionId, targetId: claim, targetEvidenceIds: [pending.row.evidenceId], targetType: "KNOWLEDGE",
    statement: pending.revision.statement, action: "RETEST", priority: "MEDIUM",
    critiqueCount: 0, averageRobustnessScore: 0, highestFalsificationRisk: "LOW",
    reasons: pending.revision.rationale, sourceCritiqueIds: [],
    requiresExperiment: true, requiresHumanReview: true, explanation: "Verify unresolved local provenance"
}] });
assert.deepEqual(planned.errors, []);
assert.equal(planned.plans[0].sourceRevisionId, revisionId);
assert.deepEqual(planned.plans[0].targetEvidenceIds, [pending.row.evidenceId]);

const negative = "OVER_BALANCE";
const negativeScope = scopeFor(negative);
const verifyCall = observationVerifier(a, review, pin("A"), {
    claim, participant, step: negative, scope: negativeScope
});
assert.equal(assess("eth-call", verifyCall, undefined, "STRENGTHEN", claim, negativeScope).row.assimilated, true);
console.log(JSON.stringify({
    controls: ["first", "alias", "separate-identical-result", "repack", "tamper",
        "wrong-claim-and-scope", "reinterpretation", "unresolved", "unmined-position", "explicit-retest-draft"],
    observations: [first.row.observationIdentity, second.row.observationIdentity]
}));
