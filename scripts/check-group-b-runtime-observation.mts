import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { ScientificPipeline } from "../laboratory/orchestration/scientific-pipeline/ScientificPipeline.js";
import { ScientificRuntimeOutcomeAdapter } from "../laboratory/scientific-runtime-outcome-adapter/ScientificRuntimeOutcomeAdapter.js";
import { ScientificExecutionObservationEngine } from "../laboratory/scientific-execution-observation/ScientificExecutionObservationEngine.js";
import { ScientificExecutionEvidenceEngine } from "../laboratory/scientific-execution-evidence/ScientificExecutionEvidenceEngine.js";
import { ScientificEvidenceFeedbackEngine } from "../laboratory/scientific-evidence-feedback/ScientificEvidenceFeedbackEngine.js";
import { ScientificPostExecutionReferentialIntegrityEngine } from "../laboratory/scientific-post-execution-referential-integrity/ScientificPostExecutionReferentialIntegrityEngine.js";
import type { ScientificExecutionOutcome } from "../laboratory/scientific-execution-outcome/ScientificExecutionOutcome.js";
import type { ScientificRuntimeExecution } from "../laboratory/scientific-execution-runtime/ScientificRuntimeExecution.js";
import type { ScientificObservationVerifier } from "../laboratory/scientific-evidence-assimilation/ScientificEvidenceAssimilationEngine.js";

const [root] = process.argv.slice(2);
assert(root, "Pass the archived surprise evidence directory");
const campaign = "group-b-replay";
const directory = join(root, "adversarial");
const read = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const { expected, binding } = read(join(directory, "prediction.json"));
const witness = read(join(directory, "generic-balance-witness.json"));
const step = witness.participants.find((item: { id: string }) => item.id === binding.participant).cases
    .find((item: { id: string }) => item.id === binding.step);
assert.equal(expected, "ETH_CALL_REVERT");
assert.equal(step.simulation, "ETH_CALL_RETURN_FALSE");
assert.equal(step.transactionMined, false);
const pin = readFileSync(join(root, "trust", "adversarial.sha256"), "utf8").trim();
const { observationVerifier } = createRequire(import.meta.url)("./review-generic-balance-evm.cjs") as {
    observationVerifier: (directory: string, plan: string, pin: string, binding: unknown) => ScientificObservationVerifier;
};
const verify = observationVerifier(directory, directory, pin, binding);

const base = {
    executionPlanId: "plan", executionTaskId: "task", experimentId: "experiment",
    targetId: binding.claim as string, stepId: binding.step as string, stepType: "INVARIANT_VALIDATION",
    targetEvidenceIds: [binding.scope as string], sourceIds: [],
    repository: "OpenZeppelin local fixture", selectedExecutableTarget: null,
    evidence: [pin], observations: [step.simulation as string], errors: [], explanation: ""
};
const execution: ScientificRuntimeExecution = {
    ...base, runtimeExecutionId: "runtime", runtime: "archived controlled Hardhat",
    status: "SUCCESS", startedAt: null, finishedAt: null
};
const outcome: ScientificExecutionOutcome = {
    ...base, outcomeId: "outcome", targetType: "KNOWLEDGE", successCriteria: [], failureCriteria: [],
    status: "NOT_EXECUTED", scientificResult: "NOT_EVALUATED", executedAt: null
};
const adapter = new ScientificRuntimeOutcomeAdapter();
type AdapterInputs = Parameters<typeof adapter.build>;
const generatedAt = "2026-11-30T00:00:00.000Z";
const runtime: AdapterInputs[2] = {
    generatedAt, campaignId: campaign, executions: [execution], errors: [],
    statistics: { total: 1, success: 1, failure: 0, inconclusive: 0, unsupported: 0, skipped: 0,
        sourceReingestionExecuted: 0, staticAnalysisExecuted: 0, testExecutionExecuted: 0,
        invariantValidationExecuted: 1, evidenceCollectionExecuted: 0, manualReviewExecuted: 0 }
};
const outcomes: AdapterInputs[1] = {
    generatedAt, campaignId: campaign, outcomes: [outcome], errors: [],
    statistics: { total: 1, notExecuted: 1, success: 0, failure: 0, inconclusive: 0, blocked: 0, executed: 0 }
};
const collidingStep = { ...execution, executionTaskId: "foreign-task", observations: ["foreign output"] };
const mapped = adapter.build(campaign, outcomes, { ...runtime, executions: [execution, collidingStep] });
assert.deepEqual(mapped.updatedOutcomes.outcomes[0].observations, [step.simulation]);
for (const executions of [[collidingStep], [execution, execution]]) {
    assert.equal(adapter.build(campaign, outcomes, { ...runtime, executions }).updatedOutcomes.outcomes[0].status,
        "NOT_EXECUTED");
}
assert.equal(mapped.updatedOutcomes.outcomes[0].scientificResult, "NOT_EVALUATED");
const evaluated = {
    ...mapped.updatedOutcomes,
    outcomes: mapped.updatedOutcomes.outcomes.map(item => ({
        ...item, scientificResult: step.simulation === expected ? "SUPPORTS" as const : "CHALLENGES" as const
    }))
};
const observations = new ScientificExecutionObservationEngine().build(campaign, evaluated);
const evidence = new ScientificExecutionEvidenceEngine().build(campaign, observations);
const feedback = new ScientificEvidenceFeedbackEngine().build(campaign, evidence);
const [row] = feedback.feedback;
const pipeline = new ScientificPipeline();
type Assessment = Parameters<typeof pipeline.assessEvidence>;
const knowledgeId = binding.claim as string;
const match: Assessment[2]["matches"][number] = {
    ...row, feedbackAction: row.action, campaignId: campaign, matchId: "match", knowledgeId, matchStatus: "MATCHED",
    matchMethod: "EXPLICIT_KNOWLEDGE_ID", candidateKnowledgeIds: [knowledgeId]
};
assert.equal(match.feedbackAction, "CHALLENGE");
const evolution = {
    campaignId: campaign,
    states: [{ knowledgeId, statement: match.statement, status: "ESTABLISHED", confidence: 90, independentSources: 2,
        validationStatus: "INCONCLUSIVE", supportingEvidenceIds: ["historical-support"] }],
    evolutions: [{ knowledgeId, evolutionId: "evolution", statement: match.statement }]
} as Assessment[1];
let calls = 0;
const bind: Parameters<typeof pipeline.bindRuntimeObservationVerifier>[0] = (item, context) => {
    calls++;
    if (context.execution.observations[0] !== step.simulation ||
        context.evidence.status !== "CHALLENGING" ||
        context.evidence.targetId !== binding.claim || context.observation.stepId !== binding.step) return null;
    return verify(item);
};
function assess(currentRuntime: typeof runtime, prior = evolution, matches = [match]) {
    const input = { campaignId: campaign, matches } as Assessment[2];
    const assessment = pipeline.assessEvidence(campaign, prior, input,
        pipeline.bindRuntimeObservationVerifier(bind, currentRuntime, observations, evidence));
    const integrity = new ScientificPostExecutionReferentialIntegrityEngine().build(campaign, evidence, feedback,
        input, assessment.scientificEvidenceAssimilation, assessment.scientificKnowledgeEvidenceReconciliation,
        assessment.scientificBeliefRevision, assessment.scientificBeliefTransitionAuthorization,
        assessment.scientificBeliefStateTransition);
    return { ...assessment, integrity };
}

