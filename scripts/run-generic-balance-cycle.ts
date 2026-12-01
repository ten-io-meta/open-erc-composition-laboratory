import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, constants, existsSync, mkdirSync, readFileSync, realpathSync, readdirSync, statSync,
    unlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ScientificPipeline } from "../laboratory/orchestration/scientific-pipeline/ScientificPipeline.js";

import { ScientificExecutionRuntimeEngine } from "../laboratory/scientific-execution-runtime/ScientificExecutionRuntimeEngine.js";

import { ScientificExecutionObservationEngine } from "../laboratory/scientific-execution-observation/ScientificExecutionObservationEngine.js";
import { ScientificExecutionEvidenceEngine } from "../laboratory/scientific-execution-evidence/ScientificExecutionEvidenceEngine.js";
import type { ScientificExecutionOutcome } from "../laboratory/scientific-execution-outcome/ScientificExecutionOutcome.js";

export function evaluatePrediction(claimOutcome: string, prediction: string, observed?: string) {
    return {
        predictionConfirmed: observed === undefined ? null : observed === prediction,
        action: observed === undefined ? "HOLD" as const
            : observed === claimOutcome ? "STRENGTHEN" as const : "CHALLENGE" as const
    };
}

type Inputs = Parameters<ScientificPipeline["assessEvidence"]>;
type State = Inputs[1]["states"][number];
type Binding = { claim: string; participant: string; step: string; scope: string };
const { observationVerifier, independentlyReview, operationClaim } = createRequire(import.meta.url)(
    "./review-generic-balance-evm.cjs"
) as {
    observationVerifier: (archive: string, plan: string, pin: string, binding: Binding) => NonNullable<Inputs[3]>;
    independentlyReview: (plan: unknown, witness: unknown) => unknown;
    operationClaim: (step: string, claim: string) => string;
};
const runner = fileURLToPath(new URL(
    "../laboratory/scientific-open-source-worker/run-generic-balance-evm.cjs", import.meta.url
));
const file = (dir: string, name: string) => join(dir, "generic-balance-" + name + ".json");
const hash = (bytes: Buffer | string) => createHash("sha256").update(bytes).digest("hex");
const load = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"));

function record(path: string, value: unknown) {
    const bytes = JSON.stringify(value, null, 2) + "\n";
    if (existsSync(path)) {
        assert.equal(readFileSync(path, "utf8"), bytes, "CHECKPOINT_CONTENT_CHANGED");
    } else {
        writeFileSync(path, bytes, { flag: "wx" });
    }
}

const pipeline = new ScientificPipeline();

function assess(campaignId: string, directory: string, fresh: string, pin: string,
    binding: Binding, state: State, statement: string, feedbackAction: "STRENGTHEN" | "CHALLENGE" | "HOLD") {
    const verify = observationVerifier(directory, fresh, pin, binding);
    const evidenceId = "generic-balance-evidence:" + hash(JSON.stringify([pin, binding]));
    const outcome: ScientificExecutionOutcome = {
        outcomeId: evidenceId, executionPlanId: campaignId, executionTaskId: campaignId,
        experimentId: campaignId, targetType: "KNOWLEDGE", targetId: binding.claim,
        sourceIds: [], targetEvidenceIds: [binding.scope], successCriteria: [], failureCriteria: [],
        stepId: binding.step, stepType: "INVARIANT_VALIDATION", repository: "OpenZeppelin 4.9.6 local fixture",
        selectedExecutableTarget: null, status: "SUCCESS",
        scientificResult: feedbackAction === "STRENGTHEN" ? "SUPPORTS"
            : feedbackAction === "CHALLENGE" ? "CHALLENGES" : "INCONCLUSIVE",
        executedAt: null, evidence: [pin], observations: [statement], errors: [],
        explanation: "Verified local acquisition with the preregistered claim binding."
    };
    const observations = new ScientificExecutionObservationEngine().build(campaignId, {
        campaignId, generatedAt: new Date().toISOString(), errors: [], outcomes: [outcome],
        statistics: { total: 1, executed: 1, notExecuted: 0, success: 1, failure: 0, inconclusive: 0, blocked: 0 }
    });
    const evidenceResult = new ScientificExecutionEvidenceEngine().build(campaignId, observations);
    assert.deepEqual([...observations.errors, ...evidenceResult.errors], []);
    const [evidence] = evidenceResult.evidence;
    const action = evidence.status === "SUPPORTING" ? "STRENGTHEN"
        : evidence.status === "CHALLENGING" ? "CHALLENGE" : "HOLD";
    const assessment = pipeline.assessEvidence(campaignId, {
        states: [state], evolutions: [{ knowledgeId: binding.claim, statement }]
    } as Inputs[1], { matches: [{
        evidenceId, knowledgeId: binding.claim, matchStatus: "MATCHED", feedbackAction: action,
        targetEvidenceIds: [binding.scope], experimentId: campaignId, executionPlanId: campaignId,
        executionTaskId: campaignId, stepId: binding.step, repository: "OpenZeppelin 4.9.6 local fixture"
    }] } as Inputs[2], verify);
    const { scientificEvidenceAssimilation: assimilation, scientificBeliefRevision: revisions } = assessment;
    assert.deepEqual(assimilation.errors, []);
    const row = assimilation.assimilations[0];
    if (feedbackAction !== "HOLD") assert.equal(row.assimilated, true);
    return { assessment, row, revision: revisions.revisions[0], state: assimilation.states[0] };
}

