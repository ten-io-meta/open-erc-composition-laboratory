import { createHash } from "node:crypto";
import { observationClaim } from "../../scientific-execution-runtime/PinnedObservationBuild.js";
import type { ScientificExecutionRuntimeOptions } from "../../scientific-execution-runtime/ScientificExecutionRuntimeOptions.js";
import type { ScientificMemoryResult } from "../../scientific-memory/ScientificMemoryResult.js";
import type { ScientificRuntimeExecution } from "../../scientific-execution-runtime/ScientificRuntimeExecution.js";
import type { ScientificExecutionObservation } from "../../scientific-execution-observation/ScientificExecutionObservation.js";
import type { ScientificExecutionEvidence } from "../../scientific-execution-evidence/ScientificExecutionEvidence.js";

import type { ScientificRuntimeExecutionResult } from "../../scientific-execution-runtime/ScientificRuntimeExecutionResult.js";
import type { ScientificExecutionObservationResult } from "../../scientific-execution-observation/ScientificExecutionObservationResult.js";
import type { ScientificExecutionEvidenceResult } from "../../scientific-execution-evidence/ScientificExecutionEvidenceResult.js";
import type { ScientificObservationVerifier } from "../../scientific-evidence-assimilation/ScientificEvidenceAssimilationEngine.js";

import type {
    GitHubRepositoryIntelligenceResult
} from "../../github-adapter/GitHubRepositoryIntelligence.js";

import {
    ScientificBeliefStateTransitionEngine
} from "../../scientific-belief-state-transition/ScientificBeliefStateTransitionEngine.js";

import {
    ScientificExecutionTargetResolverEngine
} from "../../scientific-execution-target-resolution/ScientificExecutionTargetResolverEngine.js";

import {
    ScientificExecutionSpecificationEngine
} from "../../scientific-execution-specification/ScientificExecutionSpecificationEngine.js";

import type {
    ScientificExecutionSpecificationResult
} from "../../scientific-execution-specification/ScientificExecutionSpecificationResult.js";

import {
    ScientificExecutionResultEvaluatorEngine
} from "../../scientific-execution-result-evaluator/ScientificExecutionResultEvaluatorEngine.js";

import type {
    ScientificExecutionResultEvaluationResult
} from "../../scientific-execution-result-evaluator/ScientificExecutionResultEvaluationResult.js";

import { readFile } from "fs/promises";

import {
    ScientificExperimentQueueEngine
} from "../../scientific-experiment-queue/ScientificExperimentQueueEngine.js";

import {
    ScientificKnowledgeEvidenceMatcherEngine
} from "../../scientific-knowledge-evidence-matcher/ScientificKnowledgeEvidenceMatcherEngine.js";
import type {
    ScientificEvidenceAssimilationResult
} from "../../scientific-evidence-assimilation/ScientificEvidenceAssimilationResult.js";

import {
    ScientificEvidenceAssimilationEngine
} from "../../scientific-evidence-assimilation/ScientificEvidenceAssimilationEngine.js";

import {
    ScientificEvidenceFeedbackEngine
} from "../../scientific-evidence-feedback/ScientificEvidenceFeedbackEngine.js";

import type {
    SourceIndependenceAssessment
} from "../../source-independence/SourceIndependenceAssessment.js";

import {
    ScientificExecutionEvidenceEngine
} from "../../scientific-execution-evidence/ScientificExecutionEvidenceEngine.js";

import {
    ScientificExecutionReferentialIntegrityEngine
} from "../../scientific-execution-referential-integrity/ScientificExecutionReferentialIntegrityEngine.js";

import {
    ScientificPostExecutionReferentialIntegrityEngine
} from "../../scientific-post-execution-referential-integrity/ScientificPostExecutionReferentialIntegrityEngine.js";

import {
    ScientificExperimentExecutionPlannerEngine
} from "../../scientific-experiment-execution/ScientificExperimentExecutionPlannerEngine.js";

import {
    ScientificExecutionCapabilityEngine
} from "../../scientific-execution-capability/ScientificExecutionCapabilityEngine.js";

import {
    ScientificExecutionPlanEngine
} from "../../scientific-execution-plan/ScientificExecutionPlanEngine.js";

import {
    ScientificExecutionOutcomeEngine
} from "../../scientific-execution-outcome/ScientificExecutionOutcomeEngine.js";

import {
    ScientificExecutionObservationEngine
} from "../../scientific-execution-observation/ScientificExecutionObservationEngine.js";

import {
    ScientificExecutionRuntimeEngine
} from "../../scientific-execution-runtime/ScientificExecutionRuntimeEngine.js";

import {
    ScientificRuntimeOutcomeAdapter, runtimeExecutionKey
} from "../../scientific-runtime-outcome-adapter/ScientificRuntimeOutcomeAdapter.js";

import {
    KnowledgeConsolidationEngine
} from "../../knowledge-consolidation/KnowledgeConsolidationEngine.js";

import {
    ScientificValidationEngine
} from "../../scientific-validation/ScientificValidationEngine.js";

