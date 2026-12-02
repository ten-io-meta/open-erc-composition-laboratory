import { createHash } from "node:crypto";
import { lstat, mkdir, mkdtemp, readFile, realpath, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import type { ExportDefinition } from "./ExportDefinition.js";
import type { ExportPipelineResult } from "./ExportPipelineResult.js";

export interface ExportPolicy {
    privateRoot: string;
    previousCampaign?: string;
    previousSealSha256?: string;
    continuityArtifacts?: readonly string[];
    publication?: {
        root: string;
        artifacts: ReadonlySet<string>;
    };
}

async function exportRoot(path: string, privateDirectory: boolean): Promise<string> {
    if (!isAbsolute(path) || await realpath(path).catch(() => null) !== resolve(path)) {
        throw new Error("OECL_EXPORT_ROOT_INVALID");
    }
    const root = resolve(path);
    const info = await lstat(root);
    const fromWorkspace = relative(await realpath(process.cwd()), root);
    if (!info.isDirectory() || info.uid !== process.getuid?.() ||
        (info.mode & (privateDirectory ? 0o077 : 0o022)) !== 0 ||
        (!fromWorkspace || (!isAbsolute(fromWorkspace) && fromWorkspace !== ".." &&
            !fromWorkspace.startsWith(".." + sep)))) {
        throw new Error("OECL_EXPORT_ROOT_UNSAFE");
    }
    for (let path = root; ; path = dirname(path)) {
        const gitEntry = await lstat(join(path, ".git")).catch(missing);
        if (gitEntry && (!gitEntry.isDirectory() || await lstat(join(path, ".git", "HEAD")).catch(missing))) {
            throw new Error("OECL_EXPORT_ROOT_VERSIONED");
        }
        if (dirname(path) === path) break;
    }
    return root;
}

/** Shared boundary for private research storage, including the legacy memory CLI. */
export async function validatePrivateResearchRoot(path: string): Promise<string> {
    return exportRoot(path, true);
}

function missing(error: NodeJS.ErrnoException): null {
    if (error.code === "ENOENT") return null;
    throw new Error("OECL_EXPORT_ROOT_INVALID");
}

const segment = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;

const sha256 = (bytes: string | Buffer) => createHash("sha256").update(bytes).digest("hex");

export class ExportPipeline {
    private readonly privateWrites = new Map<string, string>();
    private exportFailed = false;
    private sealed = false;
    private running = false;
    static async prepare(policy: ExportPolicy): Promise<ExportPipeline> {
        const privateRoot = await validatePrivateResearchRoot(policy.privateRoot);
        const publicationRoot = policy.publication && await exportRoot(policy.publication.root, false);
        if (publicationRoot) {
            for (const [parent, child] of [[privateRoot, publicationRoot], [publicationRoot, privateRoot]]) {
                const rel = relative(parent, child);
                if (!rel || (!isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + sep))) {
                    throw new Error("OECL_EXPORT_ROOTS_OVERLAP");
                }
            }
        }
        const required = new Set(policy.continuityArtifacts);
        for (const artifact of required) {
            const parts = artifact.split("/");
            if (parts.length !== 2 || parts.some(part => !segment.test(part))) {
                throw new Error("OECL_HISTORY_PATH_INVALID");
            }
        }
        let previousFiles: Map<string, Buffer> | undefined;
        let previousDirectory: string | undefined;
        if (policy.previousCampaign !== undefined) {
            if (!/^campaign-[a-zA-Z0-9]{6}$/.test(policy.previousCampaign)) {
                throw new Error("OECL_PREVIOUS_CAMPAIGN_INVALID");
            }
            previousDirectory = join(privateRoot, policy.previousCampaign);
            const seal = await ExportPipeline.readPrivateFile(previousDirectory, ".complete");
            if (sha256(seal) !== policy.previousSealSha256) throw new Error("OECL_HISTORY_SEAL_MISMATCH");
            const manifest = JSON.parse(seal.toString("utf8")) as { campaign: string; artifacts: Record<string, string> };
            if (manifest.campaign !== policy.previousCampaign || !manifest.artifacts) {
                throw new Error("OECL_HISTORY_SEAL_MISMATCH");
            }
            previousFiles = new Map();
            for (const artifact of required) {
                const bytes = await ExportPipeline.readPrivateFile(previousDirectory, artifact);
                if (sha256(bytes) !== manifest.artifacts[artifact]) throw new Error("OECL_HISTORY_HASH_MISMATCH");
                previousFiles.set(artifact, bytes);
            }
        }
        return new ExportPipeline(
            await mkdtemp(join(privateRoot, "campaign-")),
            previousFiles,
            required,
            publicationRoot,
            new Set(policy.publication?.artifacts)
        );
    }

    private constructor(
        private readonly privateDirectory: string,
        private readonly previousFiles: ReadonlyMap<string, Buffer> | undefined,
        private readonly required: ReadonlySet<string>,
        private readonly publicationRoot: string | undefined,
        private readonly approvedArtifacts: ReadonlySet<string>
    ) {}

    get campaignDirectory(): string {
        return this.privateDirectory.split(sep).at(-1)!;
    }

    private static async readPrivateFile(root: string, name: string): Promise<Buffer> {
        try {
            const file = join(root, name);
            const rootInfo = await lstat(root);
            const info = await lstat(file);
            if (!rootInfo.isDirectory() || rootInfo.uid !== process.getuid?.() ||
                (rootInfo.mode & 0o077) !== 0 || !info.isFile() ||
                info.uid !== process.getuid?.() || (info.mode & 0o077) !== 0 ||
                await realpath(file) !== file) throw new Error();
            return await readFile(file);
        } catch {
            throw new Error("OECL_PRIVATE_HISTORY_UNAVAILABLE");
        }
    }

    async readPrevious<T>(directory: string, filename: string): Promise<T | null> {
        if (!this.previousFiles) return null;
        if (!segment.test(directory) || !segment.test(filename)) throw new Error("OECL_HISTORY_PATH_INVALID");
        const bytes = this.previousFiles.get(directory + "/" + filename);
        if (bytes === undefined) throw new Error("OECL_PRIVATE_HISTORY_UNAVAILABLE");
        return JSON.parse(bytes.toString("utf8")) as T;
    }

    async sealCampaign(): Promise<string> {
        if (this.running || this.exportFailed) throw new Error("OECL_CAMPAIGN_INCOMPLETE");
        if (this.sealed) throw new Error("OECL_CAMPAIGN_ALREADY_SEALED");
        this.sealed = true;
        const artifacts: Record<string, string> = {};
        for (const name of this.required) {
            const digest = this.privateWrites.get(name);
            const bytes = await ExportPipeline.readPrivateFile(this.privateDirectory, name);
            if (!digest || sha256(bytes) !== digest) throw new Error("OECL_CAMPAIGN_INCOMPLETE");
            artifacts[name] = digest;
        }
        const seal = JSON.stringify({ campaign: this.campaignDirectory, artifacts });
        await writeFile(join(this.privateDirectory, ".complete"), seal, { flag: "wx", mode: 0o600 });
        return sha256(seal);
    }

    async run(outputs: ReadonlyArray<ExportDefinition>): Promise<ExportPipelineResult> {
        if (this.sealed) throw new Error("OECL_CAMPAIGN_ALREADY_SEALED");
        if (this.running) throw new Error("OECL_EXPORT_ALREADY_RUNNING");
        this.running = true;
        try {
            return await this.writeOutputs(outputs);
        } finally {
            this.running = false;
        }
    }

    private async writeOutputs(outputs: ReadonlyArray<ExportDefinition>): Promise<ExportPipelineResult> {
        const exportedFiles: string[] = [];
        const errors: string[] = [];
        let publicationDirectory: string | undefined;

        for (const output of outputs) {
            try {
                const directory = output.directory.replace(/^\.\//, "");
                if (!segment.test(directory) || !segment.test(output.filename)) {
                    throw new Error("OECL_EXPORT_INVALID_ARTIFACT_PATH");
                }
                let destination = this.privateDirectory;
                if (output.audience === "PUBLIC_SCIENTIFIC") {
                    if (!this.publicationRoot || !this.approvedArtifacts.has(directory + "/" + output.filename)) {
                        throw new Error("OECL_EXPORT_PUBLICATION_NOT_AUTHORIZED");
                    }
                    publicationDirectory ??= await mkdtemp(join(this.publicationRoot, "campaign-"));
                    destination = publicationDirectory;
                }
                if (await realpath(destination) !== destination) throw new Error("OECL_EXPORT_DESTINATION_UNSAFE");
                const folder = join(destination, directory);
                await mkdir(folder, { recursive: true, mode: 0o700 });
                if (await realpath(folder) !== folder) throw new Error("OECL_EXPORT_DESTINATION_UNSAFE");
                const path = join(folder, output.filename);
                const bytes = JSON.stringify(output.data, null, 4);
                await writeFile(path, bytes, { encoding: "utf8", flag: "wx", mode: 0o600 });
                if (destination === this.privateDirectory) {
                    this.privateWrites.set(directory + "/" + output.filename, sha256(bytes));
                }
                exportedFiles.push(path);
            } catch {
                // Dataset contents and filesystem paths are private by default.
                this.exportFailed = true;
                errors.push("OECL_EXPORT_ARTIFACT_REJECTED");
            }
        }
        return {
            generatedAt: new Date().toISOString(),
            exportedFiles,
            statistics: { requested: outputs.length, exported: exportedFiles.length, failed: errors.length },
            errors
        };
    }
}