export function planGenericBalanceFollowUp(
    assessment: Pick<ReturnType<typeof assess>, "row" | "revision">,
    firstCampaign: string, secondCampaign: string, registeredAt: string
) {
    const { row, revision } = assessment;
    if (!revision.requiresFurtherExperiment) return undefined;
    const lineage = { campaignId: firstCampaign, claimId: row.knowledgeId,
        evidenceId: row.evidenceId, observationIdentity: row.observationIdentity, revision };
    const requestId = "generic-balance-retest:" + hash(JSON.stringify([
        lineage.campaignId, lineage.claimId, lineage.evidenceId, lineage.observationIdentity
    ]));
    const { scientificRetestPlanner: retest, scientificRetestExperiments: experiments,
        scientificExperimentQueue: queue } = pipeline.buildRetestQueue(secondCampaign, {
        generatedAt: registeredAt, campaignId: lineage.campaignId, errors: [],
        statistics: { total: 1, keep: 0, review: 0, weaken: 0, challenge: 0, retest: 1,
            refuteCandidate: 0, requiringExperiment: 1, requiringHumanReview: 1 },
        revisions: [{
            revisionId: requestId, targetId: row.knowledgeId, targetEvidenceIds: [row.evidenceId],
            targetType: "KNOWLEDGE", statement: revision.statement, action: "RETEST", priority: "MEDIUM",
            critiqueCount: 0, averageRobustnessScore: 0, highestFalsificationRisk: "LOW",
            reasons: revision.rationale, sourceCritiqueIds: [], requiresExperiment: true,
            requiresHumanReview: true, explanation: "Retest requested by the scientific belief revision"
        }]
    }, { experiments: [] });
    assert.deepEqual(retest.errors, []);
    const [next] = retest.plans;
    assert.equal(retest.plans.length, 1);
    assert.equal(next.sourceRevisionId, requestId);
    assert.equal(next.targetId, row.knowledgeId);
    assert.deepEqual(next.targetEvidenceIds, [row.evidenceId]);
    assert.deepEqual([...experiments.errors, ...queue.errors], []);
    assert.equal(queue.queue.length, 1);
    return { requestId, lineage, plan: next, queued: queue.queue[0],
        executionScope: "LOCAL_REPLICATION_ONLY", independenceCriteriaSatisfied: false };
}

export function runGenericBalanceCycle(args: string[]): ReturnType<typeof runBalanceInvestigation>;
export function runGenericBalanceCycle(args: string[]) {
    return runBalanceInvestigation(args);
}