import {
    ScientificRetestPlannerEngine
} from "../../scientific-retest-planner/ScientificRetestPlannerEngine.js";

import {
    ScientificRetestExperimentEngine
} from "../../scientific-retest-experiment/ScientificRetestExperimentEngine.js";

import {
    ScientificRevisionEngine
} from "../../scientific-revision/ScientificRevisionEngine.js";

import {
    AutonomousExperimentDesignEngine
} from "../../autonomous-experiment-design/AutonomousExperimentDesignEngine.js";

import {
    ScientificKnowledgeEvolutionEngine
} from "../../scientific-knowledge-evolution/ScientificKnowledgeEvolutionEngine.js";

import {
    ScientificKnowledgeEvidenceReconciliationEngine
} from "../../scientific-knowledge-evidence-reconciliation/ScientificKnowledgeEvidenceReconciliationEngine.js";

import {
    ScientificBeliefRevisionEngine
} from "../../scientific-belief-revision/ScientificBeliefRevisionEngine.js";

import {
    ScientificBeliefTransitionAuthorizationEngine
} from "../../scientific-belief-transition-authorization/ScientificBeliefTransitionAuthorizationEngine.js";

import {
    ScientificEvidenceAccumulatorEngine
} from "../../scientific-evidence-accumulator/ScientificEvidenceAccumulatorEngine.js";

import {
    ScientificMemoryEngine
} from "../../scientific-memory/ScientificMemoryEngine.js";

import {
    ScientificSelfCritiqueEngine
} from "../../scientific-self-critique/ScientificSelfCritiqueEngine.js";

import type {
    ConfidenceAssessmentResult
} from "../../confidence-engine/ConfidenceAssessmentResult.js";

import type {
    ResearchTheoryResult
} from "../../theory-engine/ResearchTheoryResult.js";

import type {
    EvidenceGraphResult
} from "../../evidence-graph/EvidenceGraphResult.js";

import type {
    ContradictionResult
} from "../../contradiction-engine/ContradictionResult.js";

import type {
    KnowledgeGapResult
} from "../../knowledge-gap/KnowledgeGapResult.js";

import type {
    ScientificConsensusResult
} from "../../scientific-consensus/ScientificConsensusResult.js";

import type {
    ScientificKnowledgeEvolutionResult
} from "../../scientific-knowledge-evolution/ScientificKnowledgeEvolutionResult.js";

import type {
    ScientificEvidenceAccumulatorResult
} from "../../scientific-evidence-accumulator/ScientificEvidenceAccumulatorResult.js";

import type {
    ScientificPipelineResult
} from "./ScientificPipelineResult.js";

import type {
    ScientificDiscoveryResult
} from "../../scientific-discovery/ScientificDiscoveryResult.js";

import type {
    HypothesisRefinementResult
} from "../../hypothesis-refinement/HypothesisRefinementResult.js";

type ScientificRepositoryToolchain =
    | "FOUNDRY"
    | "HARDHAT"
    | "MIXED"
    | "UNKNOWN";

interface ScientificRepositorySourceMetadata {

    repository?: string;

    localPath?: string;

    toolchain?:
        ScientificRepositoryToolchain;

}

interface ScientificSourceManifest {

    sources: Array<{

        sourceId: string;

        path: string;

        enabled: boolean;

    }>;

}

export interface ReviewedExperimentalCapability {
    id: string;
    run(runtime: ScientificExecutionRuntimeEngine): unknown;
}

type RuntimeObservationVerifier = (
    match: Parameters<ScientificObservationVerifier>[0],
    context: {
        execution: Readonly<ScientificRuntimeExecution>;
        observation: Readonly<ScientificExecutionObservation>;
        evidence: Readonly<ScientificExecutionEvidence>;
    }
) => ReturnType<ScientificObservationVerifier>;

export interface ScientificPipelineInput {

    campaignId: string;

    reviewedCapability?: ReviewedExperimentalCapability;

    verifyObservation?: RuntimeObservationVerifier;

    supervisedHardhat?: ScientificExecutionRuntimeOptions["supervisedHardhat"];

    readPrevious?: <T>(directory: string, filename: string) => Promise<T | null>;

    sourceIndependenceAssessments:
    SourceIndependenceAssessment[];

    confidence:
        ConfidenceAssessmentResult;

    theories:
        ResearchTheoryResult;

    evidenceGraph:
        EvidenceGraphResult;

    contradictions:
        ContradictionResult;

    knowledgeGaps:
        KnowledgeGapResult;

    consensus:
        ScientificConsensusResult;

    scientificDiscoveries:
        ScientificDiscoveryResult;

    refinedHypotheses:
        HypothesisRefinementResult;

}

export class ScientificPipeline {

    buildRetestQueue(
        campaignId: string,
        revision: Parameters<ScientificRetestPlannerEngine["build"]>[1],
        autonomous: Parameters<ScientificExperimentQueueEngine["build"]>[1]
    ) {
        const scientificRetestPlanner = new ScientificRetestPlannerEngine().build(campaignId, revision);
        const scientificRetestExperiments = new ScientificRetestExperimentEngine().build(campaignId, scientificRetestPlanner);
        const scientificExperimentQueue = new ScientificExperimentQueueEngine().build(
            campaignId, autonomous, scientificRetestExperiments
        );
        return { scientificRetestPlanner, scientificRetestExperiments, scientificExperimentQueue };
    }

