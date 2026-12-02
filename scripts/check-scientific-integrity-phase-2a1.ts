import assert from "node:assert/strict";
import { test } from "node:test";
import {
    ScientificEvidenceAssimilationEngine,
    type ScientificObservationVerifier
} from "../laboratory/scientific-evidence-assimilation/ScientificEvidenceAssimilationEngine.js";
import { ScientificKnowledgeEvidenceReconciliationEngine } from "../laboratory/scientific-knowledge-evidence-reconciliation/ScientificKnowledgeEvidenceReconciliationEngine.js";
import { ScientificBeliefRevisionEngine } from "../laboratory/scientific-belief-revision/ScientificBeliefRevisionEngine.js";
import { ScientificBeliefTransitionAuthorizationEngine } from "../laboratory/scientific-belief-transition-authorization/ScientificBeliefTransitionAuthorizationEngine.js";

type Inputs = Parameters<ScientificEvidenceAssimilationEngine["build"]>;
type Match = Inputs[2]["matches"][number];
type State = Inputs[1]["states"][number];

const claim = "claim";
const scopeRef = "balance-fixture";
const state = { knowledgeId: claim, confidence: 72, independentSources: 1, status: "SUPPORTED" } as State;

function match(evidenceId: string, action: Match["feedbackAction"] = "STRENGTHEN") {
    return {
        evidenceId, knowledgeId: claim, matchStatus: "MATCHED", feedbackAction: action,
        experimentId: evidenceId, executionPlanId: evidenceId, executionTaskId: evidenceId,
        stepId: evidenceId, targetEvidenceIds: [scopeRef], repository: "example/source"
    } as Match;
}

function verifier(acquisition: string): ScientificObservationVerifier {
    // Trusted synthetic binding, independent of administrative IDs.
    return item => item.knowledgeId === claim &&
        item.targetEvidenceIds.length === 1 && item.targetEvidenceIds[0] === scopeRef
        ? { acquisition, position: "receipt:0", scope: scopeRef }
        : null;
}

function run(matches: Match[], previous = state, verify?: ScientificObservationVerifier) {
    const evolution = {
        states: [previous], evolutions: [{ knowledgeId: previous.knowledgeId, statement: "Fixture" }]
    } as Inputs[1];
    const assimilation = new ScientificEvidenceAssimilationEngine().build(
        "fixture", evolution, { matches } as Inputs[2], verify
    );
    const reconciled = new ScientificKnowledgeEvidenceReconciliationEngine().build(evolution, assimilation);
    const revision = new ScientificBeliefRevisionEngine().build(reconciled);
    const authorization = new ScientificBeliefTransitionAuthorizationEngine().build(revision);
    for (const result of [assimilation, reconciled, revision, authorization]) {
        assert.deepEqual(result.errors ?? [], []);
    }
    return {
        row: assimilation.assimilations[0], state: assimilation.states[0],
        evolution: reconciled.evolutions[0], revision: revision.revisions[0],
        authorization: authorization.authorizations[0]
    };
}

test("unresolved evidence remains exploratory and cannot authorize a direction", () => {
    const result = run([{ ...match("declared"), observationDigest: "self-declared" }]);
    assert.equal(result.row.observationIdentityStatus, "UNRESOLVED");
    assert.equal(result.row.assimilated, false);
    assert.deepEqual(result.state.supportingEvidenceIds, []);
    assert.equal(result.revision.newlyAssimilatedEvidence, 0);
    assert.equal(result.revision.supportingEvidenceAdded, 0);
    assert.equal(result.revision.decision, "DEFER");
    assert.equal(result.authorization.decision, "NOT_AUTHORIZED");
});

