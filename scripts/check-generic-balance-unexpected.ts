import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ResearchQuestionsEngine } from "../laboratory/research-questions/ResearchQuestionsEngine.js";
import { HypothesisRefinementEngine } from "../laboratory/hypothesis-refinement/HypothesisRefinementEngine.js";
import { AutonomousExperimentDesignEngine } from "../laboratory/autonomous-experiment-design/AutonomousExperimentDesignEngine.js";

const require = createRequire(import.meta.url);
const { observationVerifier, operationClaim } = require("./review-generic-balance-evm.cjs");
const { ADVERSARIAL_FIXTURE } = require("../laboratory/scientific-open-source-worker/GenericBalanceEvmProtocol.cjs");
const runner = fileURLToPath(new URL("../laboratory/scientific-open-source-worker/run-generic-balance-evm.cjs", import.meta.url));
const dependency = process.env.OECL_BALANCE_DEPENDENCY;
const requestedOutput = process.env.OECL_BALANCE_UNEXPECTED_OUTPUT;
assert(dependency, "OECL_BALANCE_DEPENDENCY_REQUIRED");
const output = requestedOutput ? resolve(requestedOutput) : mkdtempSync(join(tmpdir(), "oecl-unexpected-"));
if (requestedOutput) mkdirSync(output);
const trust = join(output, "trust");
mkdirSync(trust);
const name = (x: string) => "generic-balance-" + x + ".json";
const read = (dir: string, x: string) => JSON.parse(readFileSync(join(dir, name(x)), "utf8"));
const hash = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const step = "NO_ALLOWANCE_FROM";
function run(label: string, fixtureMode?: string) {
    const dir = join(output, label);
    mkdirSync(dir);
    const invoke = (mode: string) => execFileSync(process.execPath, [runner, mode, "ERC-20", "ERC-20-BURNABLE",
        dependency!, dir, step, ...(fixtureMode ? [fixtureMode] : [])], {
        env: { ...process.env, HARDHAT_NETWORK: "hardhat", OECL_CAPTURE_BALANCE_ACQUISITION: "1" }
    });
    writeFileSync(join(dir, "plan.log"), invoke("plan"));
    const plan = read(dir, "plan");
    const participant = plan.selected[0].id;
    const scope = JSON.stringify(["GENERIC_BALANCE_LOCAL_FIXTURE_V1", plan.planSha256, participant, step]);
    const binding = { claim: operationClaim(step, plan.selected[0].hypothesisId), participant, step, scope };
    const expected = "ETH_CALL_REVERT";
    writeFileSync(join(dir, "prediction.json"), JSON.stringify({ expected, binding, fixtureMode }, null, 2) + "\n",
        { flag: "wx" });
    writeFileSync(join(dir, "execution.log"), invoke("execute"));
    const pin = hash(readFileSync(join(dir, name("acquisition-finish"))));
    writeFileSync(join(trust, label + ".sha256"), pin + "\n", { flag: "wx" });
    const verify = observationVerifier(dir, dir, pin, binding);
    const anchor = verify({ knowledgeId: binding.claim, targetEvidenceIds: [scope] });
    assert(anchor);
    const witness = read(dir, "witness");
    const observation = witness.participants[0].cases.at(-1);
    const actual = observation.simulation;
    assert.deepEqual(observation.before, observation.after);
    const conformsToPrediction = actual === expected;
    return { dir, binding, expected, actual, conformsToPrediction, anchor, pin,
        fixtureMode: fixtureMode ?? "REFERENCE", standardConformance: "NOT_EVALUATED", conclusionAdmission: "NOT_ADMITTED" };
}
try {
    const reference = run("reference");
    const unexpected = run("adversarial", ADVERSARIAL_FIXTURE);
    assert.equal(reference.conformsToPrediction, true);
    assert.equal(unexpected.actual, "ETH_CALL_RETURN_FALSE");
    assert.equal(unexpected.conformsToPrediction, false);
    assert.notEqual(reference.anchor.scope, unexpected.anchor.scope);
    const context = mkdtempSync(join(tmpdir(), "oecl-witness-control-"));
    try {
        cpSync(unexpected.dir, context, { recursive: true });
        const finishFile = join(context, name("acquisition-finish"));
        const originalBytes = readFileSync(finishFile);
        const finish = JSON.parse(originalBytes.toString());
        const first = finish.calls[0];
        first.data = "0xdeadbeef" + first.data.slice(10);
        writeFileSync(finishFile, JSON.stringify(finish));
        assert.throws(() => observationVerifier(context, unexpected.dir, unexpected.pin, unexpected.binding),
            /UNTRUSTED_ACQUISITION_FINISH/);
        assert.throws(() => observationVerifier(context, unexpected.dir, hash(readFileSync(finishFile)), unexpected.binding),
            /UNMINED_CALLDATA_DIFFERS_FROM_PLAN/);
        writeFileSync(finishFile, originalBytes);
        assert.throws(() => observationVerifier(context, unexpected.dir, unexpected.pin, reference.binding),
            /WRONG_OBSERVATION_SCOPE/);
        assert.throws(() => observationVerifier(context, unexpected.dir, unexpected.pin,
            { ...unexpected.binding, claim: "unrelated" }), /WRONG_OBSERVATION_CLAIM/);
    } finally {
        rmSync(context, { recursive: true, force: true });
    }
    const discrepancy = { contradictionId: unexpected.anchor.acquisition, subject: step,
        relationA: unexpected.expected, relationB: unexpected.actual, object: unexpected.anchor.scope,
        severity: "MEDIUM" };
    const questions = new ResearchQuestionsEngine().build({}, { contradictions: [discrepancy] }, {});
    const refinement = new HypothesisRefinementEngine().build(questions);
    assert.equal(refinement.refinedHypotheses[0].action, "SPLIT");
    const decision = new AutonomousExperimentDesignEngine().selectDiscriminatingControl({
        observation: { expected: unexpected.expected, observed: unexpected.actual, verified: true },
        explanations: [], executableControls: [step]
    });
    assert.equal(decision.status, "INCONCLUSIVE");
    const result = { reference, unexpected, questions, refinement, decision,
        interpretation: "CHALLENGES_REVERT_PREDICTION; DOES_NOT_ESTABLISH_TRANSFER_SUCCESS_OR_AN_EXPLANATION",
        controls: { tampered: "REJECTED", freshPinWrongCalldata: "REJECTED",
            wrongScope: "REJECTED", wrongClaim: "REJECTED", conformance: "NOT_EVALUATED", admission: "NOT_ADMITTED" } };
    writeFileSync(join(output, "review.json"), JSON.stringify(result, null, 2) + "\n", { flag: "wx" });
    console.log("PASS: expected and unexpected authentic EVM calls, procedure and integrity controls", JSON.stringify(result));
} finally {
    if (!requestedOutput) rmSync(output, { recursive: true, force: true });
}
