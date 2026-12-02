import assert from "node:assert/strict";
import { test } from "node:test";
import { KnowledgeConsolidationEngine } from "../laboratory/knowledge-consolidation/KnowledgeConsolidationEngine.js";
import { KnowledgeBuilder } from "../laboratory/research-knowledge/KnowledgeBuilder.js";
import { KnowledgeMergeEngine } from "../laboratory/research-knowledge/KnowledgeMergeEngine.js";
import { KnowledgeEvolutionEngine } from "../laboratory/incremental-knowledge/KnowledgeEvolutionEngine.js";
import { ScientificKnowledgeEvolutionEngine } from "../laboratory/scientific-knowledge-evolution/ScientificKnowledgeEvolutionEngine.js";
import { ScientificEvidenceAssimilationEngine } from "../laboratory/scientific-evidence-assimilation/ScientificEvidenceAssimilationEngine.js";
import { ScientificKnowledgeEvidenceReconciliationEngine } from "../laboratory/scientific-knowledge-evidence-reconciliation/ScientificKnowledgeEvidenceReconciliationEngine.js";
import { ScientificBeliefRevisionEngine } from "../laboratory/scientific-belief-revision/ScientificBeliefRevisionEngine.js";
import { ScientificBeliefTransitionAuthorizationEngine } from "../laboratory/scientific-belief-transition-authorization/ScientificBeliefTransitionAuthorizationEngine.js";

test("confidence at each former threshold remains exploratory", () => {
    const engine = new KnowledgeConsolidationEngine();
    const scores = [70, 85, 95, 100];
    const input = { assessments: scores.map(calculatedConfidence => ({
        statement: "Fixture", calculatedConfidence, independentSources: 5
    })) } as Parameters<typeof engine.build>[0];
    assert.deepEqual(engine.build(input).consolidations.map(item => [
        item.newStatus, item.confidenceAfter, item.action
    ]), scores.map(score => ["EMERGING", score, "RETAINED"]));
});

test("legacy builder and incremental merge preserve unsupported counts", () => {
    const builder = new KnowledgeBuilder();
    const learning = { knowledge: { statistics: [{
        relationKey: "A:RELATION:B", averageConfidence: 100, observations: 8
    }] } } as Parameters<typeof builder.build>[0];
    const validation = { validations: [{
        relation: "A:RELATION:B", validationOutcome: "UNSUPPORTED"
    }] } as Parameters<typeof builder.build>[1];
    const first = builder.build(learning, validation, undefined, "source-a");
    const second = builder.build(learning, validation, undefined, "source-b");
    assert.deepEqual([first.entries[0].status, first.entries[0].unsupported], ["EMERGING", 1]);
    const merged = new KnowledgeMergeEngine().merge([first, second]).knowledge;
    assert.deepEqual([merged.entries[0].status, merged.entries[0].unsupported], ["EMERGING", 2]);
    assert.equal(new KnowledgeEvolutionEngine().evolve(merged).knowledge.entries[0].status, "EMERGING");
    const countOnly = builder.build(learning, { validations: [] } as typeof validation);
    assert.equal(new KnowledgeEvolutionEngine().evolve(countOnly).knowledge.entries[0].status, "EMERGING");
    validation.validations[0].validationOutcome = "CONFIRMED";
    const confirmed = builder.build(learning, validation);
    assert.equal(confirmed.entries[0].status, "CANONICAL");
    assert.equal(new KnowledgeEvolutionEngine().evolve(confirmed).knowledge.entries[0].status, "CANONICAL");
});

test("evolution requires current supporting references and preserves counterevidence", () => {
    const engine = new ScientificKnowledgeEvolutionEngine();
    for (const legacy of ["CANONICAL", "ESTABLISHED", "SUPPORTED"]) {
        assert.equal(engine["resolveStatus"](legacy, "NOT_EVALUATED", false, "STRONG", 100, 5, 8), "EMERGING");
    }
    assert.equal(engine["resolveStatus"]("EMERGING", "VALIDATED", false, "STRONG", 100, 5, 8), "EMERGING");
    assert.equal(engine["resolveStatus"]("EMERGING", "VALIDATED", true, "STRONG", 100, 5, 8), "CANONICAL");
    assert.equal(engine["resolveStatus"]("EMERGING", "VALIDATED", true, undefined, 85, 3, 1), "ESTABLISHED");
    assert.equal(engine["resolveStatus"]("EMERGING", "REJECTED", false, undefined, 20, 0, 1), "REJECTED");
});

