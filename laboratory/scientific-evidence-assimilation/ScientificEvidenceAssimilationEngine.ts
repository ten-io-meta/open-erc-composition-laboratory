import type {
    ScientificKnowledgeEvolutionResult
} from "../scientific-knowledge-evolution/ScientificKnowledgeEvolutionResult.js";

import type {
    ScientificKnowledgeState
} from "../scientific-knowledge-evolution/ScientificKnowledgeState.js";

import type {
    ScientificKnowledgeEvidenceMatch
} from "../scientific-knowledge-evidence-matcher/ScientificKnowledgeEvidenceMatch.js";

import type {
    ScientificKnowledgeEvidenceMatchResult
} from "../scientific-knowledge-evidence-matcher/ScientificKnowledgeEvidenceMatchResult.js";

import type {
    ScientificEvidenceAssimilation
} from "./ScientificEvidenceAssimilation.js";

import type {
    ScientificEvidenceAssimilationResult
} from "./ScientificEvidenceAssimilationResult.js";

/**
 * Trusted in-process adapter. Resolve the matched observation against acquisition
 * evidence and check its binding to the claim and scope before returning an anchor.
 * Values must be canonical and independent of packaging and operational aliases.
 */
export type ScientificObservationVerifier = (
    match: Readonly<ScientificKnowledgeEvidenceMatch>
) => { acquisition: string; position: string; scope: string } | null;

const observationIdentityPrefix = "oecl-observation-v1:";

export class ScientificEvidenceAssimilationEngine {

