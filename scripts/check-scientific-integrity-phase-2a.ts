import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import {
    ScientificEvidenceAssimilationEngine,
    type ScientificObservationVerifier
} from "../laboratory/scientific-evidence-assimilation/ScientificEvidenceAssimilationEngine.js";

type Inputs = Parameters<ScientificEvidenceAssimilationEngine["build"]>;
type State = Inputs[1]["states"][number];
type Match = Inputs[2]["matches"][number];

const digest = (bytes: string) => createHash("sha256").update(bytes).digest("hex");

function state(knowledgeId = "claim") {
    return { knowledgeId, confidence: 72, independentSources: 1, status: "SUPPORTED" } as State;
}

function match(evidenceId: string, knowledgeId = "claim", feedbackAction: Match["feedbackAction"] = "STRENGTHEN") {
    return {
        evidenceId, knowledgeId, feedbackAction, matchStatus: "MATCHED",
        experimentId: "experiment-" + evidenceId, executionPlanId: "plan-" + evidenceId,
        executionTaskId: "task-" + evidenceId, stepId: "step-" + evidenceId, repository: "example/source"
    } as Match;
}

function fixtureVerifier() {
    // The fixture registry plays the role of a trusted acquisition manifest.
    // Equal values and packaging digests are deliberately allowed across acquisitions.
    const events = [{ position: "zero", value: 7 }, { position: "one", value: 7 }];
    const bytes = JSON.stringify(events);
    const pretty = JSON.stringify(events, null, 2);
    const entries = new Map<string, {
        bytes: string; expectedDigest: string; acquisition: string; position: string;
    }>();
    function register(id: string, acquisition: string, position = "zero", artifact = bytes) {
        entries.set(id, { bytes: artifact, expectedDigest: digest(artifact), acquisition, position });
    }
    register("original", "execution-A");
    register("alias", "execution-A");
    register("repacked", "execution-A", "zero", pretty);
    register("later", "execution-A");
    register("alternate", "execution-A");
    register("separate-run", "execution-B");
    register("separate-position", "execution-A", "one");
    register("tampered", "execution-A");
    entries.get("tampered")!.bytes = bytes.replace("7", "8");
    const verify: ScientificObservationVerifier = item => {
        const record = entries.get(item.evidenceId);
        if (!record || digest(record.bytes) !== record.expectedDigest) return null;
        const observations: typeof events = JSON.parse(record.bytes);
        if (!observations.some(event => event.position === record.position)) return null;
        return { acquisition: record.acquisition, position: record.position, scope: "fixture-scope" };
    };
    return verify;
}

function assimilate(matches: Match[], states = [state()], verify?: ScientificObservationVerifier, campaign = "first") {
    const result = new ScientificEvidenceAssimilationEngine().build(
        campaign, { states } as Inputs[1], { matches } as Inputs[2], verify
    );
    assert.deepEqual(result.errors, []);
    return result;
}

test("aliases, packaging and cross-campaign imports preserve one primary observation", () => {
    const verify = fixtureVerifier();
    const first = assimilate([match("original"), match("alias"), match("repacked")], [state()], verify);
    assert.deepEqual(first.assimilations.map(item => item.assimilated), [true, false, false]);
    assert.equal(new Set(first.assimilations.map(item => item.observationIdentity)).size, 1);
    assert.deepEqual(first.assimilations.map(item => item.evidenceId), ["original", "alias", "repacked"]);
    const reloaded = JSON.parse(JSON.stringify(first.states)) as State[];
    const later = assimilate([match("later")], reloaded, verify, "second");
    assert.equal(later.assimilations[0].replicationClassification, "DUPLICATE");
    assert.equal(later.assimilations[0].assimilated, false);
    const missingVerifier = assimilate([match("later")], reloaded, undefined, "third");
    assert.equal(missingVerifier.assimilations[0].assimilated, false);
});

test("identical results in different runs and positions remain distinct without granting authority", () => {
    const result = assimilate(["original", "separate-run", "separate-position"].map(id => match(id)),
        [state()], fixtureVerifier());
    assert.deepEqual(result.assimilations.map(item => item.assimilated), [true, true, true]);
    assert.equal(new Set(result.assimilations.map(item => item.observationIdentity)).size, 3);
    assert.equal(result.assimilations[1].replicationClassification, "SAME_REPOSITORY_REPLICATION");
    assert.deepEqual(result.states.map(s => [s.confidence, s.independentSources, s.status]), [[72, 1, "SUPPORTED"]]);
});

test("alternate polarity is recorded and distinct claims can cite the same event", () => {
    const result = assimilate([
        match("original"), match("alternate", "claim", "CHALLENGE"), match("alias", "another")
    ], [state(), state("another")], fixtureVerifier());
    assert.deepEqual(result.assimilations.map(item => [item.assimilated, item.reinterpretation]),
        [[true, false], [false, true], [true, false]]);
    assert.equal(new Set(result.assimilations.map(item => item.observationIdentity)).size, 1);
    assert.equal(result.assimilations[1].action, "CHALLENGE");
    assert.equal(result.statistics.contradictoryEvidenceAdded, 0);
});

test("tampering and self-declared digests fail verified admission", () => {
    const declared = { ...match("declared"), observationDigest: digest("claimed") };
    const result = assimilate([match("tampered"), declared], [state()], fixtureVerifier());
    assert.deepEqual(result.assimilations.map(item => [item.assimilated, item.observationIdentityStatus]),
        [[false, "UNRESOLVED"], [false, "UNRESOLVED"]]);
    assert.equal(result.statistics.supportingEvidenceAdded, 0);
});

test("historical operational evidence is retained without authenticating it", () => {
    const historical = { ...state(), supportingEvidenceIds: ["old"] };
    const result = assimilate([match("old")], [historical]);
    assert.equal(result.assimilations[0].observationIdentityStatus, "UNRESOLVED");
    assert.equal(result.assimilations[0].assimilated, false);
    assert.deepEqual(result.states[0].supportingEvidenceIds, ["old"]);
    assert.deepEqual(result.states[0].supportingEvidenceIdentities, []);
});

test("observation identity remains stable across verified scopes", () => {
    const verify = fixtureVerifier();
    const result = assimilate([match("original"), match("alias")], [state()], item => {
        const anchor = verify(item);
        return anchor && { ...anchor, scope: item.evidenceId === "alias" ? "other-scope" : anchor.scope };
    });
    assert.deepEqual(result.assimilations.map(item => item.assimilated), [true, true]);
    assert.equal(result.assimilations[0].observationIdentity, result.assimilations[1].observationIdentity);
});
