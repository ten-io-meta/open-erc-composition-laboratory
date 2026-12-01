import assert from "node:assert/strict";
import { test } from "node:test";
import { KnowledgeConsolidationEngine } from "../laboratory/knowledge-consolidation/KnowledgeConsolidationEngine.js";
import { KnowledgeMergeEngine } from "../laboratory/research-knowledge/KnowledgeMergeEngine.js";
import { KnowledgeEvolutionEngine } from "../laboratory/incremental-knowledge/KnowledgeEvolutionEngine.js";
import { ScientificKnowledgeEvolutionEngine } from "../laboratory/scientific-knowledge-evolution/ScientificKnowledgeEvolutionEngine.js";
import { ScientificValidationEngine } from "../laboratory/scientific-validation/ScientificValidationEngine.js";
import { ScientificEvidenceAssimilationEngine } from "../laboratory/scientific-evidence-assimilation/ScientificEvidenceAssimilationEngine.js";
import { ScientificKnowledgeEvidenceReconciliationEngine } from "../laboratory/scientific-knowledge-evidence-reconciliation/ScientificKnowledgeEvidenceReconciliationEngine.js";
import { ScientificBeliefRevisionEngine } from "../laboratory/scientific-belief-revision/ScientificBeliefRevisionEngine.js";
import { ScientificBeliefTransitionAuthorizationEngine } from "../laboratory/scientific-belief-transition-authorization/ScientificBeliefTransitionAuthorizationEngine.js";

const statement = "A appears to constrain B across fixtures";
const relation = "A:CONSTRAINS:B";
type EvolutionInputs = Parameters<ScientificKnowledgeEvolutionEngine["build"]>;

function evolve(
    campaign: string, status?: "VALIDATED" | "CHALLENGED" | "INCONCLUSIVE",
    previous?: EvolutionInputs[4], support: string[] = [], confidence = 85, sources = 3
) {
    const consolidation = new KnowledgeConsolidationEngine().build({
        assessments: [{
            statement, calculatedConfidence: confidence, independentSources: sources,
            sourceConclusionId: "conclusion", sourcePatternId: "pattern",
            sourcePatternRelation: relation
        }]
    } as Parameters<KnowledgeConsolidationEngine["build"]>[0]);
    const validation = { validations: status ? [{
        theoryTitle: statement, sourcePatternRelation: relation, status,
        supportingEvidenceIds: support,
        contradictoryEvidenceIds: status === "CHALLENGED" ? ["counter"] : [],
        contradictoryEvidence: status === "CHALLENGED" ? 1 : 0
    }] : [] } as EvolutionInputs[2];
    const result = new ScientificKnowledgeEvolutionEngine()
        .build(campaign, consolidation, validation, { consensus: [] } as EvolutionInputs[3], previous);
    assert.deepEqual(result.errors, []);
    assert.equal(result.states.length, 1);
    return result;
}

test("public evolution does not widen the prior SUPPORTED thresholds", () => {
    for (const [confidence, sources] of [[74, 1], [74, 2], [75, 1]]) {
        assert.equal(evolve("low", "VALIDATED", undefined, ["edge"], confidence, sources).states[0].status, "EMERGING");
    }
    assert.equal(evolve("threshold", "VALIDATED", undefined, ["edge"], 75, 2).states[0].status, "SUPPORTED");
});

test("normal validator with insufficient independence remains inconclusive", () => {
    type Inputs = Parameters<ScientificValidationEngine["build"]>;
    const result = new ScientificValidationEngine().build(
        { theories: [{ theoryId: "theory", title: statement, supportingEdges: ["edge"], confidence: 74 }] } as Inputs[0],
        { edges: [{ edgeId: "edge", from: "A", to: "B", relation: "CONSTRAINS", sources: ["one"] }] } as Inputs[1],
        { contradictions: [] } as Inputs[2]
    );
    assert.equal(result.validations[0].status, "INCONCLUSIVE");
    assert.deepEqual(result.validations[0].supportingEvidenceIds, ["edge"]);
});