    build(
        campaignId: string,
        evolution: ScientificKnowledgeEvolutionResult,
        matches: ScientificKnowledgeEvidenceMatchResult,
        verifyObservation?: ScientificObservationVerifier
    ): ScientificEvidenceAssimilationResult {

        try {

            const generatedAt =
                new Date().toISOString();

            const assimilations:
                ScientificEvidenceAssimilation[] = [];

            const matchesByKnowledgeId =
                this.indexMatchesByKnowledgeId(
                    matches.matches ?? []
                );

            let assimilationCounter = 1;

            let supportingEvidenceAdded = 0;

            let contradictoryEvidenceAdded = 0;

            const states:
                ScientificKnowledgeState[] =
                    (evolution.states ?? []).map(
                        state => {

                            const stateMatches =
                                matchesByKnowledgeId.get(
                                    state.knowledgeId
                                ) ?? [];

                            if (stateMatches.length === 0) {

                                return this.cloneState(
                                    state
                                );

                            }

                            const supportingEvidenceIds =
                                new Set(
                                    state.supportingEvidenceIds ?? []
                                );

                            const contradictoryEvidenceIds =
                                new Set(
                                    state.contradictoryEvidenceIds ?? []
                                );

                            const supportingEvidenceIdentities =
    new Set(
        state.supportingEvidenceIdentities ?? []
    );

const contradictoryEvidenceIdentities =
    new Set(
        state.contradictoryEvidenceIdentities ?? []
    );

const supportingEvidenceRepositories =
    new Set(
        state.supportingEvidenceRepositories ?? []
    );

const contradictoryEvidenceRepositories =
    new Set(
        state.contradictoryEvidenceRepositories ?? []
    );

let contradictionCount =
                                Math.max(
                                    0,
                                    Number(
                                        state.contradictionCount ?? 0
                                    )
                                );

                            for (
                                const match
                                of stateMatches
                            ) {

                                const assimilationId =
                                    `SCIENTIFIC-EVIDENCE-ASSIMILATION-${String(
                                        assimilationCounter++
                                    ).padStart(5, "0")}`;

                                const evidenceIdentity =
    [
        match.experimentId,
        match.executionPlanId,
        match.executionTaskId,
        match.stepId,
        match.feedbackAction
    ].join(":");


const anchor = verifyObservation?.(match);
const validAnchor = anchor !== null && anchor !== undefined &&
    [anchor.acquisition, anchor.position, anchor.scope].every(
        part => typeof part === "string" && part.trim() === part && part.length > 0
    );
const observationIdentity = validAnchor
    ? observationIdentityPrefix + JSON.stringify([anchor.acquisition, anchor.position])
    : undefined;
const unresolved = !validAnchor;
const registrationIdentity = validAnchor
    ? observationIdentityPrefix + JSON.stringify([anchor.acquisition, anchor.position, anchor.scope])
    : evidenceIdentity;
const reinterpretation = Boolean(validAnchor && (
    (match.feedbackAction === "CHALLENGE" && supportingEvidenceIdentities.has(registrationIdentity)) ||
    (match.feedbackAction === "STRENGTHEN" && contradictoryEvidenceIdentities.has(registrationIdentity))
));
const observationDiagnostics = {
    observationIdentityStatus: observationIdentity === undefined
        ? "UNRESOLVED" as const
        : "VERIFIED" as const,
    observationIdentity,
    reinterpretation
};

const knownAdministrativeId = supportingEvidenceIds.has(match.evidenceId) ||
    contradictoryEvidenceIds.has(match.evidenceId);
const knownRegistration = supportingEvidenceIdentities.has(registrationIdentity) ||
    contradictoryEvidenceIdentities.has(registrationIdentity);
const administrativeCollision = validAnchor && knownAdministrativeId && !knownRegistration;
const alreadyRegistered = knownRegistration || knownAdministrativeId;
const heldForIdentity = administrativeCollision || (unresolved && !alreadyRegistered);

const previouslyObservedRepositories =
    new Set(
        [
            ...supportingEvidenceRepositories,
            ...contradictoryEvidenceRepositories
        ]
    );


const replicationClassification =
    (match.feedbackAction === "HOLD" || heldForIdentity)
        ? "NOT_APPLICABLE" as const
        : alreadyRegistered
            ? "DUPLICATE" as const
            : !match.repository
                ? "SOURCE_PROVENANCE_UNKNOWN" as const
                : previouslyObservedRepositories.size === 0
                    ? "FIRST_REPOSITORY_OBSERVATION" as const
                    : previouslyObservedRepositories.has(match.repository)
                        ? "SAME_REPOSITORY_REPLICATION" as const
                        : "CROSS_REPOSITORY_EVIDENCE" as const;


if (
    match.feedbackAction === "HOLD" || heldForIdentity
) {

    assimilations.push({

        assimilationId,

        knowledgeId:
            state.knowledgeId,

        ...observationDiagnostics,
        evidenceIdentity,

        evidenceId:
            match.evidenceId,

        repository:
            match.repository,

        action:
            match.feedbackAction,

        replicationClassification,

        assimilated:
            false,

        explanation:
            `Evidence ${match.evidenceId} was matched to ` +
            `scientific knowledge ${state.knowledgeId}, but ` +
            (administrativeCollision
                ? "the evidence ID is already registered without a binding to this verified observation and scope."
                : unresolved
                    ? "its observation identity could not be verified."
                    : "the feedback action is HOLD.")

    });

    continue;

}


                                if (alreadyRegistered) {
                                    assimilations.push({

                                        assimilationId,

                                        knowledgeId:
                                            state.knowledgeId,

                                        ...observationDiagnostics,
                                        evidenceIdentity,

                                                                                evidenceId:
                                            match.evidenceId,

                                        repository:
    match.repository,

action:
    match.feedbackAction,

replicationClassification,

                                        assimilated:
                                            false,

                                        explanation:
                                            reinterpretation
                                                ? "Alternate interpretation of an existing observation. No new primary evidence was counted."
                                                : `Evidence ${match.evidenceId} was not assimilated ` +
                                                    `because it was already registered in scientific knowledge ${state.knowledgeId}.`

                                    });

                                    continue;

                                }

                                if (
                                    match.feedbackAction ===
                                    "STRENGTHEN"
                                ) {

                                    supportingEvidenceIds.add(
                                        match.evidenceId
                                    );
                                    supportingEvidenceIdentities.add(
    registrationIdentity
);

if (match.repository) {
    supportingEvidenceRepositories.add(
        match.repository
    );
}

supportingEvidenceAdded++;

                                    assimilations.push({

                                        assimilationId,

                                        knowledgeId:
                                            state.knowledgeId,

                                        ...observationDiagnostics,
                                        evidenceIdentity,

                                                                                evidenceId:
                                            match.evidenceId,

                                        repository:
    match.repository,

action:
    match.feedbackAction,

replicationClassification,

                                        assimilated:
                                            true,

                                        explanation:
                                            `Supporting execution evidence ${match.evidenceId} ` +
                                            `was assimilated into scientific knowledge ` +
                                            `${state.knowledgeId}. Confidence, independent ` +
                                            `source count, maturity and status were not changed.`

                                    });

                                    continue;

                                }

                                contradictoryEvidenceIds.add(
                                    match.evidenceId
                                );

                                contradictoryEvidenceIdentities.add(
    registrationIdentity
);

if (match.repository) {
    contradictoryEvidenceRepositories.add(
        match.repository
    );
}

contradictionCount++;

                                contradictoryEvidenceAdded++;

                                                                assimilations.push({

                                    assimilationId,

                                    knowledgeId:
                                        state.knowledgeId,

                                    ...observationDiagnostics,
                                    evidenceIdentity,

                                    evidenceId:
                                        match.evidenceId,

                                    repository:
    match.repository,

action:
    match.feedbackAction,

replicationClassification,

                                    assimilated:
                                        true,

                                    explanation:
                                        `Challenging execution evidence ${match.evidenceId} ` +
                                        `was assimilated into scientific knowledge ` +
                                        `${state.knowledgeId}. Contradiction pressure was ` +
                                        `increased without recalculating confidence, ` +
                                        `maturity or scientific status.`

                                });

                            }

                            return {

                                ...this.cloneState(
                                    state
                                ),

                                supportingEvidenceIds:
                                    Array.from(
                                        supportingEvidenceIds
                                    ),

                                contradictoryEvidenceIds:
                                    Array.from(
                                        contradictoryEvidenceIds
                                    ),

                                supportingEvidenceIdentities:
    Array.from(
        supportingEvidenceIdentities
    ),

contradictoryEvidenceIdentities:
    Array.from(
        contradictoryEvidenceIdentities
    ),

supportingEvidenceRepositories:
    Array.from(
        supportingEvidenceRepositories
    ),

contradictoryEvidenceRepositories:
    Array.from(
        contradictoryEvidenceRepositories
    ),

contradictionCount

                            };

                        }
                    );

            const assimilated =
                assimilations.filter(
                    item =>
                        item.assimilated
                ).length;

            return {

                generatedAt,

                campaignId,

                assimilations,

                states,

                statistics: {

                    total:
                        assimilations.length,

                    assimilated,

                    unchanged:
                        assimilations.length -
                        assimilated,

                    supportingEvidenceAdded,

                    contradictoryEvidenceAdded

                },

                errors: []

            };

        } catch (error) {

            return {

                generatedAt:
                    new Date().toISOString(),

                campaignId,

                assimilations: [],

                states: [],

                statistics: {

                    total: 0,

                    assimilated: 0,

                    unchanged: 0,

                    supportingEvidenceAdded: 0,

                    contradictoryEvidenceAdded: 0

                },

                errors: [

                    error instanceof Error
                        ? error.message
                        : String(error)

                ]

            };

        }

    }

