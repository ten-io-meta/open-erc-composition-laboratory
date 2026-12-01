import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { lstat, mkdir, mkdtemp, readFile, realpath, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { ExportPipeline } from "../laboratory/orchestration/export-pipeline/ExportPipeline.js";

async function main() {
    const scratch = await mkdtemp(join(await realpath(tmpdir()), "oecl-export-check-"));
    const privateRoot = join(scratch, "private");
    const publicRoot = join(scratch, "publication");
    const tracked = join(scratch, "tracked");
    for (const root of [privateRoot, publicRoot, tracked]) await mkdir(root, { mode: 0o700 });
    execFileSync("git", ["init", "-q", tracked]);
    const historical = join(tracked, "memory.json");
    await writeFile(historical, "historical");
    execFileSync("git", ["-C", tracked, "add", "memory.json"]);
    const alias = join(scratch, "alias");
    await symlink(tracked, alias);

    await assert.rejects(ExportPipeline.prepare({ privateRoot: tracked }), /VERSIONED/);
    await assert.rejects(ExportPipeline.prepare({ privateRoot: alias }), /INVALID/);
    await assert.rejects(ExportPipeline.prepare({
        privateRoot, publication: { root: privateRoot, artifacts: new Set() }
    }), /OVERLAP/);
    const marker = "OECL_SYNTHETIC_PRIVATE_MARKER";
    const artifact = { directory: "./memory", filename: "memory.json", data: { marker } };
    const pipeline = await ExportPipeline.prepare({ privateRoot });
    const first = await pipeline.run([artifact]);
    assert.equal(first.statistics.exported, 1);
    const [file] = first.exportedFiles;
    assert.equal((await lstat(file)).mode & 0o777, 0o600);
    assert.deepEqual(JSON.parse(await readFile(file, "utf8")), { marker });
    const redirect = join(dirname(dirname(file)), "redirect");
    await symlink(tracked, redirect);
    const rejected = await pipeline.run([
        { ...artifact, data: "overwrite" },
        { ...artifact, directory: "../tracked" },
        { ...artifact, filename: "../memory.json" },
        { ...artifact, directory: "redirect" },
        { ...artifact, audience: "PUBLIC_SCIENTIFIC" }
    ]);
    assert.equal(rejected.statistics.failed, 5);
    assert(!JSON.stringify(rejected).includes(marker));
    assert(!JSON.stringify(rejected).includes(scratch));
    assert.deepEqual(JSON.parse(await readFile(file, "utf8")), { marker });
    assert.equal(await readFile(historical, "utf8"), "historical");

    const approved = await ExportPipeline.prepare({
        privateRoot, publication: { root: publicRoot, artifacts: new Set(["evidence/measurement.json"]) }
    });
    const publication = await approved.run([
        { ...artifact, audience: "PUBLIC_SCIENTIFIC" },
        { directory: "./evidence", filename: "measurement.json", data: { measurement: 42 }, audience: "PUBLIC_SCIENTIFIC" }
    ]);
    assert.equal(publication.statistics.failed, 1);
    assert.equal(publication.statistics.exported, 1);
    assert.deepEqual(JSON.parse(await readFile(publication.exportedFiles[0], "utf8")), { measurement: 42 });
    console.log("PASS private storage, explicit publication, tracked paths, traversal, symlinks, no overwrite and redaction");
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
