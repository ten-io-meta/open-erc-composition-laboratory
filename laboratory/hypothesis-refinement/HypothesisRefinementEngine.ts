import type { RefinedHypothesis } from "./RefinedHypothesis.js";
import type { HypothesisRefinementResult } from "./HypothesisRefinementResult.js";

import { createHash } from "node:crypto";

export interface SourceBehavior {
    scope: string;
    control: string;
    signature: string;
    mechanism: string;
    outcome: string;
    source: { sha256: string; unit: string; location: string };
}

export interface DiscrepancyEvidence {
    observation: { verified: boolean; id: string; scope: string; expected: string; observed: string };
    sourceBehaviors: readonly SourceBehavior[];
}

export interface GroundedExplanation {
    id: string;
    assertion: string;
    grounding: string;
    references: Array<SourceBehavior["source"] | { observationId: string }>;
    conditions: string[];
    scope: string;
    predictions: Record<string, string>;
    limitations: string[];
}

export class HypothesisRefinementEngine {

    build(
        questions: any,
        evidenceByQuestion?: ReadonlyMap<string, DiscrepancyEvidence>
    ): HypothesisRefinementResult {

        const refinedHypotheses: RefinedHypothesis[] = [];

        let counter = 1;

        for (const question of questions.questions ?? []) {

            const text = String(question.question ?? "");
            const rationale = String(question.rationale ?? "");

            const action = this.actionFor(
                question.sourceType,
                text,
                rationale
            );

            const refinement: RefinedHypothesis = {
                refinedHypothesisId:
                    `REFINED-HYP-${String(counter++).padStart(5, "0")}`,

                sourceQuestionId:
                    question.questionId,

                sourceType:
                    question.sourceType,

                originalQuestion:
                    text,

                refinedStatement:
                    this.refineStatement(text),

                action,

                priority:
                    question.priority,

                rationale:
                    `Generated from research question ${question.questionId}: ${rationale}`
            };
            const evidence = evidenceByQuestion?.get(question.questionId);
            if (evidence) {
                refinement.explanations = this.explainDiscrepancy(refinement, evidence.observation, evidence.sourceBehaviors);
            }
            refinedHypotheses.push(refinement);

        }

        return {
            generatedAt: new Date().toISOString(),
            refinedHypotheses,
            statistics: {
                total: refinedHypotheses.length,
                refine: refinedHypotheses.filter(item => item.action === "REFINE").length,
                split: refinedHypotheses.filter(item => item.action === "SPLIT").length,
                strengthen: refinedHypotheses.filter(item => item.action === "STRENGTHEN").length,
                investigate: refinedHypotheses.filter(item => item.action === "INVESTIGATE").length
            },
            errors: []
        };

    }

    explainDiscrepancy(
        hypothesis: RefinedHypothesis,
        observation: DiscrepancyEvidence["observation"],
        sourceBehaviors: readonly SourceBehavior[]
    ): GroundedExplanation[] {
        if (hypothesis.action !== "SPLIT" || !observation.verified ||
            !observation.id || observation.expected === observation.observed) return [];

        const alternatives = new Map<string, GroundedExplanation>();
        for (const fact of sourceBehaviors) {
            if (fact.scope !== observation.scope || !fact.control || !fact.outcome || !fact.signature ||
                !fact.mechanism || !fact.source.unit || !/^\d+:\d+:\d+$/.test(fact.source.location) ||
                !/^[a-f0-9]{64}$/.test(fact.source.sha256)) continue;
            const identity = [fact.scope, fact.signature, fact.control, fact.mechanism, fact.outcome];
            const id = createHash("sha256").update(JSON.stringify(identity)).digest("hex");
            const prior = alternatives.get(id);
            if (prior) {
                if (!prior.references.some(reference => "sha256" in reference &&
                    reference.sha256 === fact.source.sha256 && reference.unit === fact.source.unit &&
                    reference.location === fact.source.location)) prior.references.push(fact.source);
                continue;
            }
            alternatives.set(id, {
                id, scope: fact.scope,
                assertion: `${fact.signature} produces ${fact.outcome} under ${fact.control}.`,
                grounding: fact.mechanism,
                references: [fact.source, { observationId: observation.id }],
                conditions: [fact.control],
                predictions: { [fact.control]: fact.outcome },
                limitations: ["Source-derived for the exact reviewed scope.",
                    "The reference observation motivated the investigation and does not independently establish the mechanism."]
            });
        }
        return Array.from(alternatives.values());
    }

    private actionFor(
        sourceType: string,
        question: string,
        rationale: string
    ): RefinedHypothesis["action"] {

        const text =
            `${sourceType} ${question} ${rationale}`.toLowerCase();

        if (text.includes("contradiction")) {
            return "SPLIT";
        }

        if (
            text.includes("preliminary") ||
            text.includes("beyond preliminary") ||
            text.includes("low_confidence")
        ) {
            return "INVESTIGATE";
        }

        if (
            text.includes("strengthen") ||
            text.includes("additional independent evidence")
        ) {
            return "STRENGTHEN";
        }

        return "REFINE";

    }

    private refineStatement(
        question: string
    ): string {

        return question
            .replace(/^What additional independent evidence would strengthen/i, "Hypothesis requires stronger independent evidence for")
            .replace(/^What evidence is needed to move/i, "Hypothesis requires additional evidence to move")
            .replace(/\?$/, ".")
            .trim();

    }

}