import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AutonomousExperimentDesignEngine } from "../laboratory/autonomous-experiment-design/AutonomousExperimentDesignEngine.js";

const root = process.argv[2];
assert(root);
const prefix = join(root, "experiments", "A");
const read = (dir: string, filename: string) => JSON.parse(readFileSync(join(dir, filename), "utf8"));
const prediction = read(prefix, "prediction.json");
const witness = read(prefix, "generic-balance-witness.json");
const { observationVerifier } = createRequire(import.meta.url)("./review-generic-balance-evm.cjs");
const verify = observationVerifier(prefix, join(root, "preregistered"),
    readFileSync(join(root, "trust", "A.sha256"), "utf8").trim(), prediction.binding);
const anchor = verify({ knowledgeId: prediction.binding.claim, targetEvidenceIds: [prediction.binding.scope] });
assert(anchor);
const participant = witness.participants.find((row: { id: string }) => row.id === prediction.binding.participant);
const caseRow = participant.cases.find((row: { id: string }) => row.id === prediction.binding.step);
const actual = { expected: prediction.expected, observed: caseRow.simulation, verified: true };
const engine = new AutonomousExperimentDesignEngine();
const real = engine.selectDiscriminatingControl({ observation: actual, explanations: [], executableControls: [] });
assert.equal(real.reason, "NO_VERIFIED_DISCREPANCY");

const observation = { ...actual, expected: "SYNTHETIC_ALTERNATIVE_OUTCOME" };
const explanations = [
    { id: "synthetic-1", predictions: { CAP_A: "A", CAP_B: "X" } },
    { id: "synthetic-2", predictions: { CAP_A: "B", CAP_B: "Y" } }
];
const choice = { observation, explanations, executableControls: ["CAP_A", "CAP_B"] };
const selected = engine.selectDiscriminatingControl(choice);
assert.equal(selected.control, "CAP_A");
assert.equal(engine.selectDiscriminatingControl({ ...choice, observation: actual }).status, "INCONCLUSIVE");
assert.equal(engine.selectDiscriminatingControl({ ...choice,
    observation: { ...observation, observed: observation.expected } }).status, "INCONCLUSIVE");
assert.equal(engine.selectDiscriminatingControl({ ...choice,
    observation: { ...observation, verified: false } }).status, "INCONCLUSIVE");
assert.equal(engine.selectDiscriminatingControl({ ...choice, explanations: [explanations[0]] }).status, "INCONCLUSIVE");
assert.equal(engine.selectDiscriminatingControl({ ...choice,
    explanations: [{ ...explanations[0], predictions: { CAP_A: "B", CAP_B: "Y" } }, explanations[1]]
}).status, "INCONCLUSIVE");
assert.equal(engine.selectDiscriminatingControl({ ...choice, executableControls: ["CAP_B"] }).control, "CAP_B");
assert.equal(engine.selectDiscriminatingControl({ ...choice, executableControls: [] }).status, "INCONCLUSIVE");
console.log(JSON.stringify({ actual, anchor, real, controls: "Synthetic causal mutations passed", selected }, null, 2));