export function runBalanceInvestigation(
    args: string[], runtime = new ScientificExecutionRuntimeEngine(), stage?: "PLAN_NEXT" | "RESUME"
) {
    const [dependency, archiveArg, pinArg, output] = args;
    assert(dependency && archiveArg && pinArg && output && args.length === 4,
        "USAGE: --generic-balance-cycle <public-dependency> <prior-acquisition-dir> <external-prior-pin> <new-output-dir>");
    const archive = realpathSync(archiveArg);
    const priorPinFile = realpathSync(pinArg);
    const pinRelative = relative(archive, priorPinFile);
    assert(pinRelative.startsWith("../") || isAbsolute(pinRelative), "PRIOR_PIN_MUST_BE_OUTSIDE_IMPORTED_PACKAGE");
    const priorPin = readFileSync(priorPinFile, "utf8").trim();
    const out = resolve(output);
    mkdirSync(out, { recursive: true });
    const separation = relative(archive, realpathSync(out));
    assert(separation.startsWith("../") || isAbsolute(separation), "OUTPUT_MUST_BE_OUTSIDE_IMPORTED_PACKAGE");
    const trust = join(out, "trust");
    const fresh = join(out, "preregistered");
    const summaryPath = join(out, "summary.json");
    const lock = join(out, ".running");
    const runKey = { dependency: realpathSync(dependency), priorPin };
    assert(existsSync(join(out, "inputs.json")) || readdirSync(out).length === 0,
        "OUTPUT_MUST_BE_EMPTY_OR_A_CYCLE_CHECKPOINT");
    const campaign = "GENERIC-BALANCE-" + hash(JSON.stringify([realpathSync(out), runKey]));
    writeFileSync(lock, "", { flag: "wx" });
    try {
        record(join(out, "inputs.json"), runKey);


        for (const dir of [trust, fresh]) mkdirSync(dir, { recursive: true });
        const run = (mode: "plan" | "execute", dir: string, through?: string) => execFileSync(process.execPath,
            [runner, mode, "ERC-20", "ERC-20-BURNABLE", runKey.dependency, dir, ...(through ? [through] : [])], {
                env: { ...process.env, HARDHAT_NETWORK: "hardhat", OECL_CAPTURE_BALANCE_ACQUISITION: "1" }
            });
        if (!existsSync(file(fresh, "plan"))) {
            writeFileSync(join(fresh, "execution.log"), run("plan", fresh), { flag: "wx" });
        }
        const plan = load(file(fresh, "plan")) as {
            planSha256: string; selected: { id: string; hypothesisId: string }[];
        };
        const { id: participant, hypothesisId } = plan.selected[0];
        assert.equal(participant, "ERC-20");
        const bindingFor = (claim: string, step: string): Binding => ({
            claim, participant, step,
            scope: JSON.stringify(["GENERIC_BALANCE_LOCAL_FIXTURE_V1", plan.planSha256, participant, step])
        });
        const registeredAt = statSync(file(fresh, "plan")).mtime.toISOString();
        const seed = (binding: Binding, statement: string): State => ({
            knowledgeId: binding.claim, statement, sourceConclusionId: binding.claim,
            sourcePatternId: "", sourcePatternRelation: "", originTargetId: binding.scope,
            confidence: 0, independentSources: 0, status: "EMERGING", campaignsObserved: 0,
            consecutiveStableCampaigns: 0, contradictionCount: 0, supportingEvidenceIds: [],
            contradictoryEvidenceIds: [], supportingEvidenceIdentities: [], contradictoryEvidenceIdentities: [],
            supportingEvidenceRepositories: [], contradictoryEvidenceRepositories: [], validationStatus: "NOT_EVALUATED",
            maturityLevel: "NEW", confidenceTrend: "INSUFFICIENT_DATA", evolutionVelocity: "STALLED",
            confidenceHistory: [], sourceHistory: [], statusHistory: [], trajectory: [],
            firstObservedAt: registeredAt, lastObservedAt: registeredAt, lastStatusChangeAt: null,
            lastPromotionAt: null, lastDegradationAt: null
        });
        const priorBinding = bindingFor(hypothesisId, "TRANSFER_25");
        const priorStatement = "Local ERC-20 transfer fixture";
        observationVerifier(archive, fresh, priorPin, priorBinding);
        const historical = load(file(archive, "witness")) as { participants: {
            id: string; cases: { id: string; transactionMined: boolean }[];
        }[] };
        const historicalTransfer = historical.participants.find(item => item.id === participant)?.cases.find(
            item => item.id === priorBinding.step);
        const historicalOutcome = historicalTransfer?.transactionMined ? "MINED_SUCCESS" : undefined;
        const historicalAction = evaluatePrediction("MINED_SUCCESS", "MINED_SUCCESS", historicalOutcome).action;
        const prior = assess("GENERIC-BALANCE-PRIOR", archive, fresh, priorPin,
            priorBinding, seed(priorBinding, priorStatement), priorStatement, historicalAction);
        const controls = [
            { step: "OVER_BALANCE", statement: "The holder can transfer 101 tokens with a balance of 75 in the local ERC-20 fixture",
                ownerBalance: "75" },
            { step: "NO_ALLOWANCE_FROM", statement: "An attacker can transfer one token from the holder without allowance in the local ERC-20 fixture",
                ownerBalance: "100" }
        ].map(control => ({ ...control, binding: bindingFor(operationClaim(control.step, hypothesisId), control.step),
            expected: "ETH_CALL_REVERT", claimOutcome: "MINED_SUCCESS" }));
        const initial = controls[0];
        const candidate = seed(initial.binding, initial.statement);
        const before = [prior.state, candidate];

        function experiment(stage: "A" | "B", prediction: { campaign: string; binding: Binding }) {
            const dir = join(out, "experiments", stage);
            const trustedPath = join(trust, stage + ".sha256");
            mkdirSync(dir, { recursive: true });
            record(join(dir, "prediction.json"), prediction);
            if (!existsSync(trustedPath)) {
                assert(!existsSync(file(dir, "acquisition-start")), "INTERRUPTED_ACQUISITION_REQUIRES_REVIEW");
                if (!existsSync(file(dir, "plan"))) {
                    copyFileSync(file(fresh, "plan"), file(dir, "plan"), constants.COPYFILE_EXCL);
                }
                writeFileSync(join(dir, "execution.log"), run("execute", dir, prediction.binding.step), { flag: "wx" });
                // The local supervisor pins the output of its own controlled child outside the import.
                writeFileSync(trustedPath, hash(readFileSync(file(dir, "acquisition-finish"))) + "\n", { flag: "wx" });
            }
            const witness = load(file(dir, "witness")) as { participants: {
                id: string; cases: { id: string; before: {ownerBalance: string}; after: unknown;
                    simulation: string; transactionMined: boolean }[];
            }[] };
            return { dir, pin: readFileSync(trustedPath, "utf8").trim(), witness,
                observed: witness.participants.find(p => p.id === participant)?.cases.find(c => c.id === prediction.binding.step) };
        }
        const firstCampaign = campaign + ":A";
        const secondCampaign = campaign + ":B";
        function evaluate(run: ReturnType<typeof experiment>, control: typeof initial, state: State, id: string) {
            observationVerifier(run.dir, fresh, run.pin, control.binding);
            const observed = run.observed;
            assert.equal(observed?.before.ownerBalance, control.ownerBalance);
            const interpretation = evaluatePrediction(control.claimOutcome, control.expected,
                observed.transactionMined ? "MINED_SUCCESS" : observed.simulation || undefined);
            return { ...assess(id, run.dir, fresh, run.pin, control.binding, state,
                control.statement, interpretation.action), observed, interpretation };
        }

        const firstPrediction = { ...initial, campaign: firstCampaign };
        const first = runtime.executePreregistered(
            { targetId: initial.binding.claim, scope: initial.binding.scope },
            { targetId: firstPrediction.binding.claim, scope: firstPrediction.binding.scope },
            () => experiment("A", firstPrediction)
        );
        const assessedA = evaluate(first, initial, candidate, firstCampaign);
        record(join(first.dir, "review.json"), independentlyReview(plan, first.witness));
        const followUp = planGenericBalanceFollowUp(assessedA, firstCampaign, secondCampaign, registeredAt);
        if (stage && !followUp) return { status: "NO_PENDING_RETEST", prior, first: assessedA };
        assert(followUp, "NO_FOLLOW_UP_REQUESTED");
        const { plan: next, queued } = followUp;
        const selected = controls.find(control =>
            queued.experiment.targetId === "KNOWLEDGE:" + control.binding.claim &&
            next.statement === control.statement);
        assert(selected, "RETEST_BINDING_NOT_SUPPORTED");
        assert.deepEqual(queued.experiment.targetEvidenceIds, [assessedA.row.evidenceId]);
        record(join(out, "follow-up.json"), followUp);
        if (stage === "PLAN_NEXT") return { status: "PENDING_RETEST", prior, first: assessedA, followUp };
        const secondPrediction = { ...selected, campaign: secondCampaign, objective: next.objective,
            retestPlanId: next.retestPlanId, sourceRevisionId: next.sourceRevisionId };
        const second = runtime.executePreregistered(
            { targetId: next.targetId, scope: selected.binding.scope },
            { targetId: secondPrediction.binding.claim, scope: secondPrediction.binding.scope },
            () => experiment("B", secondPrediction)
        );
        const previousState = selected === initial ? assessedA.state : seed(selected.binding, selected.statement);
        const assessedB = evaluate(second, selected, previousState, secondCampaign);
        record(join(second.dir, "review.json"), independentlyReview(plan, second.witness));
        assert.notEqual(assessedB.row.observationIdentity, assessedA.row.observationIdentity);
        const summary = { prior, before, first: assessedA, followUp, second: assessedB,
            after: selected === initial ? [prior.state, assessedB.state] : [prior.state, assessedA.state, assessedB.state] };
        if (existsSync(summaryPath)) {
            const saved = load(summaryPath);
            const stable = (value: unknown) => JSON.stringify(value, (key, item) =>
                key === "generatedAt" ? undefined : item);
            assert.equal(stable(saved), stable(summary), "CHECKPOINT_SUMMARY_CHANGED");
            return saved;
        }
        record(summaryPath, summary);
        return summary;
    } finally {
        unlinkSync(lock);
    }
}
