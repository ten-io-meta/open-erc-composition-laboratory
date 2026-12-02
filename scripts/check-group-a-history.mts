import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { KnowledgePipeline } from "../laboratory/orchestration/knowledge-pipeline/KnowledgePipeline.js";
import { KnowledgeConsolidationEngine } from "../laboratory/knowledge-consolidation/KnowledgeConsolidationEngine.js";
import { ScientificKnowledgeEvolutionEngine } from "../laboratory/scientific-knowledge-evolution/ScientificKnowledgeEvolutionEngine.js";
import { ScientificValidationEngine } from "../laboratory/scientific-validation/ScientificValidationEngine.js";
import { AutonomousExperimentDesignEngine } from "../laboratory/autonomous-experiment-design/AutonomousExperimentDesignEngine.js";
import { ResearchPlannerEngine } from "../laboratory/research-planner/ResearchPlannerEngine.js";
import { ResearchHistoryManager } from "../laboratory/research-history/ResearchHistoryManager.js";

const input = process.argv[2];
assert(input, "Pass the archived OECL-V2-MERGED-KNOWLEDGE.json");
const merged = JSON.parse(await readFile(input, "utf8")).knowledge;
const knowledge = new KnowledgePipeline().run(merged);
const validations = new ScientificValidationEngine().build(
    knowledge.theories, knowledge.evidenceGraph, knowledge.contradictions
);
const plan = new ResearchPlannerEngine().build(knowledge.crossSourcePatterns);
const exploration = new AutonomousExperimentDesignEngine().build(
    validations, knowledge.knowledgeGaps, knowledge.contradictions, knowledge.confidence,
    knowledge.evidenceGraph, {}, {}
);
const counts = {
    questions: knowledge.researchQuestions.questions.length,
    hypotheses: knowledge.refinedHypotheses.refinedHypotheses.length,
    tasks: plan.tasks.length,
    experiments: exploration.experiments.length
};
assert.deepEqual(exploration.errors, []);
assert(Object.values(counts).every(count => count > 0), JSON.stringify(counts));

const source = process.env.OECL_GROUP_A_BASELINE;
const Engine: typeof ScientificKnowledgeEvolutionEngine = source
    ? (await import(pathToFileURL(source).href)).ScientificKnowledgeEvolutionEngine
    : ScientificKnowledgeEvolutionEngine;
const engine = new Engine();
type Inputs = Parameters<ScientificKnowledgeEvolutionEngine["build"]>;
const consolidation = new KnowledgeConsolidationEngine().build(knowledge.confidence);
const unchecked = engine.build("archived-input", consolidation, validations, knowledge.scientificConsensus);
assert.deepEqual(unchecked.errors, []);
assert(unchecked.states.length > 0);
const first = consolidation.consolidations[0];
assert(first);
const focus = { ...consolidation, consolidations: [{ ...first, confidenceAfter: 100 }] };
const validationFor = (status: "VALIDATED" | "INCONCLUSIVE" | "REJECTED" | "CHALLENGED", support: string[] = []) => ({
    ...validations, validations: [{
        theoryTitle: first.statement, sourcePatternRelation: first.sourcePatternRelation, status,
        supportingEvidenceIds: support, contradictoryEvidenceIds: status === "CHALLENGED" ? ["counter"] : [],
        contradictoryEvidence: status === "CHALLENGED" ? 1 : 0
    }] as Inputs[2]["validations"]
});
const noSupport = engine.build("no-support", focus, validationFor("VALIDATED"), knowledge.scientificConsensus);
assert.deepEqual(noSupport.errors, []);
assert.equal(noSupport.states[0].status, "EMERGING");
const positive = engine.build("support", focus, validationFor("VALIDATED", ["test-support"]), knowledge.scientificConsensus);
assert.deepEqual(positive.errors, []);
assert.equal(positive.states[0].status, "ESTABLISHED");

const previous = {
    ...positive, states: [{
        ...positive.states[0], contradictoryEvidenceIds: ["historical-counter"], contradictionCount: 1
    }]
};
const home = process.cwd();
const directory = await mkdtemp(join(tmpdir(), "oecl-group-a-history-"));
try {
    process.chdir(directory);
    const history = new ResearchHistoryManager();
    await history.save({ generatedAt: previous.generatedAt, knowledge: previous });
    const recovered = (await history.load())?.knowledge as typeof previous;
    assert.deepEqual(recovered, previous);
    const deferredCases: Array<[Inputs[2], string]> = [
        [{ ...validations, validations: [] }, "NOT_EVALUATED"],
        [validationFor("VALIDATED"), "VALIDATED"]
    ];
    for (const [validation, evaluated] of deferredCases) {
        const missingSupport = engine.build("pending", focus, validation, knowledge.scientificConsensus, recovered);
        assert.equal(missingSupport.states[0].status, recovered.states[0].status);
        assert.equal(missingSupport.states[0].validationStatus, evaluated);
        assert.equal(missingSupport.evolutions[0].evolutionType, "UNCHANGED");
        assert.deepEqual(missingSupport.states[0].supportingEvidenceIds, ["test-support"]);
    }
    const deferred = engine.build("deferred", focus, validationFor("INCONCLUSIVE"), knowledge.scientificConsensus, recovered);
    assert.deepEqual(deferred.errors, []);
    const [state] = deferred.states;
    const [evolution] = deferred.evolutions;
    assert.equal(state.status, recovered.states[0].status);
    assert.equal(evolution.currentStatus, evolution.previousStatus);
    assert.equal(evolution.evolutionType, "UNCHANGED");
    assert.equal(state.validationStatus, "INCONCLUSIVE");
    assert.equal(state.consecutiveStableCampaigns, recovered.states[0].consecutiveStableCampaigns);
    assert.equal(state.maturityLevel, recovered.states[0].maturityLevel);
    assert.equal(state.contradictionCount, 1);
    assert.deepEqual(state.supportingEvidenceIds, ["test-support"]);
    assert.deepEqual(state.contradictoryEvidenceIds, ["historical-counter"]);
    assert.equal(state.lastStatusChangeAt, recovered.states[0].lastStatusChangeAt);
    await history.save({ generatedAt: deferred.generatedAt, knowledge: deferred });
    const reloaded = (await history.load())?.knowledge as typeof deferred;
    assert.deepEqual(reloaded.states, deferred.states);
    const challenged = engine.build("challenge", focus, validationFor("CHALLENGED"), knowledge.scientificConsensus, reloaded);
    const rejected = engine.build("falsification", focus, validationFor("REJECTED"), knowledge.scientificConsensus, reloaded);
    assert.equal(challenged.states[0].status, "CHALLENGED");
    assert.equal(rejected.states[0].status, "REJECTED");
    console.log(JSON.stringify({ counts, archivedEvolutionStates: unchecked.states.length,
        before: recovered.states[0].status, after: state.status, evaluated: state.validationStatus,
        reviewed: challenged.states[0].status, falsified: rejected.states[0].status,
        memoryRoundTrip: "PASS" }, null, 2));
} finally {
    process.chdir(home);
    await rm(directory, { recursive: true, force: true });
}