    private indexMatchesByKnowledgeId(
        matches:
            ScientificKnowledgeEvidenceMatch[]
    ): Map<
        string,
        ScientificKnowledgeEvidenceMatch[]
    > {

        const index =
            new Map<
                string,
                ScientificKnowledgeEvidenceMatch[]
            >();

        for (
            const match
            of matches
        ) {

            if (
                match.matchStatus !== "MATCHED" ||
                !match.knowledgeId
            ) {

                continue;

            }

            const current =
                index.get(
                    match.knowledgeId
                ) ?? [];

            current.push(
                match
            );

            index.set(
                match.knowledgeId,
                current
            );

        }

        return index;

    }

    private cloneState(
        state:
            ScientificKnowledgeState
    ): ScientificKnowledgeState {

        return {

            ...state,

            supportingEvidenceIds:
                [
                    ...(state.supportingEvidenceIds ?? [])
                ],

            contradictoryEvidenceIds:
                [
                    ...(state.contradictoryEvidenceIds ?? [])
                ],

            confidenceHistory:
                [
                    ...(state.confidenceHistory ?? [])
                ],

            sourceHistory:
                [
                    ...(state.sourceHistory ?? [])
                ],

            statusHistory:
                [
                    ...(state.statusHistory ?? [])
                ],

            trajectory:
                [
                    ...(state.trajectory ?? [])
                ]

        };

    }

}