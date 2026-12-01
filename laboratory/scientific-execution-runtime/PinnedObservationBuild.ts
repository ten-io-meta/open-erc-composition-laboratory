import type { ObservationPlan } from "./SupervisedObservation.js";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, posix } from "node:path";
import { promisify } from "node:util";

export interface PinnedObservationBuild {
    compilerVersion: string;
    compilerSha256: string;
    sources: string[];
    entry: string;
    contract: string;
    evmVersion: "paris";
}

const exec = promisify(execFile);
const digest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

export async function buildObservationCode(
    checkout: string, revision: string, build: PinnedObservationBuild
): Promise<{ runtimeSha256: string; methods: Record<string, string> }> {
    if (!/^[a-f0-9]{40}$/.test(revision) || build.evmVersion !== "paris" ||
        !build.sources.includes(build.entry) || !build.sources.length || new Set(build.sources).size !== build.sources.length) {
        throw new Error("OECL_OBSERVATION_BUILD_SPEC");
    }
    const require = createRequire(join(process.cwd(), "integrations/secure-evm-toolchain/package.json"));
    const compilerPath = require.resolve("solc/soljson.js");
    if (digest(await readFile(compilerPath)) !== build.compilerSha256) throw new Error("OECL_OBSERVATION_COMPILER_DIGEST");
    const compiler = require("solc");
    if (compiler.version() !== build.compilerVersion) throw new Error("OECL_OBSERVATION_COMPILER_VERSION");
    const sources: Record<string, { content: string }> = Object.create(null);
    for (const path of [...build.sources].sort()) {
        if (!/^[a-zA-Z0-9_][a-zA-Z0-9_./-]*\.sol$/.test(path) || posix.normalize(path) !== path) {
            throw new Error("OECL_OBSERVATION_SOURCE_PATH");
        }
        const { stdout } = await exec("git", ["show", revision + ":" + path], { cwd: checkout });
        sources[path] = { content: stdout };
    }
    const result = JSON.parse(compiler.compile(JSON.stringify({
        language: "Solidity", sources,
        settings: {
            evmVersion: build.evmVersion,
            optimizer: { enabled: false },
            outputSelection: { "*": { "*": ["evm.deployedBytecode", "evm.methodIdentifiers"] } }
        }
    })));
    if (result.errors?.some((entry: { severity: string }) => entry.severity === "error")) {
        throw new Error("OECL_OBSERVATION_COMPILATION");
    }
    const artifact = result.contracts?.[build.entry]?.[build.contract]?.evm;
    const runtime = artifact?.deployedBytecode;
    if (!runtime || !/^(?:[0-9a-f]{2})+$/i.test(runtime.object) ||
        Object.keys(runtime.immutableReferences ?? {}).length ||
        Object.keys(runtime.linkReferences ?? {}).length) {
        throw new Error("OECL_OBSERVATION_LINKED_RUNTIME_UNSUPPORTED");
    }
    return { runtimeSha256: digest(Buffer.from(runtime.object, "hex")), methods: artifact.methodIdentifiers };
}

// Only this exact conditional equality is qualified by the current producer.
// Claims about behavior across implementations remain outside its scope.
export function observationClaim(plan: ObservationPlan): string {
    return `Within ${plan.scope}, after transaction ${plan.transactionData}, measurement ${plan.measurementData} equals ${plan.expectedAfter} given prior value ${plan.expectedBefore}`;
}
