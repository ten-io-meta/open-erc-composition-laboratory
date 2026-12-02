import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { ResearchQuestionsEngine } from "../laboratory/research-questions/ResearchQuestionsEngine.js";
import { HypothesisRefinementEngine } from "../laboratory/hypothesis-refinement/HypothesisRefinementEngine.js";
import { AutonomousExperimentDesignEngine } from "../laboratory/autonomous-experiment-design/AutonomousExperimentDesignEngine.js";
import type { ContradictionResult } from "../laboratory/contradiction-engine/ContradictionResult.js";
import { evaluatePrediction } from "./run-generic-balance-cycle.js";

const [dir] = process.argv.slice(2);
assert(dir);
const { observationVerifier } = createRequire(import.meta.url)("./review-generic-balance-evm.cjs");
const read = (...path: string[]) => JSON.parse(readFileSync(join(dir, ...path), "utf8"));
const prediction = read("experiments", "A", "prediction.json");
const summary = read("summary.json");
const stage = join(dir, "experiments", "A");
observationVerifier(stage, join(dir, "preregistered"),
    readFileSync(join(dir, "trust", "A.sha256"), "utf8").trim(), prediction.binding);
const witness = read("experiments", "A", "generic-balance-witness.json");
const observed = witness.participants.find((p: { id: string }) => p.id === prediction.binding.participant)
    .cases.find((c: { id: string }) => c.id === prediction.binding.step).simulation;
// Counterfactual: use the outcome entailed by the original claim as a prediction.
const interpretation = evaluatePrediction(prediction.claimOutcome, prediction.claimOutcome, observed);
assert.equal(interpretation.predictionConfirmed, false);
const contradictions: ContradictionResult = {
    generatedAt: new Date().toISOString(), errors: [], statistics: { total: 1, high: 0, medium: 1, low: 0 },
    contradictions: [{
        contradictionId: summary.first.row.evidenceId, subject: prediction.binding.step,
        relationA: prediction.claimOutcome, relationB: observed, object: prediction.binding.scope,
        supportingSources: [], confidence: 0, severity: "MEDIUM"
    }]
};
const questions = new ResearchQuestionsEngine().build({}, contradictions, {});
const refinement = new HypothesisRefinementEngine().build(questions);
const designer = new AutonomousExperimentDesignEngine();
type Inputs = Parameters<typeof designer.build>;
const design = designer.build({} as Inputs[0], {} as Inputs[1], contradictions,
    {} as Inputs[3], {} as Inputs[4], {}, {});
assert.deepEqual(design.errors, []);
assert.equal(refinement.refinedHypotheses[0].action, "SPLIT");
assert.equal(design.experiments[0].targetId, summary.first.row.evidenceId);
assert.equal(design.experiments[0].recommendedExecutableTargets?.length ?? 0, 0);
console.log(JSON.stringify({ counterfactual: true, interpretation,
    questions, refinement, design, dispatch: "NO_STRUCTURED_DISCRIMINATING_TARGET" }, null, 2));