    assessEvidence(...inputs: Parameters<ScientificEvidenceAssimilationEngine["build"]>) {
        const scientificEvidenceAssimilation = new ScientificEvidenceAssimilationEngine().build(...inputs);
        const scientificKnowledgeEvidenceReconciliation =
            new ScientificKnowledgeEvidenceReconciliationEngine().build(inputs[1], scientificEvidenceAssimilation);
        const scientificBeliefRevision =
            new ScientificBeliefRevisionEngine().build(scientificKnowledgeEvidenceReconciliation);
        const scientificBeliefTransitionAuthorization =
            new ScientificBeliefTransitionAuthorizationEngine().build(scientificBeliefRevision);
        const scientificBeliefStateTransition = new ScientificBeliefStateTransitionEngine().build(
            scientificBeliefTransitionAuthorization, scientificEvidenceAssimilation
        );
        return {
            scientificEvidenceAssimilation, scientificKnowledgeEvidenceReconciliation,
            scientificBeliefRevision, scientificBeliefTransitionAuthorization,
            scientificBeliefStateTransition
        };
    }


    bindRuntimeObservationVerifier(
        verifyObservation: RuntimeObservationVerifier,
        runtime: ScientificRuntimeExecutionResult,
        observations: ScientificExecutionObservationResult,
        evidence: ScientificExecutionEvidenceResult
    ): ScientificObservationVerifier {
        return match => {
            const items = evidence.evidence.filter(entry => entry.evidenceId === match.evidenceId);
            if (items.length !== 1) return null;
            const [item] = items;
            const rows = observations.observations.filter(entry => entry.observationId === item.observationId);
            if (rows.length !== 1) return null;
            const [observation] = rows;

            // A locator must belong to the same runtime lineage before the
            // trusted verifier evaluates the acquisition, claim and scope.
            const key = runtimeExecutionKey(observation);
            if (
                runtimeExecutionKey(item) !== key ||
                runtimeExecutionKey({ ...match, targetId: item.targetId }) !== key ||
                item.campaignId !== match.campaignId ||
                match.repository !== item.repository ||
                observation.repository !== item.repository
            ) return null;

            const executions = runtime.executions.filter(entry => runtimeExecutionKey(entry) === key);
            if (executions.length !== 1) return null;
            const [execution] = executions;
            if (execution.repository !== item.repository ||
                (execution.status !== "SUCCESS" && execution.status !== "FAILURE")) return null;
            return verifyObservation(match, { execution, observation, evidence: item });
        };
    }

