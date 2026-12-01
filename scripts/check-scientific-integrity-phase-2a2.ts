import assert from "node:assert/strict";
import { test } from "node:test";
import { ScientificEvidenceAssimilationEngine } from "../laboratory/scientific-evidence-assimilation/ScientificEvidenceAssimilationEngine.js";
import { ScientificKnowledgeEvidenceReconciliationEngine } from "../laboratory/scientific-knowledge-evidence-reconciliation/ScientificKnowledgeEvidenceReconciliationEngine.js";
import { ScientificBeliefRevisionEngine } from "../laboratory/scientific-belief-revision/ScientificBeliefRevisionEngine.js";
import { ScientificBeliefTransitionAuthorizationEngine } from "../laboratory/scientific-belief-transition-authorization/ScientificBeliefTransitionAuthorizationEngine.js";
import { ResearchQuestionsEngine } from "../laboratory/research-questions/ResearchQuestionsEngine.js";
import { HypothesisRefinementEngine } from "../laboratory/hypothesis-refinement/HypothesisRefinementEngine.js";

type Inputs = Parameters<ScientificEvidenceAssimilationEngine["build"]>;
const knowledgeId = "claim";
const statement = "Fixture balance conservation";
const evolution = {
    states: [{
        knowledgeId, contradictoryEvidenceIds: ["old-challenge"],
        confidence: 72, independentSources: 1, status: "SUPPORTED"
    }],
    evolutions: [{ knowledgeId, statement }]
} as Inputs[1];

const matches = { matches: ["old-challenge", "new-support"].map(evidenceId => ({
    evidenceId, knowledgeId, matchStatus: "MATCHED",
    feedbackAction: evidenceId === "old-challenge" ? "CHALLENGE" : "STRENGTHEN",
    experimentId: evidenceId, executionPlanId: evidenceId, executionTaskId: evidenceId,
    stepId: evidenceId, targetEvidenceIds: ["balance-scope"], repository: "example/source"
})) } as Inputs[2];

function assess(verify?: Inputs[3]) {
    const assimilation = new ScientificEvidenceAssimilationEngine()
        .build("fixture", evolution, matches, verify);
    const reconciled = new ScientificKnowledgeEvidenceReconciliationEngine().build(evolution, assimilation);
    const revision = new ScientificBeliefRevisionEngine().build(reconciled);
    const authorization = new ScientificBeliefTransitionAuthorizationEngine().build(revision);
    return { assimilation, revision: revision.revisions[0], authorization: authorization.authorizations[0] };
}

test("verified new support remains reviewable beside an old operational challenge", () => {
    const result = assess(match => match.evidenceId === "new-support" &&
        match.knowledgeId === knowledgeId &&
        match.targetEvidenceIds.length === 1 && match.targetEvidenceIds[0] === "balance-scope"
        ? { acquisition: "trusted-synthetic-run", position: "receipt:0", scope: "balance-scope" }
        : null);
    assert.deepEqual(result.assimilation.assimilations.map(row => row.assimilated), [false, true]);
    assert.deepEqual(result.assimilation.states[0].contradictoryEvidenceIds, ["old-challenge"]);
    assert.deepEqual([result.revision.decision, result.revision.supportingEvidenceAdded,
        result.revision.contradictoryEvidenceAdded], ["REVIEW_SUPPORT", 1, 0]);
    assert.deepEqual([result.authorization.decision, result.authorization.confidenceMutationAuthorized,
        result.authorization.sourceIndependenceEstablished, result.authorization.statusMutationAuthorized],
        ["AUTHORIZED", false, false, false]);
});

test("unresolved evidence requests review without disabling independent question generation", () => {
    const result = assess();
    assert.equal(result.revision.decision, "DEFER");
    assert.equal(result.revision.requiresScientificReview, true);
    assert.equal(result.revision.requiresFurtherExperiment, true);
    assert.equal(result.authorization.decision, "NOT_AUTHORIZED");
    const questions = new ResearchQuestionsEngine().build(
        { theories: [{ theoryId: knowledgeId, title: statement, description: "Fixture" }] },
        { contradictions: [] }, { assessments: [] }
    );
    assert.equal(questions.questions.length, 1);
    assert.equal(new HypothesisRefinementEngine().build(questions).refinedHypotheses.length, 1);
});
