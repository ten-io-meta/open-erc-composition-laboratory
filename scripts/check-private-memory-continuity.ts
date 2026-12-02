import assert from "node:assert/strict";
import { mkdtemp, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ExportPipeline } from "../laboratory/orchestration/export-pipeline/ExportPipeline.js";
import { ScientificMemoryEngine } from "../laboratory/scientific-memory/ScientificMemoryEngine.js";
import type { ScientificMemoryResult } from "../laboratory/scientific-memory/ScientificMemoryResult.js";

async function main() {
    const privateRoot = await mkdtemp(join(await realpath(tmpdir()), "oecl-memory-"));
    const engine = new ScientificMemoryEngine();
    const directory = "scientific-memory-results";
    const filename = "OECL-V2-SCIENTIFIC-MEMORY.json";
    const policy = { privateRoot, continuityArtifacts: [directory + "/" + filename] };
    const first = await ExportPipeline.prepare(policy);
    const partial = await ExportPipeline.prepare(policy);
    await assert.rejects(partial.sealCampaign());
    const fixture = { states: [{
        knowledgeId: "synthetic-knowledge", confidence: 40, independentSources: 0, status: "EMERGING"
    }] } as Parameters<typeof engine.build>[1];
    const original = await engine.build("synthetic-first", fixture, null);
    assert.equal((await first.run([{ directory, filename, data: original }])).statistics.exported, 1);
    await assert.rejects(ExportPipeline.prepare({ privateRoot, previousCampaign: first.campaignDirectory }));
    const firstSeal = await first.sealCampaign();
    const second = await ExportPipeline.prepare({
        ...policy, previousCampaign: first.campaignDirectory, previousSealSha256: firstSeal
    });
    const restored = await second.readPrevious<ScientificMemoryResult>(directory, filename);
    assert.deepEqual(restored, original);
    const continued = await engine.build("synthetic-second", fixture, restored!.currentMemory);
    const entry = continued.currentMemory.entries[0];
    assert.equal(entry.firstCampaign, "synthetic-first");
    assert.equal(entry.lastCampaign, "synthetic-second");
    assert.equal(entry.campaignsObserved, 2);
    assert.deepEqual(entry.statusHistory, ["EMERGING", "EMERGING"]);
    const duplicate = await engine.build("synthetic-second", fixture, continued.currentMemory);
    assert.equal(duplicate.currentMemory.entries[0].campaignsObserved, 2);
    assert.equal(duplicate.currentMemory.entries[0].statusHistory.length, 2);
    const rejected = await ExportPipeline.prepare(policy);
    assert.equal((await rejected.run([{ directory, filename, data: continued, audience: "PUBLIC_SCIENTIFIC" }])).statistics.failed, 1);
    assert.equal((await second.run([{ directory, filename, data: continued }])).statistics.exported, 1);
    await assert.rejects(rejected.sealCampaign());
    const secondSeal = await second.sealCampaign();
    const options = { ...policy, previousCampaign: second.campaignDirectory, previousSealSha256: secondSeal };
    const reloaded = await ExportPipeline.prepare(options);
    assert.deepEqual(await reloaded.readPrevious(directory, filename), continued);
    await writeFile(join(privateRoot, second.campaignDirectory, directory, filename), "{}");
    await assert.rejects(ExportPipeline.prepare(options), /HASH_MISMATCH/);
    await writeFile(join(privateRoot, second.campaignDirectory, ".complete"), "{}");
    await assert.rejects(ExportPipeline.prepare(options), /SEAL_MISMATCH/);
    console.log("PASS tampered artifact, tampered seal and private reload, completion guard, accumulated genealogy, duplicate campaign, unauthorized publication");
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