    async run(
        input: ScientificPipelineInput
    ): Promise<ScientificPipelineResult> {

        /*
         * 1. Consolidate current knowledge.
         */

        const knowledgeConsolidation =
            new KnowledgeConsolidationEngine().build(
                input.confidence
            );

        /*
         * 2. Validate and challenge theories.
         */

        const scientificValidation =
    new ScientificValidationEngine().build(
        input.theories,
        input.evidenceGraph,
        input.contradictions,
        input.sourceIndependenceAssessments
    );

        /*
* 3. Design autonomous experiments.
 */

const sourceRepositories =
    await this.loadSourceRepositories();

const repositoryExecutionIntelligence =
    await this.loadRepositoryExecutionIntelligence();

const autonomousExperiments =
    new AutonomousExperimentDesignEngine().build(
        scientificValidation,
        input.knowledgeGaps,
        input.contradictions,
        input.confidence,
        input.evidenceGraph,
        sourceRepositories,
        repositoryExecutionIntelligence
    );
        /*
         * 4. Load previous scientific evolution.
         */

    const readHistory = input.readPrevious ?? (<T>(directory: string, filename: string) =>
        this.loadOptionalJson<T>("./" + directory + "/" + filename));

    const previousScientificEvolution =
    await readHistory<ScientificKnowledgeEvolutionResult>("scientific-knowledge-evolution-results", "OECL-V2-SCIENTIFIC-KNOWLEDGE-EVOLUTION.json");

const previousScientificEvidenceAssimilation =
    await readHistory<ScientificEvidenceAssimilationResult>("scientific-evidence-assimilation-results", "OECL-V2-SCIENTIFIC-EVIDENCE-ASSIMILATION.json");

const priorAssimilation =
    previousScientificEvidenceAssimilation &&
    previousScientificEvidenceAssimilation.campaignId === previousScientificEvolution?.campaignId &&
    (previousScientificEvidenceAssimilation.errors?.length ?? 0) === 0
        ? previousScientificEvidenceAssimilation
        : null;

const effectivePreviousScientificEvolution = previousScientificEvolution && {
    ...previousScientificEvolution,
    states: priorAssimilation?.states ?? previousScientificEvolution.states
};

const recentlyStrengthenedKnowledgeIds = new Set(
    (priorAssimilation?.assimilations ?? [])
        .filter(item => item.assimilated && item.observationIdentityStatus === "VERIFIED" &&
            item.action === "STRENGTHEN")
        .map(item => item.knowledgeId)
);
        /*
         * 5. Build scientific knowledge evolution.
         */

        const scientificKnowledgeEvolution =
            new ScientificKnowledgeEvolutionEngine().build(
                input.campaignId,
                knowledgeConsolidation,
                scientificValidation,
                input.consensus,
                effectivePreviousScientificEvolution,
                recentlyStrengthenedKnowledgeIds
            );

        const explicit = input.supervisedHardhat?.checkout ? input.supervisedHardhat : undefined;
        const procedurePin = explicit && createHash("sha256").update(JSON.stringify([
            explicit.trustedPlanSha256, explicit.repository, explicit.filePath, explicit.selector,
            explicit.build.compilerVersion, explicit.build.compilerSha256, explicit.build.entry,
            explicit.build.contract, explicit.build.evmVersion, [...explicit.build.sources].sort()
        ])).digest("hex");
        let exactCounterevidenceBound = false;
        if (explicit) {
            const claim = observationClaim(explicit.plan);
            if (claim !== explicit.plan.claim) throw new Error("OECL_SUPERVISED_TASK_UNRESOLVED");
            const id = explicit.targetId;
            const prior = effectivePreviousScientificEvolution?.states.find(state => state.knowledgeId === id);
            if ((prior && (prior.statement !== claim || (prior.preregisteredProcedureSha256 &&
                prior.preregisteredProcedureSha256 !== procedurePin))) || scientificKnowledgeEvolution.states.some(
                state => state.knowledgeId === id && state.statement !== claim
            )) throw new Error("OECL_SUPERVISED_TASK_UNRESOLVED");
            exactCounterevidenceBound = !prior || prior.preregisteredProcedureSha256 === procedurePin;
            const metadata = { knowledgeId: id, statement: claim, sourceConclusionId: id,
                sourcePatternId: id, sourcePatternRelation: claim, originTargetId: "PREREGISTERED:" + id };
            const now = new Date().toISOString();
            const known = scientificKnowledgeEvolution.states.findIndex(state => state.knowledgeId === id);
            if (known >= 0) scientificKnowledgeEvolution.states.splice(known, 1);
            scientificKnowledgeEvolution.states.push(prior ? {
                ...prior, lastObservedAt: now, campaignsObserved: prior.campaignsObserved + 1
            } : {
                ...metadata, preregisteredProcedureSha256: procedurePin, status: "EMERGING", confidence: 0, independentSources: 0, campaignsObserved: 1,
                consecutiveStableCampaigns: 0, contradictionCount: 0, supportingEvidenceIds: [],
                contradictoryEvidenceIds: [], supportingEvidenceIdentities: [], contradictoryEvidenceIdentities: [],
                supportingEvidenceRepositories: [], contradictoryEvidenceRepositories: [], validationStatus: "NOT_EVALUATED",
                maturityLevel: "NEW", confidenceTrend: "INSUFFICIENT_DATA", evolutionVelocity: "INSUFFICIENT_DATA",
                confidenceHistory: [0], sourceHistory: [0], statusHistory: ["EMERGING"], trajectory: [id],
                firstObservedAt: now, lastObservedAt: now, lastStatusChangeAt: null, lastPromotionAt: null,
                lastDegradationAt: null
            });
            const previousEvolution = scientificKnowledgeEvolution.evolutions.findIndex(entry => entry.knowledgeId === id);
            if (previousEvolution >= 0) scientificKnowledgeEvolution.evolutions.splice(previousEvolution, 1);
            scientificKnowledgeEvolution.evolutions.push({
                ...metadata, evolutionId: "preregistered:" + id, evolutionType: prior ? "UNCHANGED" : "DISCOVERED",
                previousStatus: prior?.status ?? null, currentStatus: prior?.status ?? "EMERGING",
                confidenceBefore: prior?.confidence ?? 0, confidenceAfter: prior?.confidence ?? 0, confidenceDelta: 0,
                sourcesBefore: prior?.independentSources ?? 0, sourcesAfter: prior?.independentSources ?? 0, sourceDelta: 0,
                campaignsObserved: (prior?.campaignsObserved ?? 0) + 1, explanation: "Operator-preregistered local claim."
            });
        }

        /*
         * 6. Load previous evidence accumulator.
         */

        const previousEvidenceAccumulator =
            await readHistory<ScientificEvidenceAccumulatorResult>("scientific-evidence-accumulator-results", "OECL-V2-SCIENTIFIC-EVIDENCE-ACCUMULATOR.json");

        /*
         * 7. Accumulate scientific evidence.
         */

        const scientificEvidenceAccumulator =
            new ScientificEvidenceAccumulatorEngine().build(
                scientificKnowledgeEvolution,
                previousEvidenceAccumulator
            );

        /*
         * 8. Build persistent scientific memory.
         */

        const scientificMemory =
            await new ScientificMemoryEngine().build(
                input.campaignId,
                scientificKnowledgeEvolution,
                input.readPrevious
                    ? (await readHistory<ScientificMemoryResult>(
                        "scientific-memory-results", "OECL-V2-SCIENTIFIC-MEMORY.json"
                    ))?.currentMemory ?? null
                    : undefined
            );

        /*
         * 9. Critique current theories and knowledge.
         */

        const scientificSelfCritique =
            new ScientificSelfCritiqueEngine().build(
                input.campaignId,
                scientificValidation,
                input.contradictions,
                scientificEvidenceAccumulator,
                scientificMemory,
                input.scientificDiscoveries
            );

        /*
         * 10. Build scientific revision decisions.
         */

        const scientificRevision =
            new ScientificRevisionEngine().build(
                input.campaignId,
                scientificSelfCritique,
                scientificKnowledgeEvolution
            );

        /*
         * 11. Build scientific retest plans.
         */

        const { scientificRetestPlanner, scientificRetestExperiments, scientificExperimentQueue } =
            this.buildRetestQueue(input.campaignId, scientificRevision, autonomousExperiments);

        if (explicit) {
            const { plan, targetId, repository } = explicit;
            const challengeCondition = `Verified measurement differs from ${plan.expectedAfter}.`;
            scientificExperimentQueue.queue.push({
                queueItemId: "preregistered:" + targetId, origin: "RETEST",
                priorityScore: 0, knowledgeGainScore: 0, queueScore: 0,
                experiment: {
                    experimentId: "preregistered:" + targetId, title: plan.claim, objective: plan.claim,
                    targetType: "THEORY_VALIDATION", targetId, sourceConclusionId: targetId,
                    sourceIds: [], targetEvidenceIds: [plan.scope], hypothesis: plan.claim,
                    supportCondition: plan.claim, challengeCondition,
                    scientificCriteria: { relation: plan.claim,
                        support: { expectedPolarity: "SUPPORT", condition: plan.claim },
                        challenge: { expectedPolarity: "CHALLENGE", condition: challengeCondition },
                        inconclusive: { whenNoScientificPolarity: true } },
                    priority: "MEDIUM", requiredEvidence: ["supervised executable test measurement"],
                    recommendedRepositories: [repository],
                    variables: { independent: [], dependent: [], controlled: [] },
                    procedure: ["Observe the preregistered transaction."], successCriteria: [],
                    failureCriteria: [], expectedOutcome: plan.expectedAfter, estimatedKnowledgeGain: 0
                }
            });
            scientificExperimentQueue.statistics.total++;
            scientificExperimentQueue.statistics.retest++;
        }
        /*
         * 14. Build scientific experiment execution tasks.
         */

        const scientificExperimentExecution =
            new ScientificExperimentExecutionPlannerEngine().build(
                input.campaignId,
                scientificExperimentQueue
            );

        /*
 * Resolve concrete executable targets
 * from repository execution intelligence.
 */

const scientificExecutionTargetResolution =
    new ScientificExecutionTargetResolverEngine().build(
        input.campaignId,
        scientificExperimentExecution,
        repositoryExecutionIntelligence
    );

        /*
         * 15. Build scientific execution capability classification.
         */

        const scientificExecutionCapabilities =
            new ScientificExecutionCapabilityEngine().build(
                input.campaignId,
                scientificExperimentExecution
            );

        /*
         * 16. Build operational scientific execution plans.
         */
const scientificExecutionPlans =
    new ScientificExecutionPlanEngine().build(
        input.campaignId,
        scientificExperimentExecution,
        scientificExecutionCapabilities
    );

if (explicit) {
    const plan = scientificExecutionPlans.plans.find(item => item.experimentId === "preregistered:" + explicit.targetId);
    if (!plan) throw new Error("OECL_SUPERVISED_TASK_UNRESOLVED");
    const step = plan.steps.find(item => item.stepType === "TEST_EXECUTION");
    if (!step) throw new Error("OECL_SUPERVISED_TASK_UNRESOLVED");
    plan.steps = [step];
    step.status = "READY";
    plan.executionReady = true;
    plan.totalSteps = plan.readySteps = 1;
    plan.blockedSteps = 0;
    const steps = scientificExecutionPlans.plans.flatMap(item => item.steps);
    const statistics = scientificExecutionPlans.statistics;
    statistics.totalSteps = steps.length;
    statistics.readyPlans = scientificExecutionPlans.plans.filter(item => item.executionReady).length;
    statistics.blockedPlans = statistics.plans - statistics.readyPlans;
    statistics.sourceReingestionSteps = steps.filter(item => item.stepType === "SOURCE_REINGESTION").length;
    statistics.staticAnalysisSteps = steps.filter(item => item.stepType === "STATIC_ANALYSIS").length;
    statistics.testExecutionSteps = steps.filter(item => item.stepType === "TEST_EXECUTION").length;
    statistics.invariantValidationSteps = steps.filter(item => item.stepType === "INVARIANT_VALIDATION").length;
    statistics.evidenceCollectionSteps = steps.filter(item => item.stepType === "EVIDENCE_COLLECTION").length;
    statistics.manualReviewSteps = steps.filter(item => item.stepType === "MANUAL_REVIEW").length;
    statistics.averageStepsPerPlan = Math.round(steps.length / statistics.plans);
}

/*
 * Build executable scientific specifications.
 */

const repositoryToolchains =
    await this.loadRepositoryToolchains();

const repositoryLocalPaths =
    await this.loadRepositoryLocalPaths();

const scientificExecutionSpecifications:
    ScientificExecutionSpecificationResult =
        new ScientificExecutionSpecificationEngine().build(
            input.campaignId,
            scientificExecutionPlans,
            scientificExecutionTargetResolution,
            repositoryToolchains,
            repositoryLocalPaths
        );


if (explicit) {
    const plan = scientificExecutionPlans.plans.find(item => item.experimentId === "preregistered:" + explicit.targetId)!;
    const [step] = plan.steps;
    const existing = scientificExecutionSpecifications.specifications.find(item => item.stepId === step.stepId);
    if (!existing) throw new Error("OECL_SUPERVISED_TASK_UNRESOLVED");
    Object.assign(existing, {
        repository: explicit.repository, workingDirectory: explicit.checkout,
        command: "supervised local transaction", resolutionStatus: "EXECUTABLE",
        unresolvedReasons: [], testSelector: explicit.selector,
        selectedExecutableTarget: { repository: explicit.repository, filePath: explicit.filePath,
            selector: explicit.selector, type: "TEST", framework: "HARDHAT" }
    });
    const statistics = scientificExecutionSpecifications.statistics;
    statistics.executable = scientificExecutionSpecifications.specifications.filter(item => item.resolutionStatus === "EXECUTABLE").length;
    statistics.unresolved = statistics.total - statistics.executable;
}

/*
        
 * 17. Build initial scientific execution outcomes.
 */

const scientificExecutionOutcomes =
    new ScientificExecutionOutcomeEngine().build(
        input.campaignId,
        scientificExecutionPlans
    );

/*
 * 18. Execute supported scientific runtime steps.
 */

const supervised = input.supervisedHardhat;
if (supervised) {
    const admitted = scientificExecutionPlans.plans.flatMap(plan =>
        plan.executionReady && plan.targetId === supervised.targetId &&
        plan.scientificCriteria?.relation === supervised.plan.claim &&
        plan.targetEvidenceIds.includes(supervised.plan.scope)
            ? plan.steps.filter(step => scientificExecutionSpecifications.specifications.some(specification =>
                specification.executionPlanId === plan.executionPlanId &&
                specification.stepId === step.stepId && specification.resolutionStatus === "EXECUTABLE" &&
                specification.repository === supervised.repository &&
                specification.selectedExecutableTarget?.filePath === supervised.filePath &&
                specification.selectedExecutableTarget?.selector === supervised.selector))
            : []
    );
    const knowledge = scientificKnowledgeEvolution.states.filter(state =>
        (state.knowledgeId === supervised.targetId || "KNOWLEDGE:" + state.knowledgeId === supervised.targetId) &&
        state.statement === observationClaim(supervised.plan)
    );
    if (admitted.length !== 1 || knowledge.length !== 1) throw new Error("OECL_SUPERVISED_TASK_UNRESOLVED");
}
const runtime = new ScientificExecutionRuntimeEngine();
const scientificExecutionRuntime =
    await runtime.build(
        input.campaignId,
        scientificExecutionPlans,
        scientificExecutionSpecifications,
        { supervisedHardhat: supervised, exactCounterevidenceBound }
    );

/*
 * 19. Reconcile runtime executions with scientific outcomes.
 */

const scientificRuntimeOutcomeAdapter =
    new ScientificRuntimeOutcomeAdapter().build(
        input.campaignId,
        scientificExecutionOutcomes,
        scientificExecutionRuntime
    );

/*
 * 20. Evaluate scientific meaning of runtime outcomes.
 */

const scientificExecutionResultEvaluation:
    ScientificExecutionResultEvaluationResult =
        new ScientificExecutionResultEvaluatorEngine().build(
            input.campaignId,
            scientificRuntimeOutcomeAdapter.updatedOutcomes
        );

/*
 * 21. Build scientific observations from evaluated outcomes.
 */

const scientificExecutionObservations =
    new ScientificExecutionObservationEngine().build(
        input.campaignId,
        scientificExecutionResultEvaluation.updatedOutcomes
    );

/*
 * 20. Build scientific observations from updated outcomes.
 */

const scientificExecutionEvidence =
    new ScientificExecutionEvidenceEngine().build(
        input.campaignId,
        scientificExecutionObservations
    );

/*
 * 10.4G
 * Validate end-to-end execution referential integrity and
 * scientific / executable-target provenance continuity.
 */
const scientificExecutionReferentialIntegrity =
    new ScientificExecutionReferentialIntegrityEngine().build(
        input.campaignId,
        scientificExperimentQueue,
        scientificExperimentExecution,
        scientificExecutionPlans,
        scientificExecutionSpecifications,
        scientificExecutionRuntime,
        scientificExecutionResultEvaluation.updatedOutcomes,
        scientificExecutionObservations,
        scientificExecutionEvidence
    );
    /*
 * 22. Build scientific evidence feedback.
 */

const scientificEvidenceFeedback =
    new ScientificEvidenceFeedbackEngine().build(
        input.campaignId,
        scientificExecutionEvidence
    );
    /*
 * 23. Match scientific evidence feedback to knowledge states.
 */

const scientificKnowledgeEvidenceMatches =
    new ScientificKnowledgeEvidenceMatcherEngine().build(
        input.campaignId,
        scientificEvidenceFeedback,
        scientificKnowledgeEvolution,
        input.theories,
        input.evidenceGraph
    );
    /*
 * 24. Assimilate matched execution evidence into knowledge states.
 */

const verifyObservation: RuntimeObservationVerifier | undefined = supervised
    ? (match, { execution, evidence }) => {
        const measured = execution.supervisedObservation;
        const knowledge = scientificKnowledgeEvolution.states.find(state => state.knowledgeId === match.knowledgeId);
        const supported = measured?.verdict === "SUPPORT" && match.feedbackAction === "STRENGTHEN";
        const challenged = measured?.verdict === "PREDICTION_MISMATCH" && explicit &&
            exactCounterevidenceBound && match.knowledgeId === explicit.targetId &&
            execution.experimentId === "preregistered:" + explicit.targetId &&
            execution.runtime === "OECL_SUPERVISED_HARDHAT" &&
            procedurePin === knowledge?.preregisteredProcedureSha256 &&
            match.feedbackAction === "CHALLENGE";
        if (!measured || (!supported && !challenged) ||
            measured.capture.planSha256 !== supervised.trustedPlanSha256 ||
            execution.targetId !== supervised.targetId || evidence.targetId !== supervised.targetId ||
            execution.repository !== supervised.repository || match.repository !== supervised.repository ||
            !match.targetEvidenceIds.includes(supervised.plan.scope) ||
            knowledge?.statement !== observationClaim(supervised.plan)) return null;
        return { acquisition: measured.acquisitionId, position: measured.capture.transaction.hash,
            scope: supervised.plan.scope };
    }
    : input.verifyObservation;
const {
        scientificEvidenceAssimilation,
        scientificKnowledgeEvidenceReconciliation,
        scientificBeliefRevision,
        scientificBeliefTransitionAuthorization,
        scientificBeliefStateTransition
    } = this.assessEvidence(
        input.campaignId, scientificKnowledgeEvolution, scientificKnowledgeEvidenceMatches,
        verifyObservation && this.bindRuntimeObservationVerifier(
            verifyObservation, scientificExecutionRuntime, scientificExecutionObservations, scientificExecutionEvidence
        )
    );
    /*
     * 10.4H
     * Validate post-execution referential integrity from execution
     * evidence through epistemic reconciliation and belief transition.
     */
    const scientificPostExecutionReferentialIntegrity =
        new ScientificPostExecutionReferentialIntegrityEngine().build(
            input.campaignId,
            scientificExecutionEvidence,
            scientificEvidenceFeedback,
            scientificKnowledgeEvidenceMatches,
            scientificEvidenceAssimilation,
            scientificKnowledgeEvidenceReconciliation,
            scientificBeliefRevision,
            scientificBeliefTransitionAuthorization,
            scientificBeliefStateTransition
        );

    const capability = input.reviewedCapability;
    const reviewedExperiment = capability && {
        capabilityId: capability.id,
        result: capability.run(runtime)
    };
      return {

    ...(reviewedExperiment ? { reviewedExperiment } : {}),
    knowledgeConsolidation,

    scientificValidation,

    autonomousExperiments,

    scientificKnowledgeEvolution,

    scientificEvidenceAccumulator,

    scientificMemory,

    scientificSelfCritique,

    scientificRevision,

    scientificRetestPlanner,

    scientificRetestExperiments,

    scientificExperimentQueue,

    scientificExperimentExecution,

    scientificExecutionCapabilities,

    scientificExecutionSpecifications,

    scientificExecutionTargetResolution,

    scientificExecutionPlans,

    scientificExecutionOutcomes,

    scientificExecutionRuntime,

    scientificRuntimeOutcomeAdapter,

    scientificExecutionResultEvaluation,

    scientificExecutionObservations,

    scientificExecutionEvidence,


    scientificExecutionReferentialIntegrity,
    scientificPostExecutionReferentialIntegrity,
    scientificEvidenceFeedback,

    scientificKnowledgeEvidenceMatches,

    scientificEvidenceAssimilation,

scientificKnowledgeEvidenceReconciliation,

scientificBeliefRevision,

scientificBeliefTransitionAuthorization,
scientificBeliefStateTransition,


};

}

private async loadSourceRepositories(): Promise<
    Record<
        string,
        string
    >
> {

    const manifest =
        await this.loadOptionalJson<
            ScientificSourceManifest
        >(
            "./sources/manifest.json"
        );

    if (!manifest) {
        return {};
    }

    const repositories:
        Record<
            string,
            string
        > = {};

    for (
        const source
        of manifest.sources ?? []
    ) {

        const metadata =
            await this.loadOptionalJson<
                ScientificRepositorySourceMetadata & {
                    type?: string;
                    title?: string;
                    location?: string;
                }
            >(
                source.path
            );

        if (!metadata) {
            continue;
        }

        let repository =
            metadata.repository;

        if (
            !repository &&
            metadata.type === "GITHUB" &&
            metadata.location
        ) {

            const match =
                metadata.location.match(
                    /^https?:\/\/github\.com\/([^/]+\/[^/#?]+)/
                );

            if (match?.[1]) {
                repository =
                    match[1].replace(
                        /\.git$/,
                        ""
                    );
            }

        }

        if (
            !repository &&
            metadata.type === "GITHUB" &&
            metadata.title &&
            /^[^/\s]+\/[^/\s]+$/.test(
                metadata.title
            )
        ) {

            repository =
                metadata.title;

        }

        if (!repository) {
            continue;
        }

        repositories[
            source.sourceId
        ] =
            repository;

    }

    return repositories;

}

private async loadRepositoryToolchains(): Promise<
    Record<
        string,
        ScientificRepositoryToolchain
    >
> {

    const manifest =
        await this.loadOptionalJson<
            ScientificSourceManifest
        >(
            "./sources/manifest.json"
        );

    if (!manifest) {
        return {};
    }

    const toolchains:
        Record<
            string,
            ScientificRepositoryToolchain
        > = {};

    for (
        const source
        of manifest.sources ?? []
    ) {


        const metadata =
            await this.loadOptionalJson<
                ScientificRepositorySourceMetadata
            >(
                source.path
            );

        if (
            !metadata?.repository ||
            !metadata.toolchain
        ) {
            continue;
        }

        toolchains[
            metadata.repository
        ] =
            metadata.toolchain;

    }

    return toolchains;

}

private async loadRepositoryLocalPaths(): Promise<
    Record<
        string,
        string
    >
> {

    const manifest =
        await this.loadOptionalJson<
            ScientificSourceManifest
        >(
            "./sources/manifest.json"
        );

    if (!manifest) {
        return {};
    }

    const localPaths:
        Record<
            string,
            string
        > = {};

    for (
        const source
        of manifest.sources ?? []
    ) {


        const metadata =
            await this.loadOptionalJson<
                ScientificRepositorySourceMetadata
            >(
                source.path
            );

        if (
            !metadata?.repository ||
            !metadata.localPath
        ) {
            continue;
        }

        localPaths[
            metadata.repository
        ] =
            metadata.localPath;

    }

    return localPaths;

}
private async loadRepositoryExecutionIntelligence(): Promise<
    Record<
        string,
        GitHubRepositoryIntelligenceResult
    >
> {

    const manifest =
        await this.loadOptionalJson<
            ScientificSourceManifest
        >(
            "./sources/manifest.json"
        );

    if (!manifest) {
        return {};
    }

    const intelligence:
        Record<
            string,
            GitHubRepositoryIntelligenceResult
        > = {};

    for (
        const source
        of manifest.sources ?? []
    ) {

        const metadata =
            await this.loadOptionalJson<
                ScientificRepositorySourceMetadata & {

                    executableTargets?:
                        GitHubRepositoryIntelligenceResult[
                            "executableTargets"
                        ];

                }
            >(
                source.path
            );

        if (
            !metadata?.repository
        ) {
            continue;
        }

        const executableTargets =
            metadata.executableTargets ?? [];

        if (
            executableTargets.length === 0
        ) {
            continue;
        }

        const executableTests =
            executableTargets.filter(
                target =>
                    target.type ===
                    "TEST"
            );

        const executableInvariants =
            executableTargets.filter(
                target =>
                    target.type ===
                    "INVARIANT"
            );

        intelligence[
            metadata.repository
        ] = {

            structure: {

                readmes:
                    0,

                contracts:
                    0,

                tests:
                    executableTests.length,

                docs:
                    0,

                configs:
                    0,

                workflows:
                    0,

                totalFiles:
                    0

            },

            toolchain:
                metadata.toolchain ??
                "UNKNOWN",

            invariants:
                executableInvariants.map(
                    target =>
                        target.selector
                ),

            executableTargets,

            intelligenceSignals: [

                `Loaded ${executableTargets.length} persisted executable target(s).`,

                `Loaded ${executableTests.length} executable test target(s).`,

                `Loaded ${executableInvariants.length} executable invariant target(s).`

            ]

        };

    }

    return intelligence;

}

private async loadOptionalJson<T>(
    path: string
): Promise<T | null> {

    try {

        const content =
            await readFile(
                path,
                "utf8"
            );

        return JSON.parse(
            content
        ) as T;

    } catch (error) {

        if (
            error instanceof Error &&
            "code" in error &&
            error.code === "ENOENT"
        ) {
            return null;
        }

        throw error;

    }

}

}