type Evolution = Parameters<ScientificEvidenceAssimilationEngine["build"]>[1];
type Matches = Parameters<ScientificEvidenceAssimilationEngine["build"]>[2];
const campaignId = "SIC-1C";
const knowledgeId = "CLAIM-1";

function reconcile(oldChallenge: boolean) {
    const state = {
        campaignId,
        states: [{ knowledgeId, contradictoryEvidenceIds: oldChallenge ? ["challenge"] : [] }],
        evolutions: [{ knowledgeId, statement: "Fixture" }]
    } as Evolution;
    const matches = {
        matches: (["support", "challenge"] as const).map(id => ({
            knowledgeId, evidenceId: id, matchStatus: "MATCHED",
            feedbackAction: id === "support" ? "STRENGTHEN" : "CHALLENGE",
            experimentId: id, executionPlanId: id, executionTaskId: id, stepId: id,
            repository: "example/source"
        }))
    } as Matches;
    // Controlled observations supplied by this fixture, independent of execution IDs.
    const [support, challenge] = matches.matches;
    const anchors = new Map([
        [support, { acquisition: "phase-1c-support-fixture", position: "assertion:0", scope: "constraint" }],
        ...(!oldChallenge ? [[challenge, {
            acquisition: "phase-1c-counterevidence-fixture", position: "assertion:0", scope: "constraint"
        }] as const] : [])
    ]);
    const assimilation = new ScientificEvidenceAssimilationEngine().build(
        campaignId, state, matches, match => anchors.get(match) ?? null
    );
    return new ScientificKnowledgeEvidenceReconciliationEngine().build(state, assimilation);
}

function review(result: Evolution) {
    const revision = new ScientificBeliefRevisionEngine().build(result);
    const authorization = new ScientificBeliefTransitionAuthorizationEngine().build(revision);
    return [revision.revisions[0], authorization.authorizations[0]] as const;
}

test("a duplicate challenge remains diagnostic and does not block new support", () => {
    const result = reconcile(true);
    assert.equal(result.evolutions[0].scientificEvidencePressure?.challenged, 1);
    assert.equal(result.evolutions[0].scientificReplicationPressure?.duplicates, 1);
    const [revision, authorization] = review(result);
    assert.deepEqual([
        revision.decision, revision.supportingEvidenceAdded, revision.contradictoryEvidenceAdded,
        authorization.decision, authorization.confidenceMutationAuthorized,
        authorization.sourceIndependenceEstablished, authorization.statusMutationAuthorized
    ], ["REVIEW_SUPPORT", 1, 0, "AUTHORIZED", false, false, false]);
});

test("new support and new challenge retain conflict", () => {
    const [revision, authorization] = review(reconcile(false));
    assert.deepEqual([
        revision.decision, revision.supportingEvidenceAdded,
        revision.contradictoryEvidenceAdded, authorization.decision
    ], ["REVIEW_CONFLICT", 1, 1, "INCONCLUSIVE"]);
});

test("old snapshots with diagnostic counters and missing arrays confer no authority", () => {
    const result = reconcile(true);
    const pressure = result.evolutions[0].scientificEvidencePressure!;
    Reflect.deleteProperty(pressure, "supportingEvidenceIds");
    Reflect.deleteProperty(pressure, "contradictoryEvidenceIds");
    const [revision, authorization] = review(result);
    assert.deepEqual([
        revision.supportingEvidenceAdded, revision.contradictoryEvidenceAdded, authorization.decision
    ], [0, 0, "NOT_AUTHORIZED"]);
});
