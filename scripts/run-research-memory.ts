import { mkdir, readFile, writeFile, rename, realpath, lstat } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname, join, resolve } from "node:path";

import { validatePrivateResearchRoot } from "../laboratory/orchestration/export-pipeline/ExportPipeline.js";
import type { ResearchMemory } from "../laboratory/research-memory/ResearchMemory.js";
import type { ResearchMemoryResult } from "../laboratory/research-memory/ResearchMemoryResult.js";
import type { KnowledgeResult } from "../laboratory/research-knowledge/KnowledgeResult.js";
import { ResearchMemoryEngine } from "../laboratory/research-memory/ResearchMemoryEngine.js";
import { ResearchMemoryLoader } from "../laboratory/research-memory/ResearchMemoryLoader.js";

/**
 * Legacy cumulative research memory, not a sealed V2 campaign.
 * Use the same external, owner-only, non-versioned root policy as V2.
 * Historical public fixtures remain public; importing them is opt-in.
 */
async function privateMemoryDirectory(): Promise<string> {
    const configured = process.env.OECL_PRIVATE_RESEARCH_ROOT;
    if (!configured) throw new Error("OECL_PRIVATE_RESEARCH_ROOT_REQUIRED");
    const root = await validatePrivateResearchRoot(configured);
    const directory = join(root, "research-memory");
    await mkdir(directory, { recursive: true, mode: 0o700 });
    return validatePrivateResearchRoot(directory);
}

async function privateFileExists(path: string): Promise<boolean> {
    const info = await lstat(path).catch((error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") return null;
        throw error;
    });
    if (!info) return false;
    if (!info.isFile() || info.uid !== process.getuid?.() ||
        (info.mode & 0o077) !== 0 || info.nlink !== 1 ||
        await realpath(path) !== path) {
        throw new Error("OECL_PRIVATE_MEMORY_FILE_UNSAFE");
    }
    return true;
}

async function writePrivateJson(path: string, object: unknown): Promise<void> {
    await validatePrivateResearchRoot(dirname(path));
    await privateFileExists(path);
    const temporary = path + ".tmp-" + randomUUID();
    try {
        await writeFile(temporary, JSON.stringify(object, null, 4) + "\n", {
            mode: 0o600, flag: "wx"
        });
        await rename(temporary, path);
    } catch (error) {
        const { unlink } = await import("node:fs/promises");
        await unlink(temporary).catch(() => undefined);
        throw error;
    }
}

async function main() {
    console.log("OECL Research Memory — PRIVATE output");
    const repo = await realpath(process.cwd());
    const directory = await privateMemoryDirectory();
    const memoryPath = join(directory, "OECL-V2-RESEARCH-MEMORY.json");
    const sourceId = process.env.OECL_RESEARCH_SOURCE_ID || "DOI-0001";
    if (!/^[A-Za-z0-9._-]{1,100}$/.test(sourceId)) {
        throw new Error("INVALID_RESEARCH_SOURCE_IDENTIFIER");
    }

    const input = resolve(process.env.OECL_RESEARCH_KNOWLEDGE_INPUT ??
        join(repo, "research-knowledge-results/OECL-V2-RESEARCH-KNOWLEDGE.json"));
    const knowledge = JSON.parse(await readFile(input, "utf8")) as KnowledgeResult;
    if (!knowledge?.knowledge || !Array.isArray(knowledge.knowledge.entries)) {
        throw new Error("RESEARCH_KNOWLEDGE_INPUT_INVALID");
    }

    const loader = new ResearchMemoryLoader();
    const resultPath = join(directory, "OECL-V2-RESEARCH-MEMORY-RESULT.json");
    const hasMemory = await privateFileExists(memoryPath);
    const hasResult = await privateFileExists(resultPath);
    if (hasMemory !== hasResult) throw new Error("OECL_PRIVATE_MEMORY_INCOMPLETE");
    let previous: ResearchMemory | null = null;
    if (hasMemory) {
        previous = JSON.parse(await readFile(memoryPath, "utf8")) as ResearchMemory;
        const priorResult = JSON.parse(await readFile(resultPath, "utf8")) as ResearchMemoryResult;
        if (!previous || !Array.isArray(previous.timelines) ||
            JSON.stringify(priorResult.memory) !== JSON.stringify(previous)) {
            throw new Error("OECL_PRIVATE_MEMORY_INCONSISTENT");
        }
    }
    if (!previous && process.env.OECL_RESEARCH_SEED_PUBLIC_HISTORY === "1") {
        // Explicit opt-in: the existing public data is NOT confidential.
        previous = await loader.load(
            join(repo, "research-memory-results/OECL-V2-RESEARCH-MEMORY.json")
        );
        console.log("Seeded from historic PUBLIC research memory fixture");
    }

    const result = new ResearchMemoryEngine().update(
        previous, knowledge.knowledge, sourceId
    );
    if (result.errors.length) {
        throw new Error("RESEARCH_MEMORY_ENGINE_FAILED");
    }

    await writePrivateJson(memoryPath, result.memory);
    await writePrivateJson(resultPath, result);

    // No client identifiers, input content, memory metrics or private
    // filesystem paths are logged; CI and hosted logs may be public.
    console.log("OECL_PRIVATE_RESEARCH_MEMORY_PASS", JSON.stringify({
        storage: "PRIVATE_RESEARCH_ROOT_NOT_TRACKED_PUBLIC_RESULTS",
        publicHistoricalDataChanged: false,
    }));
}
main().catch(() => {
    console.error("OECL_PRIVATE_RESEARCH_MEMORY_FAILED");
    process.exitCode = 1;
});
