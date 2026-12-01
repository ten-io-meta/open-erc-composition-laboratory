import type { PinnedObservationBuild } from "./PinnedObservationBuild.js";
import type { ObservationPlan } from "./SupervisedObservation.js";
import type {
    ScientificJointContractHarnessRecipeRegistration
} from "../scientific-joint-contract-harness/ScientificJointContractHarnessRecipeRegistration.js";


export interface ScientificExecutionRuntimeOptions {
    /** Set by the pipeline after binding the preregistered procedure to knowledge. */
    exactCounterevidenceBound?: boolean;

    supervisedHardhat?: {
        targetId: string;
        build: PinnedObservationBuild;
        checkout?: string;
        repository: string;
        filePath: string;
        selector: string;
        plan: Readonly<ObservationPlan>;
        trustedPlanSha256: string;
    };


    /*
     * When either composition workspace option is supplied,
     * COMPOSITION_EXECUTION advances from requirement admission
     * to physical bilateral workspace materialization.
     */
    compositionWorkspaceRoot?:
        string;

    compositionRemoteUrls?:
        Record<
            string,
            string
        >;

    /*
     * Operational recipes are supplied only after scientific
     * discovery has already produced a composition requirement.
     *
     * The runtime does not own or discover these registrations.
     */
    compositionRecipeRegistrations?:
        ScientificJointContractHarnessRecipeRegistration[];

}