test("campaigns preserve historical support without authenticating it again", () => {
    const graph = new Map([["edge", { statement }]]);
    const first = evolve("first", "VALIDATED", undefined, ["edge"]);
    assert.equal(first.states[0].status, "ESTABLISHED");
    assert.equal(graph.get(first.states[0].supportingEvidenceIds[0])?.statement, statement);
    const deferred = evolve("second", undefined, first);
    assert.equal(deferred.states[0].status, "ESTABLISHED");
    assert.equal(deferred.states[0].validationStatus, "NOT_EVALUATED");
    assert.deepEqual(deferred.states[0].supportingEvidenceIds, ["edge"]);
    assert.ok(deferred.states[0].statusHistory.includes("ESTABLISHED"));
    assert.equal(deferred.evolutions[0].previousStatus, "ESTABLISHED");
    assert.equal(deferred.evolutions[0].evolutionType, "UNCHANGED");
    assert.match(deferred.evolutions[0].explanation, /not been reverified/);
    assert.equal(deferred.states[0].lastDegradationAt, first.states[0].lastDegradationAt);

    const unresolved = evolve("second", "INCONCLUSIVE", {
        ...first, states: [{ ...first.states[0], supportingEvidenceIds: ["unresolved"] }]
    });
    assert.equal(graph.has(unresolved.states[0].supportingEvidenceIds[0]), false);
    assert.equal(unresolved.states[0].validationStatus, "INCONCLUSIVE");
    assert.equal(unresolved.states[0].status, "ESTABLISHED");
    assert.equal(unresolved.evolutions[0].evolutionType, "UNCHANGED");

    const renewed = evolve("third", "VALIDATED", deferred, ["new-edge"]);
    assert.equal(renewed.states[0].status, "ESTABLISHED");
    assert.deepEqual(renewed.states[0].supportingEvidenceIds, ["edge", "new-edge"]);
    const challenged = evolve("fourth", "CHALLENGED", renewed);
    assert.equal(challenged.states[0].status, "CHALLENGED");
    assert.deepEqual(challenged.states[0].contradictoryEvidenceIds, ["counter"]);
    assert.deepEqual(challenged.states[0].supportingEvidenceIds, ["edge", "new-edge"]);
});

test("unsupported counts do not outvote positive confirmation", () => {
    type Bases = Parameters<KnowledgeMergeEngine["merge"]>[0];
    const bases = ["confirmed", "unsupported"].map((sourceId, index) => ({
        processedSources: [sourceId],
        entries: [{
            entryId: sourceId, sourceId, relation, generatedBy: "LEARNING",
            status: "EMERGING", observations: index ? 20 : 1, averageConfidence: 85,
            evidence: [], confirmed: index ? 0 : 1, unsupported: index ? 20 : 0, partial: 0
        }]
    })) as Bases;
    const merged = new KnowledgeMergeEngine().merge(bases).knowledge;
    assert.deepEqual(merged.entries.map(e => [e.status, e.confirmed, e.unsupported]), [["SUPPORTED", 1, 20]]);
    const evolved = new KnowledgeEvolutionEngine().evolve(merged).knowledge;
    assert.deepEqual(evolved.entries.map(e => [e.status, e.confirmed, e.unsupported]), [["VALIDATED", 1, 20]]);
});

test("duplicate support remains diagnostic while the challenge is authorized", () => {
    type Inputs = Parameters<ScientificEvidenceAssimilationEngine["build"]>;
    const campaign = "review";
    const state = evolve(campaign, "VALIDATED", undefined, ["old"]);
    state.states[0].contradictoryEvidenceIds = ["historical-counter"];
    const knowledgeId = state.states[0].knowledgeId;
    const matches = { matches: ["old", "new"].map((id, index) => ({
        knowledgeId, evidenceId: id, experimentId: id, executionPlanId: id,
        executionTaskId: id, stepId: id, matchStatus: "MATCHED",
        feedbackAction: index ? "CHALLENGE" : "STRENGTHEN"
    })) } as Inputs[2];
    // The historical row stays unbound. The controlled counterevidence has its own fixture anchor.
    const counterevidence = matches.matches[1];
    const assimilation = new ScientificEvidenceAssimilationEngine().build(
        campaign, state, matches, match => match === counterevidence
            ? { acquisition: "phase-1e-counterevidence-fixture", position: "assertion:0", scope: relation }
            : null
    );
    const reconciliation = new ScientificKnowledgeEvidenceReconciliationEngine().build(state, assimilation);
    const revision = new ScientificBeliefRevisionEngine().build(reconciliation);
    const decision = new ScientificBeliefTransitionAuthorizationEngine().build(revision).authorizations[0];
    assert.deepEqual(assimilation.assimilations.map(item => item.assimilated), [false, true]);
    assert.deepEqual(assimilation.states[0].contradictoryEvidenceIds, ["historical-counter", "new"]);
    assert.equal(reconciliation.evolutions[0].scientificReplicationPressure?.duplicates, 1);
    assert.deepEqual(revision.revisions.map(item => [
        item.decision, item.supportingEvidenceAdded, item.contradictoryEvidenceAdded
    ]), [["REVIEW_CHALLENGE", 0, 1]]);
    assert.deepEqual([
        decision.decision, decision.confidenceMutationAuthorized, decision.statusMutationAuthorized
    ], ["AUTHORIZED", false, false]);
});