for (const executions of [[], [collidingStep], [execution, execution]]) {
    const held = assess({ ...runtime, executions });
    assert.equal(held.scientificEvidenceAssimilation.assimilations[0].observationIdentityStatus, "UNRESOLVED");
    assert.equal(held.scientificEvidenceAssimilation.assimilations[0].assimilated, false);
    assert.equal(held.scientificBeliefRevision.revisions[0].decision, "DEFER");
    assert.equal(held.scientificBeliefTransitionAuthorization.authorizations[0].decision, "NOT_AUTHORIZED");
}
assert.equal(calls, 0);
const accepted = assess(runtime);
assert.deepEqual(accepted.integrity.errors, []);
assert.deepEqual(accepted.integrity.issues, []);
assert.equal(accepted.scientificEvidenceAssimilation.assimilations[0].observationIdentityStatus, "VERIFIED");
assert.equal(accepted.scientificEvidenceAssimilation.assimilations[0].assimilated, true);
assert.equal(accepted.scientificBeliefRevision.revisions[0].decision, "REVIEW_CHALLENGE");
assert.equal(accepted.scientificBeliefTransitionAuthorization.authorizations[0].decision, "AUTHORIZED");
assert.equal(accepted.scientificBeliefTransitionAuthorization.authorizations[0].statusMutationAuthorized, false);
assert.equal(accepted.scientificBeliefStateTransition.transitions[0].requiresFurtherExperiment, true);
assert.equal(accepted.scientificBeliefStateTransition.transitions[0].action, "RECORD_CHALLENGE");
const saved = accepted.scientificEvidenceAssimilation.states;
assert.equal(saved[0].status, "ESTABLISHED");
assert.equal(saved[0].validationStatus, "INCONCLUSIVE");
assert.deepEqual(saved[0].supportingEvidenceIds, ["historical-support"]);
const replay = assess(runtime, { ...evolution, states: JSON.parse(JSON.stringify(saved)) });
assert.equal(replay.scientificEvidenceAssimilation.assimilations[0].replicationClassification, "DUPLICATE");
assert.equal(replay.scientificEvidenceAssimilation.assimilations[0].assimilated, false);
assert.equal(replay.scientificBeliefRevision.revisions[0].decision, "PRESERVE");
const wrongScope = assess(runtime, evolution, [{ ...match, targetEvidenceIds: ["different scope"] }]);
assert.equal(wrongScope.scientificEvidenceAssimilation.assimilations[0].assimilated, false);

console.log(JSON.stringify({ history: saved[0].status, validation: saved[0].validationStatus,
    actualArchivedCall: step.simulation, expected, review: accepted.scientificBeliefRevision.revisions[0].decision,
    reviewAuthorization: accepted.scientificBeliefTransitionAuthorization.authorizations[0].decision,
    statusMutation: false, replay: "DUPLICATE", referentialIntegrity: accepted.integrity.valid }));
