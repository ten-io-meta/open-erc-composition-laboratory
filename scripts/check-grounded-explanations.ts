import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ResearchQuestionsEngine } from "../laboratory/research-questions/ResearchQuestionsEngine.js";
import { HypothesisRefinementEngine } from "../laboratory/hypothesis-refinement/HypothesisRefinementEngine.js";
import type { SourceBehavior } from "../laboratory/hypothesis-refinement/HypothesisRefinementEngine.js";
import { AutonomousExperimentDesignEngine } from "../laboratory/autonomous-experiment-design/AutonomousExperimentDesignEngine.js";

const archive = process.env.OECL_BALANCE_EXPLANATION_ARCHIVE;
const dependency = process.env.OECL_BALANCE_DEPENDENCY;
assert(archive && dependency);
const require = createRequire(import.meta.url);
const { observationVerifier, operationClaim } = require("./review-generic-balance-evm.cjs");
const { constantBooleanBehavior } = require("../laboratory/scientific-open-source-worker/GenericHypothesisPlanner.cjs");
const sample = { nodeType: "FunctionDefinition", kind: "function", implemented: true, name: "sample",
    parameters: { parameters: [] }, modifiers: [],
    body: { statements: [{ nodeType: "Return", src: "1:2:0",
        expression: { nodeType: "Literal", kind: "bool", value: "true" } }] } };
const sampleAbi = [{ type: "function", name: "sample", stateMutability: "view", inputs: [], outputs: [{ type: "bool" }] }];
const astFor = (fn: unknown) => ({ nodes: [{ nodeType: "ContractDefinition", name: "Sample", nodes: [fn] }] });
assert.equal(constantBooleanBehavior(sampleAbi, astFor(sample), "Sample", "sample()").value, true);
assert.equal(constantBooleanBehavior(sampleAbi, astFor({ ...sample, modifiers: [{}] }), "Sample", "sample()"), null);
const runner = fileURLToPath(new URL("../laboratory/scientific-open-source-worker/run-generic-balance-evm.cjs", import.meta.url));
const read = (dir: string, file: string) => JSON.parse(readFileSync(join(dir, file), "utf8"));
const dir = join(archive, "adversarial");
const plan = read(dir, "generic-balance-plan.json");
const witness = read(dir, "generic-balance-witness.json");
const prediction = read(dir, "prediction.json");
const pin = readFileSync(join(archive, "trust", "adversarial.sha256"), "utf8").trim();
const raw = execFileSync(process.execPath, [runner, "analyze", "ERC-20", "ERC-20-BURNABLE",
    dependency, dir, prediction.binding.step, plan.fixtureMode], { encoding: "utf8" });
const facts = JSON.parse(raw.trim().split("\n").at(-1)!);
const refiner = new HypothesisRefinementEngine();
const designer = new AutonomousExperimentDesignEngine();
assert.equal(facts.length, 2);
const cases = [];
for (const [index, participant] of plan.selected.entries()) {
    const { step, claim } = prediction.binding;
    assert.equal(operationClaim(step, plan.selected[0].hypothesisId), claim);
    const scope = JSON.stringify(["GENERIC_BALANCE_LOCAL_FIXTURE_V1", plan.planSha256, participant.id, step]);
    const binding = { claim: operationClaim(step, participant.hypothesisId), participant: participant.id, step, scope };
    const verifier = observationVerifier(dir, dir, pin, binding);
    const anchor = verifier({ knowledgeId: binding.claim, targetEvidenceIds: [scope] });
    assert(anchor);
    const measurement = witness.participants[index].cases.at(-1);
    const observation = { verified: true, id: JSON.stringify([anchor.acquisition, anchor.position]),
        scope, expected: prediction.expected, observed: measurement.simulation };
    const questions = new ResearchQuestionsEngine().build({}, { contradictions: [{
        contradictionId: observation.id, subject: step, relationA: observation.expected,
        relationB: observation.observed, object: scope, severity: "MEDIUM"
    }] }, {});
    const fact = facts.find((row: { participant: string }) => row.participant === participant.id);
    assert.equal(fact.planSha256, plan.planSha256);
    assert.equal(fact.sourceSha256, plan.capabilities[index].fixtureSourceSha256);
    assert.equal(fact.bytecodeSha256, plan.capabilities[index].creationBytecodeSha256);
    assert.equal(fact.control, step);
    const evidence: SourceBehavior = {
        scope, control: fact.control, signature: fact.signature, mechanism: fact.mechanism,
        outcome: fact.value ? "ETH_CALL_RETURN_TRUE" : "ETH_CALL_RETURN_FALSE",
        source: { sha256: fact.sourceSha256, unit: fact.sourceUnit, location: fact.location }
    };
    const [hypothesis] = refiner.build(questions, new Map([
        [questions.questions[0].questionId, { observation, sourceBehaviors: [evidence] }]
    ])).refinedHypotheses;
    const explanations = hypothesis.explanations!;
    assert(explanations);
    assert.equal(explanations.length, 1);
    assert.equal(explanations[0].predictions[step], observation.observed);
    assert.equal(refiner.explainDiscrepancy(hypothesis, observation, []).length, 0);
    assert.equal(refiner.explainDiscrepancy(hypothesis, observation, [evidence, evidence]).length, 1);
    assert.equal(refiner.explainDiscrepancy(hypothesis, observation, [{ ...evidence, scope: "OTHER" }]).length, 0);
    const selection = designer.selectDiscriminatingControl({ observation, explanations, executableControls: [step] });
    assert.equal(selection.reason, "TWO_DISTINCT_EXPLANATIONS_REQUIRED");
    const synthetic = [
        { id: "A", predictions: { [step]: "A" } }, { id: "B", predictions: { [step]: "B" } }
    ];
    assert.equal(designer.selectDiscriminatingControl({ observation, explanations: synthetic,
        executableControls: ["CONTROL_OUT_OF_SCOPE"] }).status, "INCONCLUSIVE");
    assert.equal(designer.selectDiscriminatingControl({ observation, explanations: [
        synthetic[0], { id: "distinct-id", predictions: synthetic[0].predictions }
    ], executableControls: [step] }).status, "INCONCLUSIVE");
    assert.equal(designer.reviewDiscriminatingResult(["A", "B"], { verified: false, inScope: true }).status,
        "INCONCLUSIVE");
    assert.equal(designer.reviewDiscriminatingResult(["A", "B"], { verified: true, inScope: true, outcome: "C" }).status,
        "BOTH_PREDICTIONS_CHALLENGED");
    cases.push({ participant: participant.id, observation, hypothesis, explanations, selection });
}
console.log(JSON.stringify({ cases, controls: "PASS" }, null, 2));