test("verified support advances review while aliases and reinterpretation add no primary evidence", () => {
    const first = run([match("first")], state, verifier("run-A"));
    assert.equal(first.authorization.decision, "AUTHORIZED");
    assert.deepEqual([
        first.state.confidence, first.state.independentSources, first.state.status,
        first.authorization.confidenceMutationAuthorized,
        first.authorization.sourceIndependenceEstablished, first.authorization.statusMutationAuthorized
    ], [72, 1, "SUPPORTED", false, false, false]);
    const reloaded = JSON.parse(JSON.stringify(first.state)) as State;
    const alias = run([match("alias")], reloaded, verifier("run-A"));
    assert.equal(alias.row.replicationClassification, "DUPLICATE");
    assert.equal(alias.revision.newlyAssimilatedEvidence, 0);
    const changed = run([match("alternate", "CHALLENGE")], reloaded, verifier("run-A"));
    assert.equal(changed.row.reinterpretation, true);
    assert.equal(changed.row.assimilated, false);
    assert.deepEqual(changed.evolution.scientificEvidencePressure?.observationReviewEvidenceIds, ["alternate"]);
    assert.equal(changed.revision.decision, "DEFER");
    assert.equal(changed.revision.requiresScientificReview, true);
    assert.equal(changed.revision.contradictoryEvidenceAdded, 0);
    assert.equal(changed.authorization.decision, "NOT_AUTHORIZED");
});

test("incorrect claim and scope are held by the verifier", () => {
    const wrongScope = run([{ ...match("wrong"), targetEvidenceIds: ["other"] }], state, verifier("run-A"));
    const wrongClaim = run([{ ...match("wrong"), knowledgeId: "other" }],
        { ...state, knowledgeId: "other" }, verifier("run-A"));
    for (const result of [wrongScope, wrongClaim]) {
        assert.equal(result.row.assimilated, false);
        assert.equal(result.row.observationIdentityStatus, "UNRESOLVED");
        assert.equal(result.authorization.decision, "NOT_AUTHORIZED");
    }
});

test("a reused administrative ID is held without merging distinct acquisitions", () => {
    const first = run([match("same-id")], state, verifier("run-A"));
    const conflict = run([match("same-id")], first.state, verifier("run-B"));
    assert.notEqual(conflict.row.observationIdentity, first.row.observationIdentity);
    assert.equal(conflict.row.replicationClassification, "NOT_APPLICABLE");
    assert.match(conflict.row.explanation, /already registered without a binding/);
    assert.equal(conflict.row.assimilated, false);
    assert.equal(conflict.authorization.decision, "NOT_AUTHORIZED");
    const corrected = run([match("distinct-id")], conflict.state, verifier("run-B"));
    assert.equal(corrected.row.assimilated, true);
    assert.equal(corrected.revision.supportingEvidenceAdded, 1);
});

test("historical IDs are preserved and not silently rebound to verified identities", () => {
    const historical = { ...state, supportingEvidenceIds: ["old"] };
    const unbound = run([match("old")], historical, verifier("run-A"));
    assert.deepEqual(unbound.state.supportingEvidenceIds, ["old"]);
    assert.deepEqual(unbound.state.supportingEvidenceIdentities, []);
    assert.equal(unbound.authorization.decision, "NOT_AUTHORIZED");
    const newObservation = run([match("new")], historical, verifier("run-B"));
    assert.deepEqual(newObservation.state.supportingEvidenceIds, ["old", "new"]);
    assert.equal(newObservation.state.supportingEvidenceIdentities.length, 1);
    assert.equal(newObservation.authorization.decision, "AUTHORIZED");
});

test("verified new challenge remains authorized beside recognized historical duplicate", () => {
    const historical = { ...state, supportingEvidenceIds: ["old"] };
    const verify = verifier("run-B");
    const result = run([match("old"), match("new", "CHALLENGE")], historical,
        item => item.evidenceId === "old" ? null : verify(item));
    assert.equal(result.row.replicationClassification, "DUPLICATE");
    assert.equal(result.revision.supportingEvidenceAdded, 0);
    assert.equal(result.revision.contradictoryEvidenceAdded, 1);
    assert.equal(result.authorization.decision, "AUTHORIZED");
});

test("two distinct verified observations with opposing interpretations remain a conflict", () => {
    const result = run([match("support"), match("challenge", "CHALLENGE")], state,
        item => verifier("run-" + item.evidenceId)(item));
    assert.equal(result.revision.supportingEvidenceAdded, 1);
    assert.equal(result.revision.contradictoryEvidenceAdded, 1);
    assert.equal(result.revision.decision, "REVIEW_CONFLICT");
    assert.equal(result.authorization.decision, "INCONCLUSIVE");
});
